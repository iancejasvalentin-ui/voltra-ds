/* =========================================================
   Voltra DS — Interactive Logic (Catalog, Combo, Auth & WhatsApp)
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY_PREFIX = "voltra_ds_cart_v2_";
  const USERS_KEY = "voltra_ds_users_v2";
  const SESSION_KEY = "voltra_ds_session_v2";
  const LOCKOUT_KEY = "voltra_ds_lockout_v2";
  const MAX_FAILED_LOGINS = 5;
  const LOCKOUT_MS = 60 * 1000;
  const SAFE_WA_NUMBER = /^\d{10,15}$/.test(WHATSAPP_NUMBER) ? WHATSAPP_NUMBER : "";

  /* Security & Sanitization Helpers */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeWaText(value, maxLen = 60) {
    return String(value ?? "")
      .replace(/[\r\n\t\x00-\x1F\x7F]/g, " ")
      .replace(/[*_~`]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);
  }

  function safeHttpsUrl(url) {
    try {
      const parsed = new URL(String(url));
      return parsed.protocol === "https:" ? parsed.href : "#";
    } catch {
      return "#";
    }
  }

  function userKeyHash(email) {
    const str = String(email || "guest").trim().toLowerCase();
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function getCartStorageKey(user) {
    return user && user.email
      ? `${STORAGE_KEY_PREFIX}u_${userKeyHash(user.email)}`
      : `${STORAGE_KEY_PREFIX}guest`;
  }

  function generateOrderCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let code = "";
    for (let i = 0; i < bytes.length; i++) code += alphabet[bytes[i] % alphabet.length];
    return `VDS-${code}`;
  }

  function computeCartChecksum(items) {
    const canonical = items
      .map((entry) => {
        const s = getServiceById(entry.id);
        const p = s.plans[entry.planIndex];
        return `${s.id}:${entry.planIndex}:${p.priceArs}`;
      })
      .sort()
      .join("|");
    let h = 5381;
    for (let i = 0; i < canonical.length; i++) {
      h = (Math.imul(h, 33) ^ canonical.charCodeAt(i)) >>> 0;
    }
    return h.toString(16).toUpperCase().padStart(8, "0").slice(-4);
  }

  function sanitizeCombo(rawCombo) {
    if (!Array.isArray(rawCombo)) return [];
    const seen = new Set();
    const clean = [];
    for (const item of rawCombo) {
      if (!item || typeof item !== "object") continue;
      const service = SERVICES.find((s) => s.id === item.id);
      if (!service || seen.has(service.id)) continue;
      const idx = Number.isInteger(item.planIndex)
        ? Math.max(0, Math.min(item.planIndex, service.plans.length - 1))
        : 0;
      seen.add(service.id);
      clean.push({ id: service.id, planIndex: idx });
    }
    return clean;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return out;
  }

  async function hashPassword(password, existingSaltHex = null) {
    const saltBytes = existingSaltHex
      ? hexToBytes(existingSaltHex)
      : window.crypto.getRandomValues(new Uint8Array(16));
    const enc = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const derived = await window.crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: saltBytes, iterations: 100000, hash: "SHA-256" },
      keyMaterial,
      256
    );
    return {
      salt: bytesToHex(saltBytes),
      hash: bytesToHex(new Uint8Array(derived)),
    };
  }

  function timingSafeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function getLockoutState() {
    try {
      const raw = localStorage.getItem(LOCKOUT_KEY);
      if (!raw) return { attempts: 0, until: 0 };
      const parsed = JSON.parse(raw);
      return {
        attempts: Number.isInteger(parsed.attempts) ? parsed.attempts : 0,
        until: Number.isFinite(parsed.until) ? parsed.until : 0,
      };
    } catch {
      return { attempts: 0, until: 0 };
    }
  }

  function recordFailedAttempt() {
    const lock = getLockoutState();
    const nextAttempts = lock.attempts + 1;
    const next =
      nextAttempts >= MAX_FAILED_LOGINS
        ? { attempts: 0, until: Date.now() + LOCKOUT_MS }
        : { attempts: nextAttempts, until: 0 };
    try {
      localStorage.setItem(LOCKOUT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    return next;
  }

  function clearLockout() {
    try {
      localStorage.removeItem(LOCKOUT_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  const defaultState = {
    filter: "all",
    search: "",
    sort: "featured",
    currency: "ARS",
    compareOnlyCombo: false,
    budgetArs: 25000,
    orderCode: generateOrderCode(),
    combo: [
      { id: "flow", planIndex: 1 },
      { id: "netflix", planIndex: 0 },
      { id: "prime", planIndex: 0 },
    ],
  };

  /* Supabase Client (Publishable key only — never service_role) */
  const sb =
    window.supabase && typeof SUPABASE_URL === "string" && typeof SUPABASE_PUBLISHABLE_KEY === "string"
      ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        })
      : null;

  let currentUser = null;
  let state = loadState(null);
  let lastPendingEmail = "";
  let cartSyncTimer = null;
  let cachedOrders = [];
  let walletBalanceArs = 0;
  let walletTxs = [];
  let isAdminUser = false;
  let appliedCoupon = null;
  let couponFeedback = { text: "", variant: "" };

  /* DOM References */
  const header = document.getElementById("site-header");
  const navLinks = document.getElementById("nav-links");
  const menuToggle = document.getElementById("menu-toggle");
  const servicesGrid = document.getElementById("services-grid");
  const emptyState = document.getElementById("empty-state");
  const resultsCount = document.getElementById("results-count");
  const searchInput = document.getElementById("search-input");
  const clearSearchBtn = document.getElementById("clear-search");
  const sortSelect = document.getElementById("sort-select");
  const filterPills = document.getElementById("filter-pills");
  const resetFiltersBtn = document.getElementById("reset-filters-btn");

  const comboItemsEl = document.getElementById("combo-items");
  const clearComboBtn = document.getElementById("clear-combo-btn");
  const summaryMonthly = document.getElementById("summary-monthly");
  const summaryAnnual = document.getElementById("summary-annual");
  const budgetSlider = document.getElementById("budget-slider");
  const budgetValue = document.getElementById("budget-value");
  const budgetFill = document.getElementById("budget-fill");
  const budgetStatus = document.getElementById("budget-status");
  const metricCount = document.getElementById("metric-count");
  const metricScreens = document.getElementById("metric-screens");
  const metricQuality = document.getElementById("metric-quality");
  const categoryBreakdown = document.getElementById("category-breakdown");
  const copyComboBtn = document.getElementById("copy-combo-btn");
  const waComboBtn = document.getElementById("wa-combo-btn");
  const waMessagePreview = document.getElementById("wa-message-preview");
  const headerComboCount = document.getElementById("header-combo-count");

  const compareOnlyCombo = document.getElementById("compare-only-combo");
  const compareTbody = document.getElementById("compare-tbody");

  const modal = document.getElementById("service-modal");
  const modalBody = document.getElementById("modal-body");
  const modalClose = document.getElementById("modal-close");

  const openComboBtn = document.getElementById("open-combo-btn");
  const comboSection = document.getElementById("combo");
  const comboBackBtn = document.getElementById("combo-back-btn");
  const comboHeaderLinks = document.querySelectorAll('a[href="#combo"]');
  const retailOnlyNavLinks = document.querySelectorAll('a[href="#inicio"], a[href="#catalogo"], a[href="#como-funciona"], a[href="#comparativa"], a[href="#faq"]');
  const comboDrawer = document.getElementById("combo-drawer");
  const drawerClose = document.getElementById("drawer-close");
  const drawerItems = document.getElementById("drawer-items");
  const drawerSubtitle = document.getElementById("drawer-subtitle");
  const drawerTotal = document.getElementById("drawer-total");
  const drawerWaBtn = document.getElementById("drawer-wa-btn");
  const drawerCopyBtn = document.getElementById("drawer-copy-btn");
  const drawerGotoCombo = document.getElementById("drawer-goto-combo");

  /* Coupon DOM */
  const couponInputs = [
    document.getElementById("combo-coupon-input"),
    document.getElementById("drawer-coupon-input"),
  ].filter(Boolean);
  const couponApplyBtns = [
    document.getElementById("combo-coupon-apply"),
    document.getElementById("drawer-coupon-apply"),
  ].filter(Boolean);
  const couponPills = [
    document.getElementById("combo-coupon-pill"),
    document.getElementById("drawer-coupon-pill"),
  ].filter(Boolean);
  const couponPillTexts = [
    document.getElementById("combo-coupon-pill-text"),
    document.getElementById("drawer-coupon-pill-text"),
  ].filter(Boolean);
  const couponMsgs = [
    document.getElementById("combo-coupon-msg"),
    document.getElementById("drawer-coupon-msg"),
  ].filter(Boolean);

  /* Auth DOM */
  const openAuthBtn = document.getElementById("open-auth-btn");
  const userMenuWrap = document.getElementById("user-menu-wrap");
  const userMenuBtn = document.getElementById("user-menu-btn");
  const userDropdown = document.getElementById("user-dropdown");
  const userAvatar = document.getElementById("user-avatar");
  const userNameLabel = document.getElementById("user-name-label");
  const dropdownUserName = document.getElementById("dropdown-user-name");
  const dropdownUserEmail = document.getElementById("dropdown-user-email");
  const openAccountBtn = document.getElementById("open-account-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const dropdownGotoCombo = document.getElementById("dropdown-goto-combo");

  const authModal = document.getElementById("auth-modal");
  const authClose = document.getElementById("auth-close");
  const authTabs = document.querySelectorAll(".auth-tab");
  const authTabsWrap = document.querySelector(".auth-tabs");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const forgotForm = document.getElementById("forgot-form");
  const resetForm = document.getElementById("reset-form");
  const loginError = document.getElementById("login-error");
  const authSuccess = document.getElementById("auth-success");
  const resendConfirmBtn = document.getElementById("resend-confirm-btn");
  const forgotPassBtn = document.getElementById("forgot-pass-btn");
  const backToLoginBtn = document.getElementById("back-to-login-btn");
  const forgotError = document.getElementById("forgot-error");
  const forgotSuccess = document.getElementById("forgot-success");
  const resetError = document.getElementById("reset-error");
  const resetSuccess = document.getElementById("reset-success");
  const registerError = document.getElementById("register-error");
  const registerSuccess = document.getElementById("register-success");
  const loginSubmitBtn = document.getElementById("login-submit-btn");
  const registerSubmitBtn = document.getElementById("register-submit-btn");
  const forgotSubmitBtn = document.getElementById("forgot-submit-btn");
  const resetSubmitBtn = document.getElementById("reset-submit-btn");

  const accountModal = document.getElementById("account-modal");
  const accountClose = document.getElementById("account-close");
  const accountAvatarLg = document.getElementById("account-avatar-lg");
  const accountModalTitle = document.getElementById("account-modal-title");
  const accountEmailText = document.getElementById("account-email-text");
  const accountSummaryBox = document.getElementById("account-summary-box");
  const accountOrdersList = document.getElementById("account-orders-list");
  const accountWaBtn = document.getElementById("account-wa-btn");
  const accountLogoutBtn = document.getElementById("account-logout-btn");
  const accountTopupBtn = document.getElementById("account-topup-btn");
  const accountWalletBalance = document.getElementById("account-wallet-balance");
  const accountWalletTxList = document.getElementById("account-wallet-tx-list");

  /* Wallet DOM */
  const headerWalletBtn = document.getElementById("header-wallet-btn");
  const headerWalletBalance = document.getElementById("header-wallet-balance");
  const menuWalletBtn = document.getElementById("menu-wallet-btn");
  const menuWalletBalance = document.getElementById("menu-wallet-balance");
  const openWalletBtn = document.getElementById("open-wallet-btn");
  const dropdownWalletBalance = document.getElementById("dropdown-wallet-balance");
  const walletModal = document.getElementById("wallet-modal");
  const walletClose = document.getElementById("wallet-close");
  const walletBackBtn = document.getElementById("wallet-back-btn");
  const walletModalBalance = document.getElementById("wallet-modal-balance");
  const walletModalArsEquiv = document.getElementById("wallet-modal-ars-equiv");
  const walletAmountInput = document.getElementById("wallet-amount-input");
  const walletTransferAmount = document.getElementById("wallet-transfer-amount");
  const walletCopyAmount = document.getElementById("wallet-copy-amount");
  const walletTransferCard = document.getElementById("wallet-transfer-card");
  const walletRequestBtn = document.getElementById("wallet-request-btn");
  const walletError = document.getElementById("wallet-error");
  const walletSuccess = document.getElementById("wallet-success");
  const walletTxList = document.getElementById("wallet-tx-list");
  const payWalletBox = document.getElementById("pay-wallet-box");

  /* Receipt Modal DOM */
  const receiptModal = document.getElementById("receipt-modal");
  const receiptClose = document.getElementById("receipt-close");
  const rcptOrderCode = document.getElementById("rcpt-order-code");
  const rcptChecksum = document.getElementById("rcpt-checksum");
  const rcptEmail = document.getElementById("rcpt-email");
  const rcptDate = document.getElementById("rcpt-date");
  const rcptItems = document.getElementById("rcpt-items");
  const rcptSubtotal = document.getElementById("rcpt-subtotal");
  const rcptDiscLabel = document.getElementById("rcpt-disc-label");
  const rcptDiscount = document.getElementById("rcpt-discount");
  const rcptSpent = document.getElementById("rcpt-spent");
  const rcptRemaining = document.getElementById("rcpt-remaining");
  const rcptWaBtn = document.getElementById("rcpt-wa-btn");
  const rcptCopyBtn = document.getElementById("rcpt-copy-btn");
  const rcptDownloadBtn = document.getElementById("rcpt-download-btn");
  const rcptDoneBtn = document.getElementById("rcpt-done-btn");
  const rcptHeroSpent = document.getElementById("rcpt-hero-spent");
  const rcptHeroArs = document.getElementById("rcpt-hero-ars");
  const rcptHeroDisc = document.getElementById("rcpt-hero-disc");
  let lastReceiptText = "";
  let lastReceiptData = null;

  /* Admin DOM */
  const menuAdminBtn = document.getElementById("menu-admin-btn");
  const dropdownAdminBtn = document.getElementById("dropdown-admin-btn");
  const adminSection = document.getElementById("admin");
  const adminBackBtn = document.getElementById("admin-back-btn");
  const adminRefreshBtn = document.getElementById("admin-refresh-btn");
  const adminTabs = document.querySelectorAll("[data-admin-tab]");
  const adminPanels = document.querySelectorAll("[data-admin-panel]");
  const admStatUsers = document.getElementById("adm-stat-users");
  const admStatTopups = document.getElementById("adm-stat-topups");
  const admStatOrders = document.getElementById("adm-stat-orders");
  const admStatWallet = document.getElementById("adm-stat-wallet");
  const admPendingTopupsList = document.getElementById("adm-pending-topups-list");
  const admOrdersList = document.getElementById("adm-orders-list");
  const admUsersList = document.getElementById("adm-users-list");
  const admUsersDatalist = document.getElementById("adm-users-datalist");
  const admCouponsList = document.getElementById("adm-coupons-list");
  const adminCreditForm = document.getElementById("admin-credit-form");
  const admCreditEmail = document.getElementById("adm-credit-email");
  const admCreditAmount = document.getElementById("adm-credit-amount");
  const admCreditNote = document.getElementById("adm-credit-note");
  const admCreditMsg = document.getElementById("adm-credit-msg");
  const admCreditErr = document.getElementById("adm-credit-err");
  const adminCouponForm = document.getElementById("admin-coupon-form");
  const admCpCode = document.getElementById("adm-cp-code");
  const admCpType = document.getElementById("adm-cp-type");
  const admCpValue = document.getElementById("adm-cp-value");
  const admCpMin = document.getElementById("adm-cp-min");
  const admCpMsg = document.getElementById("adm-cp-msg");
  const admCpErr = document.getElementById("adm-cp-err");

  /* WhatsApp & Footer links */
  const heroWaBtn = document.getElementById("hero-wa-btn");
  const spotlightWaBtn = document.getElementById("spotlight-wa-btn");
  const spotlightPlansEl = document.getElementById("spotlight-plans");
  const bannerWaBtn = document.getElementById("banner-wa-btn");
  const bannerAuthBtn = document.getElementById("banner-auth-btn");
  const footerWaLink = document.getElementById("footer-wa-link");
  const footerAuthLink = document.getElementById("footer-auth-link");
  const waFloatBtn = document.getElementById("wa-float-btn");

  const toastContainer = document.getElementById("toast-container");
  const statServices = document.getElementById("stat-services");
  const statPlans = document.getElementById("stat-plans");

  /* Persistence Helpers (isolated per user so orders never mix) */
  function loadState(user = currentUser) {
    try {
      const key = getCartStorageKey(user);
      const raw = localStorage.getItem(key);
      if (!raw) {
        const fresh = structuredClone(defaultState);
        fresh.orderCode = generateOrderCode();
        fresh.combo = user ? [] : sanitizeCombo(defaultState.combo);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      const validSort = ["featured", "price-asc", "price-desc", "rating-desc", "screens-desc"];
      return {
        filter: ["all", "video", "live", "music", "4k"].includes(parsed.filter) ? parsed.filter : "all",
        search: typeof parsed.search === "string" ? parsed.search.slice(0, 80) : "",
        sort: validSort.includes(parsed.sort) ? parsed.sort : "featured",
        currency: parsed.currency === "VM" ? "VM" : "ARS",
        compareOnlyCombo: Boolean(parsed.compareOnlyCombo),
        budgetArs: Number.isFinite(parsed.budgetArs) ? Math.min(Math.max(parsed.budgetArs, 5000), 100000) : 25000,
        orderCode: /^VDS-[A-Z0-9]{6}$/.test(parsed.orderCode) ? parsed.orderCode : generateOrderCode(),
        combo: sanitizeCombo(parsed.combo),
      };
    } catch {
      const fresh = structuredClone(defaultState);
      fresh.orderCode = generateOrderCode();
      return fresh;
    }
  }

  function scheduleCloudCartSync() {
    if (!sb || !currentUser || !currentUser.id) return;
    clearTimeout(cartSyncTimer);
    cartSyncTimer = setTimeout(async () => {
      try {
        await sb.from("carts").upsert({
          user_id: currentUser.id,
          items: sanitizeCombo(state.combo),
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Keep local isolated copy if offline
      }
    }, 350);
  }

  function saveState() {
    try {
      const key = getCartStorageKey(currentUser);
      const safeToStore = {
        ...state,
        combo: sanitizeCombo(state.combo),
      };
      localStorage.setItem(key, JSON.stringify(safeToStore));
    } catch {
      // Ignore storage errors
    }
    scheduleCloudCartSync();
  }

  async function hydrateAuthenticatedUser(supaUser, eventName) {
    if (!supaUser || !sb) return;
    const meta = supaUser.user_metadata || {};
    let fullName = sanitizeWaText(meta.full_name || supaUser.email.split("@")[0], 60);
    let phone = sanitizeWaText(meta.phone || "", 24);

    try {
      const { data: profile } = await sb
        .from("profiles")
        .select("full_name, phone")
        .eq("id", supaUser.id)
        .maybeSingle();
      if (profile) {
        if (profile.full_name) fullName = sanitizeWaText(profile.full_name, 60);
        if (profile.phone) phone = sanitizeWaText(profile.phone, 24);
      }
    } catch {
      // Use auth metadata fallback
    }

    currentUser = {
      id: supaUser.id,
      name: fullName,
      email: String(supaUser.email || "").trim().toLowerCase(),
      phone,
      emailConfirmed: Boolean(supaUser.email_confirmed_at),
    };

    // Load strictly isolated DB cart for this user
    let loadedItems = [];
    try {
      const { data: cartRow } = await sb
        .from("carts")
        .select("items")
        .eq("user_id", supaUser.id)
        .maybeSingle();
      if (cartRow && Array.isArray(cartRow.items)) {
        loadedItems = sanitizeCombo(cartRow.items);
      } else {
        const localUserState = loadState(currentUser);
        loadedItems = localUserState.combo;
      }
    } catch {
      loadedItems = loadState(currentUser).combo;
    }

    state = {
      ...loadState(currentUser),
      combo: loadedItems,
    };
    renderAll();
    loadWalletData();
    checkAdminStatus();

    if (eventName === "SIGNED_IN") {
      const urlHasConfirm =
        window.location.hash.includes("access_token") ||
        window.location.search.includes("code=");
      if (urlHasConfirm) {
        showToast("¡Email confirmado! Bienvenido a Voltra DS.", "success");
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }

  /* Wallet / Saldo (Server-authoritative via Supabase RLS) */
  const WALLET_DISCOUNT_PCT = 15;

  function fmtArs(amount) {
    return `$${Math.round(Number(amount) || 0).toLocaleString("es-AR")}`;
  }

  function updateWalletDisplays() {
    const vmLabel = formatVmExact(walletBalanceArs);
    const arsLabel = fmtArs(walletBalanceArs);
    if (headerWalletBalance) headerWalletBalance.textContent = vmLabel;
    if (menuWalletBalance) menuWalletBalance.textContent = vmLabel;
    if (dropdownWalletBalance) dropdownWalletBalance.textContent = vmLabel;
    if (accountWalletBalance) accountWalletBalance.textContent = vmLabel;
    if (walletModalBalance) walletModalBalance.textContent = vmLabel;
    if (walletModalArsEquiv) walletModalArsEquiv.textContent = `Equivale a ${arsLabel} ARS`;
    renderPaymentWalletBox();
  }

  function renderWalletTxList(targetEl, list) {
    if (!targetEl) return;
    if (!list || list.length === 0) {
      targetEl.innerHTML = `<div class="order-row-card" style="color:var(--text-muted);">Todavía no tenés movimientos de saldo.</div>`;
      return;
    }
    const statusLabels = {
      pending: "Pendiente",
      completed: "Acreditado",
      rejected: "Rechazado",
    };
    const kindLabels = {
      topup: "Recarga",
      purchase: "Compra",
      bonus: "Bonus",
      refund: "Reintegro",
      adjustment: "Ajuste",
    };
    targetEl.innerHTML = list
      .map((tx) => {
        const amt = Number(tx.amount_ars) || 0;
        const pos = amt > 0;
        const amtText = `${pos ? "+" : "−"}${formatVmExact(Math.abs(amt))}`;
        const dateStr = tx.created_at
          ? new Date(tx.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" })
          : "";
        const stCls = tx.status === "completed" ? "confirmed" : "";
        const stText = tx.kind === "purchase" && tx.status === "completed" ? "Pagado" : statusLabels[tx.status] || "Pendiente";
        return `
          <div class="order-row-card">
            <div class="order-row-top">
              <strong>${escapeHtml(kindLabels[tx.kind] || "Movimiento")}${tx.reference_code ? ` · ${escapeHtml(tx.reference_code)}` : ""}</strong>
              <span class="order-status-pill ${stCls}">${escapeHtml(stText)}</span>
            </div>
            <div style="color:var(--text-secondary);margin-bottom:0.2rem;">${escapeHtml(tx.description || "")}</div>
            <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-muted);">
              <span>${escapeHtml(dateStr)}</span>
              <span class="${pos ? "wallet-tx-amount-pos" : "wallet-tx-amount-neg"}">${escapeHtml(amtText)}</span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  async function loadWalletData() {
    if (!sb || !currentUser || !currentUser.id) {
      walletBalanceArs = 0;
      walletTxs = [];
      updateWalletDisplays();
      renderWalletTxList(walletTxList, []);
      renderWalletTxList(accountWalletTxList, []);
      return;
    }
    try {
      const [{ data: wRow }, { data: txRows }] = await Promise.all([
        sb.from("wallets").select("balance_ars").eq("user_id", currentUser.id).maybeSingle(),
        sb
          .from("wallet_transactions")
          .select("id, kind, amount_ars, description, reference_code, status, created_at")
          .order("created_at", { ascending: false })
          .limit(12),
      ]);
      walletBalanceArs = wRow && Number.isFinite(wRow.balance_ars) ? Number(wRow.balance_ars) : 0;
      walletTxs = Array.isArray(txRows) ? txRows : [];
    } catch {
      // Keep last known values
    }
    updateWalletDisplays();
    renderWalletTxList(walletTxList, walletTxs);
    renderWalletTxList(accountWalletTxList, walletTxs);
  }

  function getWalletInputArs() {
    const vm = Math.max(0, Math.floor(Number(walletAmountInput ? walletAmountInput.value : 0) || 0));
    return vm * VOLTRA_COIN_ARS;
  }

  function syncWalletTransferAmount() {
    if (!walletTransferAmount || !walletAmountInput) return;
    walletTransferAmount.textContent = fmtArs(getWalletInputArs());
  }

  function renderWalletTransferCard() {
    if (!walletTransferCard) return;
    const cfg = typeof PAYMENT_CONFIG === "object" && PAYMENT_CONFIG ? PAYMENT_CONFIG : {};
    const parts = [];
    parts.push(`<div class="nx-field"><div class="nx-field-info"><small>Entidad</small><strong>${escapeHtml(cfg.provider || "Cualquier banco o billetera (recibe Naranja X)")}</strong></div></div>`);
    if (cfg.holder) {
      parts.push(`<div class="nx-field"><div class="nx-field-info"><small>Titular</small><strong>${escapeHtml(cfg.holder)}</strong></div></div>`);
    }
    if (cfg.alias) {
      parts.push(`<div class="nx-field"><div class="nx-field-info"><small>Alias</small><strong>${escapeHtml(cfg.alias)}</strong></div><button type="button" class="copy-mini-btn" data-copy-val="${escapeHtml(cfg.alias)}" data-copy-label="Alias">Copiar</button></div>`);
    }
    if (cfg.cvu) {
      parts.push(`<div class="nx-field"><div class="nx-field-info"><small>CBU / CVU</small><strong>${escapeHtml(cfg.cvu)}</strong></div><button type="button" class="copy-mini-btn" data-copy-val="${escapeHtml(cfg.cvu)}" data-copy-label="CBU / CVU">Copiar</button></div>`);
    }
    walletTransferCard.innerHTML = parts.join("");
    syncWalletTransferAmount();
  }

  async function openWalletModal() {
    if (!currentUser) {
      openAuthModal("login");
      return;
    }
    if (userDropdown) {
      userDropdown.hidden = true;
      userMenuBtn.setAttribute("aria-expanded", "false");
    }
    if (accountModal && !accountModal.hidden) accountModal.hidden = true;
    if (walletError) walletError.hidden = true;
    if (walletSuccess) walletSuccess.hidden = true;
    renderWalletTransferCard();
    updateWalletDisplays();
    if (walletModal) {
      walletModal.hidden = false;
      document.body.style.overflow = "hidden";
    }
    await loadWalletData();
  }

  function closeWalletModal() {
    if (walletModal) walletModal.hidden = true;
    document.body.style.overflow = "";
  }

  function renderPaymentWalletBox() {
    if (!payWalletBox) return;
    const retailItems = sanitizeCombo(state.combo);
    const wholesaleItems = getWholesaleItems();
    const subtotal = getCartSubtotalArs();
    const hasCoupon = Boolean(appliedCoupon && computeCouponDiscountArs(subtotal) > 0);
    // Wallet 10% OFF applies to base subtotal and is NOT stackable with coupons
    const walletDiscount = subtotal > 0 ? Math.floor((subtotal * WALLET_DISCOUNT_PCT) / 100) : 0;
    const walletFinalTotal = Math.max(0, subtotal - walletDiscount);
    const nonStackNote = hasCoupon
      ? "No acumulable con cupones (se reemplaza el cupón por el 15% OFF de saldo)."
      : "No acumulable con cupones.";

    if (!currentUser) {
      payWalletBox.hidden = false;
      payWalletBox.innerHTML = `
        <div class="pay-wallet-row">
          <span>Pagá con <strong>Voltra Monedas</strong> y tené <strong>${WALLET_DISCOUNT_PCT}% OFF</strong></span>
          <button type="button" class="btn btn-secondary btn-sm" id="pay-wallet-login-btn">Ingresar</button>
        </div>
        ${subtotal > 0 ? `<small style="color:#6ee7b7;font-size:0.74rem;">Con monedas te queda en <strong>${escapeHtml(formatVmExact(walletFinalTotal))}</strong> (ahorrás ${escapeHtml(formatVmExact(walletDiscount))}). ${escapeHtml(nonStackNote)}</small>` : ""}
      `;
      const loginBtn = document.getElementById("pay-wallet-login-btn");
      if (loginBtn) {
        loginBtn.addEventListener("click", () => {
          const pm = document.getElementById("payment-modal");
          if (pm) pm.hidden = true;
          openAuthModal("login");
        });
      }
      return;
    }

    payWalletBox.hidden = false;
    const hasAnyItems = retailItems.length > 0 || wholesaleItems.length > 0;
    const canPayWithWallet = hasAnyItems && walletFinalTotal > 0 && walletBalanceArs >= walletFinalTotal;
    if (canPayWithWallet) {
      payWalletBox.innerHTML = `
        <div class="pay-wallet-row">
          <span>Tus monedas · <strong>${WALLET_DISCOUNT_PCT}% OFF</strong></span>
          <strong>🪙 ${escapeHtml(formatVmExact(walletBalanceArs))}</strong>
        </div>
        <button type="button" class="btn btn-primary btn-full" id="pay-with-wallet-btn">
          Pagar ${escapeHtml(formatVmExact(walletFinalTotal))} (ahorrás ${escapeHtml(formatVmExact(walletDiscount))})
        </button>
        <small style="color:var(--text-muted);font-size:0.72rem;">${escapeHtml(nonStackNote)}</small>
      `;
      const btn = document.getElementById("pay-with-wallet-btn");
      if (btn) btn.addEventListener("click", handlePayWithWallet);
    } else if (!hasAnyItems) {
      payWalletBox.innerHTML = `
        <div class="pay-wallet-row">
          <span>Tus Voltra Monedas</span>
          <strong>🪙 ${escapeHtml(formatVmExact(walletBalanceArs))}</strong>
        </div>
        <small style="color:var(--text-muted);font-size:0.74rem;">Sumá servicios a tu carrito para pagar con tus monedas y obtener ${WALLET_DISCOUNT_PCT}% OFF.</small>
      `;
    } else {
      payWalletBox.innerHTML = `
        <div class="pay-wallet-row">
          <span>Tenés: <strong>🪙 ${escapeHtml(formatVmExact(walletBalanceArs))}</strong> · <strong>${WALLET_DISCOUNT_PCT}% OFF</strong></span>
          <button type="button" class="btn btn-secondary btn-sm" id="pay-wallet-topup-btn">+ Cargar VM</button>
        </div>
        ${subtotal > 0 ? `<small style="color:var(--text-muted);font-size:0.74rem;">Con monedas te queda en <strong style="color:#6ee7b7;">${escapeHtml(formatVmExact(walletFinalTotal))}</strong> (ahorrás ${escapeHtml(formatVmExact(walletDiscount))}). Te faltan ${escapeHtml(formatVmExact(Math.max(0, walletFinalTotal - walletBalanceArs)))}. ${escapeHtml(nonStackNote)}</small>` : ""}
      `;
      const tb = document.getElementById("pay-wallet-topup-btn");
      if (tb) {
        tb.addEventListener("click", () => {
          const pm = document.getElementById("payment-modal");
          if (pm) pm.hidden = true;
          openWalletModal();
        });
      }
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function buildReceiptPngBlob(receipt) {
    const items = Array.isArray(receipt.items) ? receipt.items : [];
    const W = 900;
    const H = 1040 + Math.max(1, items.length) * 48;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Outer dark app background
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, W, H);

    const cardX = 56;
    const cardY = 48;
    const cardW = W - 112;
    const cardH = H - 96;

    // White rounded ticket body
    ctx.save();
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.clip();
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(cardX, cardY, cardW, cardH);

    // Emerald Mercado Pago-style header
    const headH = 385;
    const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headH);
    grad.addColorStop(0, "#00b884");
    grad.addColorStop(0.55, "#00996e");
    grad.addColorStop(1, "#065f46");
    ctx.fillStyle = grad;
    ctx.fillRect(cardX, cardY, cardW, headH);

    // Brand row
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 28px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText("VOLTRA DS  ·  PAGO APROBADO", W / 2, cardY + 62);

    // Checkmark circle
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(W / 2, cardY + 132, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#00996e";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(W / 2 - 20, cardY + 132);
    ctx.lineTo(W / 2 - 5, cardY + 148);
    ctx.lineTo(W / 2 + 22, cardY + 116);
    ctx.stroke();

    // Title & date
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 40px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText("¡Pago aprobado!", W / 2, cardY + 228);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "500 22px 'Inter', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(receipt.dateStr || "", W / 2, cardY + 266);

    // Big hero amount
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 62px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`−${formatVmExact(receipt.spentArs)}`, W / 2, cardY + 332);
    ctx.fillStyle = "#fde047";
    ctx.font = "700 22px 'Inter', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(`${fmtArs(receipt.spentArs)} ARS  ·  ${receipt.discountPct}% OFF con Voltra Monedas`, W / 2, cardY + 368);
    ctx.restore();

    // Ticket notches
    ctx.fillStyle = "#0b1120";
    ctx.beginPath();
    ctx.arc(cardX, cardY + headH, 18, 0, Math.PI * 2);
    ctx.arc(cardX + cardW, cardY + headH, 18, 0, Math.PI * 2);
    ctx.fill();

    // Body content helper
    let y = cardY + headH + 46;
    const padX = cardX + 46;
    const rightX = cardX + cardW - 46;

    // From / To card
    roundRectPath(ctx, padX, y, cardW - 92, 166, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "700 17px 'Inter', Arial, sans-serif";
    ctx.fillText("PAGASTE DESDE", padX + 28, y + 36);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 24px 'Inter', Arial, sans-serif";
    ctx.fillText(`Tu cuenta Voltra Monedas`, padX + 28, y + 66);
    ctx.fillStyle = "#475569";
    ctx.font = "500 20px 'Inter', Arial, sans-serif";
    ctx.fillText(String(receipt.email || "").slice(0, 44), padX + 28, y + 94);

    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(padX + 28, y + 112);
    ctx.lineTo(rightX - 28, y + 112);
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "700 17px 'Inter', Arial, sans-serif";
    ctx.fillText("PAGASTE A", padX + 28, y + 136);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 22px 'Inter', Arial, sans-serif";
    ctx.fillText("Voltra DS · Servicios Digitales", padX + 146, y + 137);
    y += 196;

    // Items box
    const itemsH = 60 + Math.max(1, items.length) * 44;
    roundRectPath(ctx, padX, y, cardW - 92, itemsH, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "700 17px 'Inter', Arial, sans-serif";
    ctx.fillText("SERVICIOS INCLUIDOS", padX + 28, y + 36);
    let iy = y + 76;
    items.forEach((it) => {
      ctx.textAlign = "left";
      ctx.fillStyle = "#334155";
      ctx.font = "600 21px 'Inter', Arial, sans-serif";
      const label = `${it.name} (${it.plan})`.slice(0, 38);
      ctx.fillText(label, padX + 28, iy);
      ctx.textAlign = "right";
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 21px 'Inter', Arial, sans-serif";
      ctx.fillText(formatVm(it.priceArs), rightX - 28, iy);
      iy += 44;
    });
    y += itemsH + 26;

    // Meta / totals box
    const metaRows = [
      ["N° de pedido", receipt.orderCode, "#0f172a"],
      ["Código de verificación", `#${receipt.checksum}`, "#0f172a"],
      ["Subtotal", formatVmExact(receipt.subtotalArs), "#334155"],
      [`Descuento (${receipt.discountPct}% OFF)`, `−${formatVmExact(receipt.discountArs)}`, "#047857"],
      ["Voltra Monedas gastadas", `−${formatVmExact(receipt.spentArs)}`, "#b91c1c"],
      ["Monedas restantes", formatVmExact(receipt.remainingArs), "#047857"],
    ];
    const metaH = 38 + metaRows.length * 46;
    roundRectPath(ctx, padX, y, cardW - 92, metaH, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    let my = y + 48;
    metaRows.forEach(([k, v, color], idx) => {
      if (idx === 4) {
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(padX + 28, my - 26);
        ctx.lineTo(rightX - 28, my - 26);
        ctx.stroke();
        ctx.restore();
      }
      ctx.textAlign = "left";
      ctx.fillStyle = idx >= 4 ? "#0f172a" : "#64748b";
      ctx.font = `${idx >= 4 ? "700" : "500"} 21px 'Inter', Arial, sans-serif`;
      ctx.fillText(k, padX + 28, my);
      ctx.textAlign = "right";
      ctx.fillStyle = color;
      ctx.font = `800 ${idx === 4 ? "26" : "22"}px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif`;
      ctx.fillText(v, rightX - 28, my);
      my += 46;
    });

    // Footer seal
    ctx.textAlign = "center";
    ctx.fillStyle = "#64748b";
    ctx.font = "600 18px 'Inter', Arial, sans-serif";
    ctx.fillText("Comprobante verificado · voltrads.vercel.app", W / 2, cardY + cardH - 32);

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  function openReceiptModal(receipt) {
    if (!receiptModal) return;
    const dateStr = new Date().toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    lastReceiptData = { ...receipt, dateStr };

    if (rcptHeroSpent) rcptHeroSpent.textContent = `−${formatVmExact(receipt.spentArs)}`;
    if (rcptHeroArs) rcptHeroArs.textContent = `Equivale a ${fmtArs(receipt.spentArs)} ARS`;
    if (rcptHeroDisc) rcptHeroDisc.textContent = `${receipt.discountPct}% OFF`;
    if (rcptOrderCode) rcptOrderCode.textContent = receipt.orderCode;
    if (rcptChecksum) rcptChecksum.textContent = `#${receipt.checksum}`;
    if (rcptEmail) rcptEmail.textContent = receipt.email;
    if (rcptDate) rcptDate.textContent = dateStr;
    if (rcptSubtotal) rcptSubtotal.textContent = formatVmExact(receipt.subtotalArs);
    if (rcptDiscLabel) rcptDiscLabel.textContent = `Descuento (${receipt.discountPct}% OFF)`;
    if (rcptDiscount) rcptDiscount.textContent = `−${formatVmExact(receipt.discountArs)}`;
    if (rcptSpent) rcptSpent.textContent = `−${formatVmExact(receipt.spentArs)}`;
    if (rcptRemaining) rcptRemaining.textContent = formatVmExact(receipt.remainingArs);

    if (rcptItems) {
      rcptItems.innerHTML = receipt.items
        .map(
          (it) => `
            <div class="receipt-item-row">
              <span>${escapeHtml(it.name)} (${escapeHtml(it.plan)})</span>
              <strong>${escapeHtml(formatVm(it.priceArs))}</strong>
            </div>
          `
        )
        .join("");
    }

    const lines = [
      `🧾 *Comprobante de Pago — ${BRAND_NAME}*`,
      `Pedido: *${receipt.orderCode}* (#${receipt.checksum})`,
      `Correo: ${receipt.email}`,
      `Fecha: ${dateStr}`,
      `Medio de pago: Voltra Monedas (${receipt.discountPct}% OFF)`,
      "",
      "Detalle:",
      ...receipt.items.map((it, i) => `${i + 1}. ${it.name} (${it.plan}) — ${formatVm(it.priceArs)}`),
      "",
      `Subtotal: ${formatVmExact(receipt.subtotalArs)}`,
      `Descuento por monedas: −${formatVmExact(receipt.discountArs)}`,
      `*Monedas gastadas:* −${formatVmExact(receipt.spentArs)} (${fmtArs(receipt.spentArs)})`,
      `Monedas restantes: ${formatVmExact(receipt.remainingArs)}`,
      "",
      "¿Me activás los servicios?",
    ];
    lastReceiptText = lines.join("\n");

    receiptModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeReceiptModal() {
    if (receiptModal) receiptModal.hidden = true;
    document.body.style.overflow = "";
  }

  async function handlePayWithWallet() {
    if (!sb || !currentUser) return;
    const btn = document.getElementById("pay-with-wallet-btn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Procesando pago...";
    }
    try {
      const cleanItems = sanitizeCombo(state.combo);
      const wholesaleItems = getWholesaleItems();
      const itemSnapshot = [
        ...cleanItems.map((entry) => {
          const s = getServiceById(entry.id);
          const p = s.plans[entry.planIndex];
          return { name: s.name, plan: p.name, priceArs: p.priceArs };
        }),
        ...wholesaleItems.map((entry) => {
          const s = getServiceById(entry.id);
          const p = s.plans[Math.min(entry.planIndex, s.plans.length - 1)];
          const unitW = typeof p.resellerPriceArs === "number" ? p.resellerPriceArs : p.priceArs;
          return { name: `${s.name} (Mayorista)`, plan: `${p.name} × ${entry.qty} u.`, priceArs: unitW * entry.qty };
        }),
      ];
      const payerEmail = currentUser.email;

      const { data, error } = await sb.rpc("pay_order_with_wallet", {
        p_items: cleanItems,
        p_coupon_code: null,
        p_wholesale: wholesaleItems,
      });
      if (error) {
        showToast(error.message || "No se pudo completar el pago con saldo.", "info");
        return;
      }

      const wDisc = Number(data.wallet_discount_ars) || 0;
      const wPct = Number(data.wallet_discount_pct) || WALLET_DISCOUNT_PCT;
      const spent = Number(data.total_ars) || 0;
      const sub = Number(data.subtotal_ars) || spent + wDisc;
      const newBal = Number(data.new_balance_ars) || 0;

      walletBalanceArs = newBal;
      state.combo = [];
      if (window.VoltraReseller && typeof window.VoltraReseller.clear === "function") {
        window.VoltraReseller.clear();
      }
      appliedCoupon = null;
      couponFeedback = { text: "", variant: "" };
      couponInputs.forEach((inp) => { inp.value = ""; });
      saveState();
      renderAll();
      await loadWalletData();

      const pm = document.getElementById("payment-modal");
      if (pm) pm.hidden = true;

      showToast(
        `¡Pago confirmado! Se descontaron ${fmtArs(spent)} de tu saldo.`,
        "success"
      );

      openReceiptModal({
        orderCode: data.order_code,
        checksum: data.checksum || "0000",
        email: payerEmail,
        items: itemSnapshot,
        subtotalArs: sub,
        discountPct: wPct,
        discountArs: wDisc,
        spentArs: spent,
        remainingArs: newBal,
      });
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Pagar con mi Saldo";
      }
    }
  }

  window.VoltraWallet = {
    refreshPaymentBox: renderPaymentWalletBox,
    syncAndRefresh: () => {
      renderPaymentWalletBox();
      loadWalletData();
    },
    openModal: openWalletModal,
  };

  async function loadUserOrders() {
    cachedOrders = [];
    if (!sb || !currentUser || !currentUser.id) return [];
    try {
      const { data, error } = await sb
        .from("orders")
        .select("order_code, total_ars, checksum, status, items, created_at")
        .order("created_at", { ascending: false })
        .limit(10);
      if (!error && Array.isArray(data)) {
        cachedOrders = data;
      }
    } catch {
      cachedOrders = [];
    }
    return cachedOrders;
  }

  function renderOrdersList(orders) {
    if (!accountOrdersList) return;
    if (!orders || orders.length === 0) {
      accountOrdersList.innerHTML = `<div class="order-row-card" style="color:var(--text-muted);">Todavía no enviaste pedidos con tu cuenta.</div>`;
      return;
    }

    const statusLabels = {
      pending: "Pendiente",
      confirmed: "Confirmado",
      active: "Activo",
      cancelled: "Cancelado",
    };

    accountOrdersList.innerHTML = orders
      .map((o) => {
        const itemsText = Array.isArray(o.items)
          ? o.items.map((it) => `${escapeHtml(it.service_name)} (${escapeHtml(it.plan_name)})`).join(", ")
          : "";
        const dateStr = o.created_at
          ? new Date(o.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" })
          : "";
        const statusCls = ["active", "confirmed"].includes(o.status) ? o.status : "";
        return `
          <div class="order-row-card">
            <div class="order-row-top">
              <strong>${escapeHtml(o.order_code)} · #${escapeHtml(o.checksum)}</strong>
              <span class="order-status-pill ${statusCls}">${escapeHtml(statusLabels[o.status] || "Pendiente")}</span>
            </div>
            <div style="color:var(--text-secondary);margin-bottom:0.2rem;">${itemsText}</div>
            <div style="display:flex;justify-content:space-between;color:var(--text-muted);font-size:0.74rem;">
              <span>${escapeHtml(dateStr)}</span>
              <strong style="color:var(--text);">$${Number(o.total_ars || 0).toLocaleString("es-AR")}</strong>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function mapAuthError(err) {
    const msg = String((err && err.message) || "").toLowerCase();
    if (msg.includes("invalid login credentials")) return "Correo o contraseña incorrectos.";
    if (msg.includes("email not confirmed")) return "Primero confirmá tu correo haciendo clic en el enlace que te enviamos.";
    if (msg.includes("already registered") || msg.includes("user already exists")) return "Ese correo ya está registrado. Probá iniciar sesión.";
    if (msg.includes("rate limit") || msg.includes("too many requests")) return "Hiciste muchos intentos seguidos. Esperá un momento y volvé a intentar.";
    if (msg.includes("password")) return "La contraseña debe tener al menos 6 caracteres.";
    if (msg.includes("email")) return "Ingresá un correo electrónico válido.";
    return "No pudimos completar la acción. Probá de nuevo en unos segundos.";
  }

  function loadUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((u) => u && typeof u.email === "string" && typeof u.passwordHash === "string" && typeof u.salt === "string")
        : [];
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch {
      // Ignore storage errors
    }
  }

  function loadSession() {
    try {
      const raw =
        localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.email !== "string" || typeof parsed.name !== "string") return null;
      return {
        name: sanitizeWaText(parsed.name, 60),
        email: parsed.email.trim().toLowerCase().slice(0, 100),
        phone: sanitizeWaText(parsed.phone || "", 24),
        isDemo: Boolean(parsed.isDemo),
      };
    } catch {
      return null;
    }
  }

  function saveSession(user, remember = true) {
    currentUser = user
      ? {
          name: sanitizeWaText(user.name, 60),
          email: String(user.email || "").trim().toLowerCase().slice(0, 100),
          phone: sanitizeWaText(user.phone || "", 24),
          isDemo: Boolean(user.isDemo),
        }
      : null;
    try {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      if (currentUser) {
        const target = remember ? localStorage : sessionStorage;
        target.setItem(SESSION_KEY, JSON.stringify(currentUser));
      }
    } catch {
      // Ignore storage errors
    }
  }

  /* WhatsApp Link Builders (sanitized, unique order ref, integrity checksum) */
  function buildWhatsAppUrl(message) {
    if (!SAFE_WA_NUMBER) return "#";
    return `https://wa.me/${SAFE_WA_NUMBER}?text=${encodeURIComponent(message)}`;
  }

  function getGreetingPrefix() {
    return currentUser
      ? `Hola ${BRAND_NAME}, soy ${sanitizeWaText(currentUser.name, 40)}. `
      : `Hola ${BRAND_NAME}! `;
  }

  function getWholesaleItems() {
    return window.VoltraReseller && typeof window.VoltraReseller.getItems === "function"
      ? window.VoltraReseller.getItems()
      : [];
  }

  function getCartSubtotalArs() {
    let total = 0;
    sanitizeCombo(state.combo).forEach((entry) => {
      const s = getServiceById(entry.id);
      if (s) total += s.plans[entry.planIndex].priceArs;
    });
    getWholesaleItems().forEach((entry) => {
      const s = getServiceById(entry.id);
      if (!s) return;
      const plan = s.plans[Math.min(entry.planIndex, s.plans.length - 1)];
      const unitW = typeof plan.resellerPriceArs === "number" ? plan.resellerPriceArs : plan.priceArs;
      total += unitW * entry.qty;
    });
    return total;
  }

  function computeCouponDiscountArs(subtotalArs) {
    if (!appliedCoupon || subtotalArs <= 0) return 0;
    if (subtotalArs < (appliedCoupon.min_total_ars || 0)) return 0;
    if (appliedCoupon.discount_type === "percent") {
      return Math.min(subtotalArs, Math.floor((subtotalArs * appliedCoupon.discount_value) / 100));
    }
    if (appliedCoupon.discount_type === "fixed") {
      return Math.min(subtotalArs, appliedCoupon.discount_value);
    }
    return 0;
  }

  function renderCouponUI(subtotalArs) {
    const discountArs = computeCouponDiscountArs(subtotalArs);
    if (appliedCoupon && subtotalArs > 0 && subtotalArs < (appliedCoupon.min_total_ars || 0)) {
      appliedCoupon = null;
      couponFeedback = {
        text: "Quitamos el cupón porque tu carrito bajó del monto mínimo.",
        variant: "error",
      };
    }

    couponPills.forEach((pill, i) => {
      if (appliedCoupon && discountArs > 0) {
        pill.hidden = false;
        if (couponPillTexts[i]) {
          couponPillTexts[i].textContent = `${appliedCoupon.code} (${appliedCoupon.label}) · −${formatMoney(discountArs)}`;
        }
      } else {
        pill.hidden = true;
      }
    });

    couponMsgs.forEach((el) => {
      if (couponFeedback.text) {
        el.hidden = false;
        el.textContent = couponFeedback.text;
        el.className = `coupon-feedback ${couponFeedback.variant || ""}`.trim();
      } else {
        el.hidden = true;
        el.textContent = "";
      }
    });
  }

  async function applyCouponCode(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    const subtotalArs = getCartSubtotalArs();

    if (!code) {
      couponFeedback = { text: "Escribí un código de cupón.", variant: "error" };
      renderCouponUI(subtotalArs);
      return;
    }

    if (subtotalArs <= 0) {
      couponFeedback = { text: "Primero sumá al menos un servicio al carrito.", variant: "error" };
      renderCouponUI(subtotalArs);
      return;
    }

    if (!/^[A-Z0-9_-]{2,32}$/.test(code)) {
      couponFeedback = { text: "Cupón no válido o vencido.", variant: "error" };
      renderCouponUI(subtotalArs);
      return;
    }

    couponApplyBtns.forEach((b) => {
      b.disabled = true;
      b.textContent = "...";
    });

    try {
      if (!sb) {
        appliedCoupon = null;
        couponFeedback = { text: "Cupón no válido o vencido.", variant: "error" };
      } else {
        const { data, error } = await sb.rpc("validate_coupon", {
          p_code: code,
          p_subtotal_ars: subtotalArs,
        });
        if (error || !data || !data.valid) {
          appliedCoupon = null;
          couponFeedback = {
            text: (data && data.message) || "Cupón no válido o vencido.",
            variant: "error",
          };
        } else {
          appliedCoupon = {
            code: data.code,
            discount_type: data.discount_type,
            discount_value: data.discount_value,
            min_total_ars: data.min_total_ars || 0,
            label: data.label,
          };
          couponInputs.forEach((inp) => { inp.value = data.code; });
          couponFeedback = { text: data.message || `Cupón ${data.code} aplicado.`, variant: "success" };
          showToast(couponFeedback.text, "success");
        }
      }
    } catch {
      appliedCoupon = null;
      couponFeedback = { text: "No pudimos validar el cupón. Probá de nuevo.", variant: "error" };
    } finally {
      couponApplyBtns.forEach((b) => {
        b.disabled = false;
        b.textContent = "Aplicar";
      });
      renderCombo();
    }
  }

  function removeCoupon() {
    appliedCoupon = null;
    couponFeedback = { text: "", variant: "" };
    couponInputs.forEach((inp) => { inp.value = ""; });
    renderCombo();
  }

  window.VoltraCoupon = {
    getApplied: () => (appliedCoupon ? { ...appliedCoupon } : null),
    getDiscountArs: (subtotalArs) => computeCouponDiscountArs(subtotalArs),
  };

  function getComboMessage() {
    const cleanItems = sanitizeCombo(state.combo);
    const wholesaleItems = getWholesaleItems();
    if (cleanItems.length === 0 && wholesaleItems.length === 0) {
      return `${getGreetingPrefix()}Quería consultar por los planes y combos disponibles (Flow TV Full, Netflix, Disney+, Prime Video, etc.).`;
    }

    let totalArs = 0;
    const lines = [`${getGreetingPrefix()}Quiero confirmar mi pedido en ${BRAND_NAME}:`];
    lines.push(`Pedido: ${state.orderCode}`);
    lines.push("");
    lines.push("🛒 *Mi carrito:*");

    let n = 1;
    cleanItems.forEach((entry) => {
      const s = getServiceById(entry.id);
      const plan = s.plans[entry.planIndex];
      totalArs += plan.priceArs;
      const period = plan.period || "/mes";
      const screens = plan.screens === 1 ? "1 pantalla" : `${plan.screens} disp.`;
      lines.push(`${n++}. *${s.name}* — ${plan.name} (${screens}): ${formatMoney(plan.priceArs)}${period}`);
    });

    if (wholesaleItems.length > 0) {
      lines.push("");
      lines.push("💼 *Lotes Mayoristas (mín. 5 u.):*");
      wholesaleItems.forEach((entry) => {
        const s = getServiceById(entry.id);
        const plan = s.plans[entry.planIndex];
        const unitW = typeof plan.resellerPriceArs === "number" ? plan.resellerPriceArs : plan.priceArs;
        const subW = unitW * entry.qty;
        totalArs += subW;
        lines.push(`${n++}. *${s.name}* (Mayorista) — ${plan.name} × *${entry.qty} cuentas* (${formatMoney(unitW)} c/u): ${formatMoney(subW)}`);
      });
    }

    const discountArs = computeCouponDiscountArs(totalArs);
    const finalArs = Math.max(0, totalArs - discountArs);
    lines.push("");
    if (discountArs > 0 && appliedCoupon) {
      lines.push(`Subtotal: ${formatMoney(totalArs)}`);
      lines.push(`Cupón *${appliedCoupon.code}* (${appliedCoupon.label}): −${formatMoney(discountArs)}`);
      lines.push(`*Total con descuento:* ${formatMoney(finalArs)}`);
    } else {
      lines.push(`*Total del carrito:* ${formatMoney(totalArs)}`);
    }
    if (wholesaleItems.length === 0) {
      lines.push(`Código de verificación: #${computeCartChecksum(cleanItems)}`);
    }
    lines.push("Activación por WhatsApp. ¿Cómo coordinamos el pago?");
    return lines.join("\n");
  }

  function refreshWhatsAppLinks() {
    const comboMessage = getComboMessage();
    const comboUrl = buildWhatsAppUrl(comboMessage);
    const generalUrl = buildWhatsAppUrl(
      `${getGreetingPrefix()}Quiero información sobre servicios digitales (Flow TV Full, Netflix, Prime Video, Disney+, etc.).`
    );

    if (waMessagePreview) {
      waMessagePreview.textContent = comboMessage;
    }

    heroWaBtn.href = state.combo.length > 0 ? comboUrl : generalUrl;
    if (spotlightWaBtn) {
      const flowService = getServiceById("flow");
      const flowEntry = getComboEntry("flow");
      const flowPlan = flowService
        ? flowService.plans[Math.min(flowEntry ? flowEntry.planIndex : 1, flowService.plans.length - 1)]
        : null;
      const flowMsg = flowPlan
        ? `${getGreetingPrefix()}Quiero activar Flow TV Full + Pack Fútbol (${flowPlan.name} — ${formatMoney(flowPlan.priceArs)}${flowPlan.period || "/mes"}).`
        : `${getGreetingPrefix()}Quiero activar Flow TV Full + Pack Fútbol.`;
      spotlightWaBtn.href = buildWhatsAppUrl(flowMsg);
    }
    bannerWaBtn.href = comboUrl;
    footerWaLink.href = comboUrl;
    waFloatBtn.href = comboUrl;
  }

  /* Service Helpers */
  function getServiceById(id) {
    return SERVICES.find((s) => s.id === id);
  }

  function getComboEntry(id) {
    return state.combo.find((c) => c.id === id);
  }

  function computePriceArs(baseArs) {
    return baseArs;
  }

  function formatMoney(baseArs) {
    const adjustedArs = computePriceArs(baseArs);
    if (state.currency === "VM") {
      return formatVm(adjustedArs);
    }
    return `$${adjustedArs.toLocaleString("es-AR")}`;
  }

  function minPlanPrice(service) {
    return Math.min(...service.plans.map((p) => p.priceArs));
  }

  function maxPlanPrice(service) {
    return Math.max(...service.plans.map((p) => p.priceArs));
  }

  function showToast(message, variant = "info") {
    const el = document.createElement("div");
    el.className = `toast ${variant}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2700);
  }

  function qualityRank(q) {
    if (/4K/i.test(q)) return 4;
    if (/Full HD|1080p/i.test(q)) return 3;
    if (/HD|720p/i.test(q)) return 2;
    return 1;
  }

  function getFilteredServices() {
    const query = state.search.trim().toLowerCase();

    const filtered = SERVICES.filter((service) => {
      const matchesFilter =
        state.filter === "all" || service.tags.includes(state.filter);

      const searchable = [
        service.name,
        service.description,
        service.keywords,
        CATEGORY_LABELS[service.category],
        ...service.content,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);
      return matchesFilter && matchesSearch;
    });

    const sorted = [...filtered];
    switch (state.sort) {
      case "price-asc":
        sorted.sort((a, b) => minPlanPrice(a) - minPlanPrice(b));
        break;
      case "price-desc":
        sorted.sort((a, b) => minPlanPrice(b) - minPlanPrice(a));
        break;
      case "rating-desc":
        sorted.sort((a, b) => b.rating - a.rating || a.featured - b.featured);
        break;
      case "screens-desc":
        sorted.sort((a, b) => b.maxScreens - a.maxScreens || a.featured - b.featured);
        break;
      default:
        sorted.sort((a, b) => a.featured - b.featured);
    }

    return sorted;
  }

  /* Render Auth State */
  function renderAuth() {
    if (currentUser) {
      const firstName = currentUser.name.trim().split(/\s+/)[0] || "Usuario";
      const initial = firstName.charAt(0).toUpperCase();

      openAuthBtn.hidden = true;
      userMenuWrap.hidden = false;
      userAvatar.textContent = initial;
      userNameLabel.textContent = firstName;
      dropdownUserName.textContent = currentUser.name;
      dropdownUserEmail.textContent = currentUser.email;
      bannerAuthBtn.textContent = "Ver mi cuenta";
      footerAuthLink.textContent = `Mi cuenta (${firstName})`;
    } else {
      openAuthBtn.hidden = false;
      userMenuWrap.hidden = true;
      userDropdown.hidden = true;
      userMenuBtn.setAttribute("aria-expanded", "false");
      bannerAuthBtn.textContent = "Crear cuenta gratis";
      footerAuthLink.textContent = "Iniciar sesión / Registro";
    }
    refreshWhatsAppLinks();
  }

  /* Render Catalog */
  function renderCatalog() {
    const list = getFilteredServices();
    resultsCount.textContent = `Mostrando ${list.length} ${list.length === 1 ? "servicio" : "servicios"}`;
    clearSearchBtn.hidden = !state.search.trim();

    if (list.length === 0) {
      servicesGrid.innerHTML = "";
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;
    servicesGrid.innerHTML = list
      .map((s) => {
        const entry = getComboEntry(s.id);
        const isSelected = Boolean(entry);
        const minPlan = s.plans.reduce((a, b) => (a.priceArs <= b.priceArs ? a : b));
        const basePrice = minPlan.priceArs;
        const basePeriod = minPlan.period || "/mes";
        const planText =
          s.plans.length === 1 ? minPlan.name : `${s.plans.length} planes`;

        const chips = [];
        chips.push(`<span class="chip">${s.maxQuality}</span>`);
        chips.push(
          `<span class="chip">${s.maxScreens} ${s.maxScreens === 1 ? "pantalla" : "pantallas"}</span>`
        );
        if (s.liveTv === "yes") {
          chips.push(`<span class="chip chip-accent">TV en vivo</span>`);
        }
        if (s.sports === "yes") {
          chips.push(`<span class="chip chip-sports">Deportes</span>`);
        }
        if (s.id === "flow") {
          chips.push(`<span class="chip chip-accent">✓ Incluye prueba</span>`);
        }
        chips.push(`<span class="chip chip-wa">Activación WhatsApp</span>`);

        return `
          <article class="service-card ${isSelected ? "selected" : ""} ${s.isMainService ? "featured-main" : ""}" style="--brand-color: ${s.color};">
            ${s.isMainService ? `<div class="main-ribbon">★ Servicio principal · Pack Fútbol incluido</div>` : ""}
            <div class="card-head">
              <div class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</div>
              <div class="card-title-wrap">
                <div class="card-title-row">
                  <h3>${s.name}</h3>
                  <span class="rating-chip" title="Calificación de referencia">★ ${s.rating.toFixed(1)}</span>
                </div>
                <div class="card-category">${CATEGORY_LABELS[s.category]}</div>
              </div>
            </div>

            <p class="card-desc">${s.description}</p>

            <div class="feature-chips">${chips.join("")}</div>

            <div class="card-price-row">
              <div class="price-block">
                <small>Desde</small>
                <span class="price-value">${formatMoney(basePrice)}</span>
                <span class="price-period">${basePeriod}</span>
                ${state.currency !== "VM" ? `<span class="vm-price-pill">🪙 ${formatVm(basePrice)}</span>` : ""}
              </div>
              <span class="plans-hint">${planText}</span>
            </div>

            <div class="card-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="details" data-id="${s.id}">
                Ver planes
              </button>
              <button type="button" class="btn ${isSelected ? "btn-added" : "btn-primary"} btn-sm" data-action="toggle-combo" data-id="${s.id}">
                ${isSelected ? "✓ En tu combo" : "+ Sumar al combo"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* Render Combo Calculator + Drawer (Unified: Retail + Wholesale) */
  function renderCombo() {
    const wholesaleItems = getWholesaleItems();
    const totalCount = state.combo.length + wholesaleItems.length;
    headerComboCount.textContent = String(totalCount);
    drawerSubtitle.textContent = `${totalCount} ${
      totalCount === 1 ? "ítem en tu carrito" : "ítems en tu carrito"
    }`;

    if (totalCount === 0) {
      const emptyMarkup = `
        <div class="combo-empty">
          <strong>Todavía no sumaste servicios</strong>
          <span>Hacé clic en "+ Sumar al combo" o en el apartado Mayorista para agregar productos.</span>
        </div>
      `;
      comboItemsEl.innerHTML = emptyMarkup;
      drawerItems.innerHTML = emptyMarkup;
    } else {
      const retailMarkup = state.combo
        .map((entry) => {
          const s = getServiceById(entry.id);
          const safeIndex = Math.min(entry.planIndex, s.plans.length - 1);
          const plan = s.plans[safeIndex];
          const options = s.plans
            .map(
              (p, i) =>
                `<option value="${i}" ${i === safeIndex ? "selected" : ""}>${p.name} — ${p.quality} (${p.screens} pant.)</option>`
            )
            .join("");

          return `
            <div class="combo-row" style="--brand-color: ${s.color};">
              <div class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</div>
              <div class="combo-row-info">
                <h4>${s.name}</h4>
                <select class="combo-plan-select" data-action="change-plan" data-id="${s.id}" aria-label="Elegir plan de ${s.name}">
                  ${options}
                </select>
              </div>
              <div class="combo-row-price">${formatMoney(plan.priceArs)}<small style="display:block;font-size:0.7rem;color:var(--text-muted);font-weight:500;">${plan.period || "/mes"}</small></div>
              <button type="button" class="remove-btn" data-action="remove-combo" data-id="${s.id}" aria-label="Quitar ${s.name} del combo">&times;</button>
            </div>
          `;
        })
        .join("");

      const wholesaleMarkup = wholesaleItems
        .map((entry) => {
          const s = getServiceById(entry.id);
          const safeIndex = Math.min(entry.planIndex, s.plans.length - 1);
          const plan = s.plans[safeIndex];
          const unitW = typeof plan.resellerPriceArs === "number" ? plan.resellerPriceArs : plan.priceArs;
          const subW = unitW * entry.qty;
          const options = s.plans
            .map(
              (p, i) => {
                const pw = typeof p.resellerPriceArs === "number" ? p.resellerPriceArs : p.priceArs;
                return `<option value="${i}" ${i === safeIndex ? "selected" : ""}>${p.name} — ${formatMoney(pw)} c/u (${entry.qty} u.)</option>`;
              }
            )
            .join("");

          return `
            <div class="combo-row combo-row-wholesale" style="--brand-color: ${s.color};">
              <div class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</div>
              <div class="combo-row-info">
                <h4>${s.name} <span class="wholesale-inline-tag">Mayorista · ${entry.qty} u.</span></h4>
                <select class="combo-plan-select" data-action="change-reseller-plan" data-id="${s.id}" aria-label="Elegir plan mayorista de ${s.name}">
                  ${options}
                </select>
              </div>
              <div class="combo-row-price">${formatMoney(subW)}<small style="display:block;font-size:0.7rem;color:#6ee7b7;font-weight:600;">${formatMoney(unitW)} c/u</small></div>
              <button type="button" class="remove-btn" data-action="remove-reseller" data-id="${s.id}" aria-label="Quitar ${s.name} mayorista">&times;</button>
            </div>
          `;
        })
        .join("");

      const rowsMarkup = retailMarkup + wholesaleMarkup;
      comboItemsEl.innerHTML = rowsMarkup;
      drawerItems.innerHTML = rowsMarkup;
    }

    let totalBaseArs = 0;
    let totalScreens = 0;
    let bestQualityLabel = "—";
    let bestQualityRank = 0;
    const catTotals = {};

    state.combo.forEach((entry) => {
      const s = getServiceById(entry.id);
      const safeIndex = Math.min(entry.planIndex, s.plans.length - 1);
      const plan = s.plans[safeIndex];
      totalBaseArs += plan.priceArs;
      totalScreens += plan.screens;

      const rank = qualityRank(plan.quality);
      if (rank > bestQualityRank) {
        bestQualityRank = rank;
        bestQualityLabel = rank === 4 ? "4K UHD" : rank === 3 ? "Full HD" : rank === 2 ? "HD" : "Audio";
      }

      catTotals[s.category] = (catTotals[s.category] || 0) + plan.priceArs;
    });

    wholesaleItems.forEach((entry) => {
      const s = getServiceById(entry.id);
      const safeIndex = Math.min(entry.planIndex, s.plans.length - 1);
      const plan = s.plans[safeIndex];
      const unitW = typeof plan.resellerPriceArs === "number" ? plan.resellerPriceArs : plan.priceArs;
      const subW = unitW * entry.qty;
      totalBaseArs += subW;
      totalScreens += plan.screens * entry.qty;
      const rank = qualityRank(plan.quality);
      if (rank > bestQualityRank) {
        bestQualityRank = rank;
        bestQualityLabel = rank === 4 ? "4K UHD" : rank === 3 ? "Full HD" : rank === 2 ? "HD" : "Audio";
      }
      catTotals[s.category] = (catTotals[s.category] || 0) + subW;
    });

    const discountArs = computeCouponDiscountArs(totalBaseArs);
    const finalBaseArs = Math.max(0, totalBaseArs - discountArs);
    const formattedMonthly = formatMoney(finalBaseArs);
    const formattedAnnual = formatMoney(finalBaseArs * 12);

    renderCouponUI(totalBaseArs);

    summaryMonthly.textContent = formattedMonthly;
    summaryAnnual.textContent =
      discountArs > 0 && appliedCoupon
        ? `Descuento ${appliedCoupon.code}: −${formatMoney(discountArs)}`
        : wholesaleItems.length > 0
          ? "Incluye productos minoristas y lotes mayoristas"
          : `Equivale a ${formattedAnnual} por año`;
    drawerTotal.textContent = formattedMonthly;

    metricCount.textContent = String(totalCount);
    metricScreens.textContent = String(totalScreens);
    metricQuality.textContent = bestQualityLabel;

    // Budget Meter
    const adjustedTotalArs = computePriceArs(finalBaseArs);
    budgetSlider.value = String(state.budgetArs);
    budgetValue.textContent =
      state.currency === "VM"
        ? formatVm(state.budgetArs)
        : `$${state.budgetArs.toLocaleString("es-AR")}`;

    const pct = state.budgetArs > 0 ? Math.min((adjustedTotalArs / state.budgetArs) * 100, 100) : 0;
    budgetFill.style.width = `${pct}%`;
    budgetFill.classList.remove("warn", "over");

    if (totalBaseArs === 0) {
      budgetStatus.textContent = "Agregá servicios para ver cómo venís con tu presupuesto.";
    } else if (adjustedTotalArs > state.budgetArs) {
      budgetFill.classList.add("over");
      const diffArs = adjustedTotalArs - state.budgetArs;
      const diffFormatted =
        state.currency === "VM"
          ? formatVmExact(diffArs)
          : `$${diffArs.toLocaleString("es-AR")}`;
      budgetStatus.textContent = `Te pasás por ${diffFormatted} de tu presupuesto mensual.`;
    } else {
      if (pct >= 85) budgetFill.classList.add("warn");
      const leftArs = state.budgetArs - adjustedTotalArs;
      const leftFormatted =
        state.currency === "VM"
          ? formatVmExact(leftArs)
          : `$${leftArs.toLocaleString("es-AR")}`;
      budgetStatus.textContent = `Dentro del presupuesto: te quedan ${leftFormatted} disponibles.`;
    }

    const breakdownEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    if (breakdownEntries.length === 0) {
      categoryBreakdown.innerHTML = `<span style="font-size:0.82rem;color:var(--text-muted);">Sin datos todavía.</span>`;
    } else {
      categoryBreakdown.innerHTML = breakdownEntries
        .map(([cat, ars]) => {
          const share = totalBaseArs > 0 ? Math.round((ars / totalBaseArs) * 100) : 0;
          return `
            <div class="breakdown-row">
              <div class="breakdown-meta">
                <span>${CATEGORY_LABELS[cat]}</span>
                <strong>${formatMoney(ars)} (${share}%)</strong>
              </div>
              <div class="breakdown-track">
                <div class="breakdown-fill" style="width:${share}%;"></div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    refreshWhatsAppLinks();
  }

  /* Render Flagship Flow TV Full Spotlight */
  function renderSpotlight() {
    if (!spotlightPlansEl) return;
    const flow = getServiceById("flow");
    if (!flow) return;
    const entry = getComboEntry("flow");

    spotlightPlansEl.innerHTML = flow.plans
      .map((p, idx) => {
        const isRecommended = idx === 1;
        const isSelected = entry && entry.planIndex === idx;
        return `
          <button type="button" class="spotlight-plan-tile ${isRecommended ? "recommended" : ""} ${isSelected ? "selected-plan" : ""}" data-action="select-plan" data-id="flow" data-plan="${idx}">
            <div class="sp-top">
              <strong>${p.name.replace(" (Pack Fútbol)", "")}</strong>
              ${isRecommended ? `<span class="sp-tag">Más elegido</span>` : ""}
            </div>
            <div class="sp-price">
              ${formatMoney(p.priceArs)}
              <span>${p.period || "/mes"}</span>
              ${state.currency !== "VM" ? `<div class="vm-price-pill sp-vm-line">🪙 ${formatVm(p.priceArs)}</div>` : ""}
            </div>
            <small>${p.screens === 1 ? "1 pantalla" : `Hasta ${p.screens} dispositivos`} · Incluye prueba · Pack Fútbol</small>
            <span class="sp-cta">${isSelected ? "✓ En tu combo" : "+ Elegir plan"}</span>
          </button>
        `;
      })
      .join("");
  }

  /* Render Comparison Table */
  function renderCompareTable() {
    const rows = state.compareOnlyCombo
      ? SERVICES.filter((s) => Boolean(getComboEntry(s.id)))
      : SERVICES;

    if (rows.length === 0) {
      compareTbody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align:center;padding:2.2rem;color:var(--text-secondary);">
            No tenés servicios en tu combo todavía. Desactivá "Solo mi combo" o sumá plataformas desde el catálogo.
          </td>
        </tr>
      `;
      return;
    }

    const renderStatus = (val, label) => {
      if (val === "yes") return `<span class="check-yes">✓ ${label}</span>`;
      if (val === "partial") return `<span class="check-partial">◐ ${label}</span>`;
      return `<span class="check-no">— ${label}</span>`;
    };

    compareTbody.innerHTML = rows
      .map((s) => {
        const isSelected = Boolean(getComboEntry(s.id));
        const basePlan = s.plans.reduce((a, b) => (a.priceArs <= b.priceArs ? a : b));
        const topPlan = s.plans.reduce((a, b) => (a.priceArs >= b.priceArs ? a : b));
        const topCell = s.plans.length > 1 ? `${formatMoney(topPlan.priceArs)}${topPlan.period && topPlan.period !== "/mes" ? ` <small style="color:var(--text-muted)">${topPlan.period}</small>` : ""}` : `<span style="color:var(--text-muted)">Único plan</span>`;
        return `
          <tr class="${s.isMainService ? "row-main-service" : ""}" style="--brand-color: ${s.color};">
            <td>
              <div class="table-brand">
                <span class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</span>
                <span>${s.name}</span>
                ${s.isMainService ? `<span class="pill-mini pill-principal">★ Principal</span>` : ""}
              </div>
            </td>
            <td><strong>${formatMoney(basePlan.priceArs)}</strong>${basePlan.period && basePlan.period !== "/mes" ? ` <small style="color:var(--text-muted)">${basePlan.period}</small>` : ""}${state.currency !== "VM" ? `<div class="vm-price-pill">🪙 ${formatVm(basePlan.priceArs)}</div>` : ""}</td>
            <td>${topCell}</td>
            <td>${s.maxQuality}</td>
            <td>Hasta ${s.maxScreens}</td>
            <td>${renderStatus(s.liveTv, s.liveTvLabel)}</td>
            <td>${renderStatus(s.sports, s.sportsLabel)}</td>
            <td>${s.downloads ? `<span class="check-yes">✓ Sí</span>` : `<span class="check-no">— No</span>`}</td>
            <td>★ ${s.rating.toFixed(1)}</td>
            <td>
              <button type="button" class="btn ${isSelected ? "btn-added" : "btn-secondary"} btn-sm" data-action="toggle-combo" data-id="${s.id}">
                ${isSelected ? "✓ En combo" : "+ Sumar"}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  /* Service Detail Modal */
  function openModal(id) {
    const s = getServiceById(id);
    if (!s) return;
    const entry = getComboEntry(id);
    const activePlanIdx = entry ? Math.min(entry.planIndex, s.plans.length - 1) : 0;
    const activePlan = s.plans[activePlanIdx];
    const waServiceUrl = buildWhatsAppUrl(
      `${getGreetingPrefix()}Quiero activar ${s.name} (plan ${activePlan.name} — ${formatMoney(activePlan.priceArs)}${activePlan.period || "/mes"}). ¿Cómo seguimos?`
    );

    const plansMarkup = s.plans
      .map((p, idx) => {
        const isCurrentPlan = entry && entry.planIndex === idx;
        return `
          <div class="plan-card ${isCurrentPlan ? "active-plan" : ""}">
            <h4>${p.name}</h4>
            <div class="plan-price">${formatMoney(p.priceArs)}<small style="font-size:0.75rem;color:var(--text-muted);font-weight:500;"> ${p.period || "/mes"}</small>${state.currency !== "VM" ? `<div class="vm-price-pill">🪙 ${formatVm(p.priceArs)}</div>` : ""}</div>
            <ul class="plan-specs">
              <li>Calidad: ${p.quality}</li>
              <li>Simultáneas: ${p.screens} ${p.screens === 1 ? "pantalla" : "pantallas"}</li>
              <li>Detalle: ${p.ads}</li>
            </ul>
            <button type="button" class="btn ${isCurrentPlan ? "btn-added" : "btn-primary"} btn-sm btn-full" data-action="select-plan" data-id="${s.id}" data-plan="${idx}">
              ${isCurrentPlan ? "✓ Plan seleccionado" : "Elegir este plan"}
            </button>
          </div>
        `;
      })
      .join("");

    modalBody.innerHTML = `
      <div class="modal-hero" style="--brand-color: ${s.color};">
        <div class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</div>
        <div>
          <h2 id="modal-title">${s.name}</h2>
          <p>${CATEGORY_LABELS[s.category]} · ★ ${s.rating.toFixed(1)} · ${s.maxQuality}</p>
        </div>
      </div>

      <p class="modal-desc">${s.description}</p>

      <h3 class="modal-section-title">Planes disponibles · Activación por WhatsApp</h3>
      <div class="modal-plans">${plansMarkup}</div>

      <div class="modal-highlights">
        <div class="modal-list-box">
          <strong style="font-size:0.86rem;">Lo mejor de ${s.name}</strong>
          <ul>
            ${s.highlights.map((h) => `<li>${h}</li>`).join("")}
          </ul>
        </div>
        <div class="modal-list-box">
          <strong style="font-size:0.86rem;">Contenido destacado</strong>
          <ul>
            ${s.content.map((c) => `<li>${c}</li>`).join("")}
          </ul>
        </div>
      </div>

      <div class="modal-footer-links">
        <span>Dispositivos: ${s.devices}</span>
        <div class="modal-footer-btns">
          <a href="${waServiceUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">
            Activar por WhatsApp
          </a>
          <a href="${safeHttpsUrl(s.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
            Web oficial ↗
          </a>
        </div>
      </div>
    `;

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modalClose.focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  /* Auth Modals */
  function setAuthTab(tabName) {
    const isTabView = tabName === "login" || tabName === "register";
    if (authTabsWrap) authTabsWrap.hidden = !isTabView;

    authTabs.forEach((tab) => {
      const active = tab.dataset.authTab === tabName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    loginForm.hidden = tabName !== "login";
    registerForm.hidden = tabName !== "register";
    forgotForm.hidden = tabName !== "forgot";
    resetForm.hidden = tabName !== "reset";

    [loginError, registerError, forgotError, resetError, authSuccess, registerSuccess, forgotSuccess, resetSuccess].forEach((el) => {
      if (el) el.hidden = true;
    });
    if (resendConfirmBtn) resendConfirmBtn.hidden = true;
  }

  function showFormSuccess(el, msg) {
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }

  function openAuthModal(initialTab = "login") {
    if (currentUser && initialTab !== "reset") {
      openAccountModal();
      return;
    }
    setAuthTab(initialTab);
    authModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeAuthModal() {
    authModal.hidden = true;
    document.body.style.overflow = "";
  }

  async function openAccountModal() {
    if (!currentUser) {
      openAuthModal("login");
      return;
    }
    const firstInitial = (currentUser.name.trim().charAt(0) || "V").toUpperCase();
    accountAvatarLg.textContent = firstInitial;
    accountModalTitle.textContent = currentUser.name;
    const verifiedTag = currentUser.emailConfirmed ? " · Verificado ✓" : "";
    accountEmailText.textContent = currentUser.phone
      ? `${currentUser.email}${verifiedTag} · ${currentUser.phone}`
      : `${currentUser.email}${verifiedTag}`;

    let totalArs = 0;
    const cleanItems = sanitizeCombo(state.combo);
    const names = cleanItems.map((entry) => {
      const s = getServiceById(entry.id);
      const plan = s.plans[entry.planIndex];
      totalArs += plan.priceArs;
      return `${escapeHtml(s.name)} (${escapeHtml(plan.name)})`;
    });

    accountSummaryBox.innerHTML =
      names.length > 0
        ? `<div><strong>Carrito guardado (${names.length}):</strong></div><div style="margin-top:0.35rem;">${names.join(", ")}</div><div style="margin-top:0.55rem;">Total: <strong>${escapeHtml(formatMoney(totalArs))}</strong></div>`
        : `Todavía no guardaste servicios en tu carrito personal.`;

    accountOrdersList.innerHTML = `<div class="order-row-card" style="color:var(--text-muted);">Cargando tus pedidos...</div>`;

    userDropdown.hidden = true;
    userMenuBtn.setAttribute("aria-expanded", "false");
    accountModal.hidden = false;
    document.body.style.overflow = "hidden";

    const [orders] = await Promise.all([loadUserOrders(), loadWalletData()]);
    renderOrdersList(orders);
  }

  function closeAccountModal() {
    accountModal.hidden = true;
    document.body.style.overflow = "";
  }

  function showFormError(el, msg) {
    el.textContent = msg;
    el.hidden = false;
  }

  async function handleLogout() {
    clearTimeout(cartSyncTimer);
    if (sb) {
      try {
        await sb.auth.signOut();
      } catch {
        // Proceed with local cleanup
      }
    }
    currentUser = null;
    cachedOrders = [];
    walletBalanceArs = 0;
    walletTxs = [];
    isAdminUser = false;
    updateAdminButtons();
    if (adminSection) adminSection.hidden = true;
    document.body.classList.remove("admin-view");
    updateWalletDisplays();
    state = loadState(null);
    renderAll();
    closeAccountModal();
    showToast("Cerraste sesión. Tus pedidos quedaron protegidos en tu cuenta.");
  }

  /* Dedicated Cart View (replaces cramped side drawer) */
  function showCartView(scrollTop = true) {
    // Exit Mayorista & Admin views if open
    const resellerSec = document.getElementById("revendedores");
    if (resellerSec) resellerSec.hidden = true;
    document.body.classList.remove("wholesale-view");
    document.querySelectorAll('a[href="#revendedores"]').forEach((a) => a.classList.remove("active"));
    if (adminSection) adminSection.hidden = true;
    document.body.classList.remove("admin-view");

    if (comboDrawer) comboDrawer.hidden = true;
    if (comboSection) comboSection.hidden = false;
    document.body.classList.add("cart-view");
    document.body.style.overflow = "";
    if (openComboBtn) openComboBtn.classList.add("active");
    comboHeaderLinks.forEach((a) => a.classList.add("active"));
    if (navLinks) navLinks.classList.remove("open");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");

    if (window.location.hash !== "#combo") {
      window.history.pushState({ view: "cart" }, "", "#combo");
    }
    renderCombo();
    if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function exitCartView(targetHash = "") {
    if (comboSection) comboSection.hidden = true;
    document.body.classList.remove("cart-view");
    if (openComboBtn) openComboBtn.classList.remove("active");
    comboHeaderLinks.forEach((a) => a.classList.remove("active"));
    if (targetHash && targetHash !== "#combo" && targetHash !== "#revendedores") {
      window.history.replaceState({ view: "retail" }, "", targetHash);
      const targetEl = document.querySelector(targetHash);
      if (targetEl) {
        setTimeout(() => targetEl.scrollIntoView({ behavior: "smooth" }), 20);
        return;
      }
    } else if (window.location.hash === "#combo") {
      window.history.pushState({ view: "retail" }, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDrawer() {
    showCartView(true);
  }

  function closeDrawer() {
    if (comboDrawer) comboDrawer.hidden = true;
    document.body.style.overflow = "";
  }

  /* Mutations */
  function toggleCombo(id) {
    const s = getServiceById(id);
    if (!s) return;
    const idx = state.combo.findIndex((c) => c.id === id);
    if (idx >= 0) {
      state.combo.splice(idx, 1);
      showToast(`Quitaste ${s.name} de tu combo.`);
    } else {
      state.combo.push({ id, planIndex: 0 });
      showToast(`Sumaste ${s.name} (${s.plans[0].name}) a tu combo.`, "success");
    }
    saveState();
    renderAll();
  }

  function setPlan(id, planIndex) {
    const s = getServiceById(id);
    if (!s) return;
    const safeIdx = Math.max(0, Math.min(planIndex, s.plans.length - 1));
    const entry = getComboEntry(id);
    if (entry) {
      entry.planIndex = safeIdx;
    } else {
      state.combo.push({ id, planIndex: safeIdx });
    }
    saveState();
    renderAll();
    showToast(`${s.name} actualizado al plan ${s.plans[safeIdx].name}.`, "success");
    if (!modal.hidden) openModal(id);
  }

  function removeFromCombo(id) {
    const s = getServiceById(id);
    state.combo = state.combo.filter((c) => c.id !== id);
    saveState();
    renderAll();
    if (s) showToast(`Quitaste ${s.name} de tu combo.`);
  }

  function applyPreset(key) {
    const preset = PRESET_COMBOS[key];
    if (!preset) return;
    state.combo = preset.items.map((i) => ({ ...i }));
    saveState();
    renderAll();
    showToast(`Cargamos el ${preset.label}.`, "success");
  }

  async function openComboWhatsApp() {
    const cleanItems = sanitizeCombo(state.combo);
    let msg = getComboMessage();
    let orderLabel = state.orderCode;

    // If signed in with retail-only items, register an immutable server-priced order first!
    if (sb && currentUser && cleanItems.length > 0 && getWholesaleItems().length === 0) {
      try {
        const { data: order, error } = await sb.rpc("create_order", { p_items: cleanItems });
        if (!error && order && order.order_code) {
          orderLabel = order.order_code;
          const lines = [`${getGreetingPrefix()}Quiero confirmar mi pedido en ${BRAND_NAME}:`];
          lines.push(`Pedido oficial: ${order.order_code}`);
          lines.push("");
          lines.push("🛒 *Mi carrito (verificado):*");
          (order.items || []).forEach((it, idx) => {
            const screens = it.screens === 1 ? "1 pantalla" : `${it.screens} disp.`;
            lines.push(`${idx + 1}. *${it.service_name}* — ${it.plan_name} (${screens}): $${Number(it.price_ars).toLocaleString("es-AR")}${it.period || "/mes"}`);
          });
          const orderSubtotal = Number(order.total_ars) || 0;
          let finalOrderTotal = orderSubtotal;
          let couponLine = "";
          if (appliedCoupon && orderSubtotal > 0) {
            const { data: cv } = await sb.rpc("validate_coupon", {
              p_code: appliedCoupon.code,
              p_subtotal_ars: orderSubtotal,
            });
            if (cv && cv.valid && Number(cv.discount_ars) > 0) {
              const disc = Number(cv.discount_ars);
              finalOrderTotal = Math.max(0, orderSubtotal - disc);
              couponLine = `Cupón *${cv.code}* (${cv.label}): −$${disc.toLocaleString("es-AR")}`;
            }
          }
          lines.push("");
          if (couponLine) {
            lines.push(`Subtotal verificado: $${orderSubtotal.toLocaleString("es-AR")}`);
            lines.push(couponLine);
            lines.push(`*Total con descuento:* $${finalOrderTotal.toLocaleString("es-AR")}`);
          } else {
            lines.push(`*Total verificado:* $${orderSubtotal.toLocaleString("es-AR")}`);
          }
          lines.push(`Código de verificación: #${order.checksum}`);
          lines.push("Activación por WhatsApp. ¿Cómo coordinamos el pago?");
          msg = lines.join("\n");
          state.orderCode = order.order_code;
          if (waMessagePreview) waMessagePreview.textContent = msg;
        }
      } catch {
        // Fallback to client message if network error
      }
    }

    const url = buildWhatsAppUrl(msg);
    if (url === "#") {
      showToast("Configurá un número de WhatsApp válido.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    showToast(
      cleanItems.length > 0
        ? `Pedido ${orderLabel} listo en WhatsApp.`
        : "Abriendo WhatsApp para consultar.",
      "success"
    );
  }

  async function copyComboSummary() {
    if (state.combo.length === 0) {
      showToast("Primero sumá al menos un servicio a tu combo.");
      return;
    }

    let totalArs = 0;
    const lines = [`Mi combo en ${BRAND_NAME}:`];
    state.combo.forEach((entry) => {
      const s = getServiceById(entry.id);
      const safeIdx = Math.min(entry.planIndex, s.plans.length - 1);
      const plan = s.plans[safeIdx];
      totalArs += plan.priceArs;
      lines.push(`- ${s.name} (${plan.name}): ${formatMoney(plan.priceArs)}${plan.period || "/mes"}`);
    });
    lines.push("");
    lines.push(`Total del carrito: ${formatMoney(totalArs)}`);
    lines.push("Activación por WhatsApp.");

    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Resumen copiado al portapapeles.", "success");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("Resumen copiado al portapapeles.", "success");
    }
  }

  function renderAll() {
    renderAuth();
    renderSpotlight();
    renderCatalog();
    renderCombo();
    renderCompareTable();
  }

  /* Sync Initial UI Controls */
  function initControls() {
    const totalPlans = SERVICES.reduce((acc, s) => acc + s.plans.length, 0);
    statServices.textContent = String(SERVICES.length);
    statPlans.textContent = `${totalPlans}`;

    document.querySelectorAll("[data-logo-id]").forEach((el) => {
      el.innerHTML = getServiceLogo(el.dataset.logoId, el.textContent);
    });

    if (typeof INSTAGRAM_URL !== "undefined") {
      ["banner-ig-btn", "footer-ig-link", "ig-float-btn"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.href = INSTAGRAM_URL;
      });
    }

    searchInput.value = state.search;
    sortSelect.value = state.sort;
    compareOnlyCombo.checked = state.compareOnlyCombo;
    budgetSlider.value = String(state.budgetArs);

    document.querySelectorAll("[data-currency]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.currency === state.currency);
    });

    filterPills.querySelectorAll(".pill").forEach((pill) => {
      const active = pill.dataset.filter === state.filter;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-selected", String(active));
    });
  }

  /* Event Wiring */
  window.addEventListener("scroll", () => {
    header.classList.toggle("scrolled", window.scrollY > 12);
  });

  menuToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
  });

  searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    saveState();
    renderCatalog();
  });

  clearSearchBtn.addEventListener("click", () => {
    state.search = "";
    searchInput.value = "";
    saveState();
    renderCatalog();
    searchInput.focus();
  });

  sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    saveState();
    renderCatalog();
  });

  filterPills.addEventListener("click", (e) => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    state.filter = pill.dataset.filter;
    filterPills.querySelectorAll(".pill").forEach((p) => {
      const active = p === pill;
      p.classList.toggle("active", active);
      p.setAttribute("aria-selected", String(active));
    });
    saveState();
    renderCatalog();
  });

  resetFiltersBtn.addEventListener("click", () => {
    state.filter = "all";
    state.search = "";
    searchInput.value = "";
    filterPills.querySelectorAll(".pill").forEach((p) => {
      const active = p.dataset.filter === "all";
      p.classList.toggle("active", active);
      p.setAttribute("aria-selected", String(active));
    });
    saveState();
    renderCatalog();
  });

  document.querySelectorAll("[data-currency]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.currency = btn.dataset.currency;
      document.querySelectorAll("[data-currency]").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      saveState();
      renderAll();
    });
  });

  compareOnlyCombo.addEventListener("change", (e) => {
    state.compareOnlyCombo = e.target.checked;
    saveState();
    renderCompareTable();
  });

  budgetSlider.addEventListener("input", (e) => {
    state.budgetArs = Number(e.target.value);
    saveState();
    renderCombo();
  });

  clearComboBtn.addEventListener("click", () => {
    const hasWholesale = getWholesaleItems().length > 0;
    if (state.combo.length === 0 && !hasWholesale) return;
    state.combo = [];
    if (window.VoltraReseller) window.VoltraReseller.clear();
    saveState();
    renderAll();
    showToast("Vaciaste tu combo.");
  });

  if (copyComboBtn) copyComboBtn.addEventListener("click", copyComboSummary);
  if (drawerCopyBtn) drawerCopyBtn.addEventListener("click", copyComboSummary);
  if (waComboBtn) waComboBtn.addEventListener("click", openComboWhatsApp);
  if (drawerWaBtn) drawerWaBtn.addEventListener("click", openComboWhatsApp);
  if (accountWaBtn) accountWaBtn.addEventListener("click", openComboWhatsApp);

  document.getElementById("preset-buttons").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-preset]");
    if (!btn) return;
    applyPreset(btn.dataset.preset);
  });

  /* Auth Events */
  openAuthBtn.addEventListener("click", () => openAuthModal("login"));
  bannerAuthBtn.addEventListener("click", () => openAuthModal("register"));
  footerAuthLink.addEventListener("click", (e) => {
    e.preventDefault();
    openAuthModal(currentUser ? "login" : "login");
  });

  userMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = userDropdown.hidden;
    userDropdown.hidden = !isHidden;
    userMenuBtn.setAttribute("aria-expanded", String(isHidden));
  });

  document.addEventListener("click", (e) => {
    if (!userMenuWrap.contains(e.target)) {
      userDropdown.hidden = true;
      userMenuBtn.setAttribute("aria-expanded", "false");
    }
    if (navLinks && menuToggle && navLinks.classList.contains("open") && !navLinks.contains(e.target) && !menuToggle.contains(e.target)) {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
  });

  openAccountBtn.addEventListener("click", openAccountModal);
  if (openWalletBtn) openWalletBtn.addEventListener("click", openWalletModal);
  if (headerWalletBtn) headerWalletBtn.addEventListener("click", openWalletModal);
  if (menuWalletBtn) {
    menuWalletBtn.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      openWalletModal();
    });
  }
  if (accountTopupBtn) accountTopupBtn.addEventListener("click", openWalletModal);
  if (walletClose) walletClose.addEventListener("click", closeWalletModal);
  if (walletBackBtn) walletBackBtn.addEventListener("click", closeWalletModal);
  if (receiptClose) receiptClose.addEventListener("click", closeReceiptModal);
  if (rcptDoneBtn) rcptDoneBtn.addEventListener("click", closeReceiptModal);
  if (receiptModal) {
    receiptModal.addEventListener("click", (e) => {
      if (e.target === receiptModal) closeReceiptModal();
    });
  }
  if (rcptDownloadBtn) {
    rcptDownloadBtn.addEventListener("click", async () => {
      if (!lastReceiptData) return;
      rcptDownloadBtn.disabled = true;
      rcptDownloadBtn.textContent = "Generando imagen...";
      try {
        const blob = await buildReceiptPngBlob(lastReceiptData);
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Comprobante-VoltraDS-${lastReceiptData.orderCode}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast("Comprobante PNG descargado.", "success");
      } finally {
        rcptDownloadBtn.disabled = false;
        rcptDownloadBtn.textContent = "Descargar comprobante (PNG)";
      }
    });
  }
  if (rcptWaBtn) {
    rcptWaBtn.addEventListener("click", async () => {
      if (!lastReceiptText) return;
      // On mobile browsers that support sharing files, share the actual PNG ticket directly!
      if (lastReceiptData && navigator.canShare) {
        try {
          const blob = await buildReceiptPngBlob(lastReceiptData);
          if (blob) {
            const file = new File([blob], `Comprobante-VoltraDS-${lastReceiptData.orderCode}.png`, { type: "image/png" });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                files: [file],
                title: `Comprobante Voltra DS ${lastReceiptData.orderCode}`,
                text: lastReceiptText,
              });
              return;
            }
          }
        } catch {
          // User canceled share or unsupported; fallback to WhatsApp link
        }
      }
      window.open(buildWhatsAppUrl(lastReceiptText), "_blank", "noopener,noreferrer");
    });
  }
  if (rcptCopyBtn) {
    rcptCopyBtn.addEventListener("click", async () => {
      if (!lastReceiptText) return;
      try {
        await navigator.clipboard.writeText(lastReceiptText);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = lastReceiptText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast("Comprobante copiado.", "success");
    });
  }
  if (walletModal) {
    walletModal.addEventListener("click", (e) => {
      if (e.target === walletModal) closeWalletModal();
    });
  }
  document.querySelectorAll("[data-wallet-amount]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-wallet-amount]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const vmVal = Math.max(1, Math.round(Number(btn.dataset.walletAmount) / VOLTRA_COIN_ARS));
      if (walletAmountInput) walletAmountInput.value = String(vmVal);
      syncWalletTransferAmount();
    });
  });
  if (walletAmountInput) {
    walletAmountInput.addEventListener("input", () => {
      syncWalletTransferAmount();
      const arsVal = String(getWalletInputArs());
      document.querySelectorAll("[data-wallet-amount]").forEach((b) => {
        b.classList.toggle("active", b.dataset.walletAmount === arsVal);
      });
    });
  }
  if (walletCopyAmount) {
    walletCopyAmount.addEventListener("click", async () => {
      const val = String(getWalletInputArs());
      try {
        await navigator.clipboard.writeText(val);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = val;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast("Monto copiado.", "success");
    });
  }
  if (walletRequestBtn) {
    walletRequestBtn.addEventListener("click", async () => {
      if (walletError) walletError.hidden = true;
      if (walletSuccess) walletSuccess.hidden = true;
      if (!sb || !currentUser) {
        showFormError(walletError, "Iniciá sesión para comprar Voltra Monedas.");
        return;
      }
      const vmCount = Math.floor(Number(walletAmountInput ? walletAmountInput.value : 0));
      const amount = vmCount * VOLTRA_COIN_ARS;
      if (!Number.isFinite(vmCount) || vmCount < 5 || vmCount > 1000) {
        showFormError(walletError, "El mínimo de recarga es 5 VM ($5.000) y el máximo 1.000 VM ($1.000.000).");
        return;
      }
      walletRequestBtn.disabled = true;
      walletRequestBtn.textContent = "Registrando solicitud...";
      try {
        const { data, error } = await sb.rpc("request_wallet_topup", { p_amount_ars: amount });
        if (error) {
          showFormError(walletError, error.message || "No pudimos registrar la solicitud.");
          return;
        }
        await loadWalletData();
        showFormSuccess(
          walletSuccess,
          `Solicitud ${data.reference_code} por ${formatVmExact(data.amount_ars)} (${fmtArs(data.amount_ars)}) creada. Mandá el comprobante por WhatsApp para acreditarte las monedas.`
        );
        const msg = `${getGreetingPrefix()}Quiero cargar *${formatVmExact(data.amount_ars)}* (${fmtArs(data.amount_ars)}) en Voltra DS.\nSolicitud: *${data.reference_code}*\nCuenta: ${currentUser.email}\nYa realicé la transferencia, te paso el comprobante:`;
        window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
      } finally {
        walletRequestBtn.disabled = false;
        walletRequestBtn.textContent = "Solicitar recarga y avisar por WhatsApp";
      }
    });
  }
  dropdownGotoCombo.addEventListener("click", () => {
    userDropdown.hidden = true;
    userMenuBtn.setAttribute("aria-expanded", "false");
  });
  logoutBtn.addEventListener("click", handleLogout);
  accountLogoutBtn.addEventListener("click", handleLogout);

  authClose.addEventListener("click", closeAuthModal);
  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) closeAuthModal();
  });

  accountClose.addEventListener("click", closeAccountModal);
  accountModal.addEventListener("click", (e) => {
    if (e.target === accountModal) closeAccountModal();
  });

  authTabs.forEach((tab) => {
    tab.addEventListener("click", () => setAuthTab(tab.dataset.authTab));
  });

  document.querySelectorAll("[data-toggle-pass]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.togglePass);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Ocultar" : "Ver";
    });
  });

  forgotPassBtn.addEventListener("click", () => {
    setAuthTab("forgot");
    const loginEmailVal = document.getElementById("login-email").value.trim();
    if (loginEmailVal) document.getElementById("forgot-email").value = loginEmailVal;
  });

  backToLoginBtn.addEventListener("click", () => setAuthTab("login"));

  resendConfirmBtn.addEventListener("click", async () => {
    if (!sb || !lastPendingEmail) return;
    resendConfirmBtn.disabled = true;
    resendConfirmBtn.textContent = "Reenviando...";
    try {
      const { error } = await sb.auth.resend({
        type: "signup",
        email: lastPendingEmail,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (error) {
        showFormError(loginError, mapAuthError(error));
      } else {
        showFormSuccess(authSuccess, `Reenviamos el mail de confirmación a ${lastPendingEmail}. Revisá también spam.`);
      }
    } finally {
      resendConfirmBtn.disabled = false;
      resendConfirmBtn.textContent = "Reenviar mail de confirmación";
    }
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    authSuccess.hidden = true;
    resendConfirmBtn.hidden = true;

    if (!sb) {
      showFormError(loginError, "El servicio de autenticación no cargó. Recargá la página.");
      return;
    }

    const lock = getLockoutState();
    if (lock.until > Date.now()) {
      const secs = Math.ceil((lock.until - Date.now()) / 1000);
      showFormError(loginError, `Demasiados intentos fallidos. Esperá ${secs} segundos.`);
      return;
    }

    const email = document.getElementById("login-email").value.trim().toLowerCase().slice(0, 100);
    const pass = document.getElementById("login-password").value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormError(loginError, "Ingresá un correo electrónico válido.");
      return;
    }
    if (pass.length < 6 || pass.length > 128) {
      showFormError(loginError, "Ingresá tu contraseña (mínimo 6 caracteres).");
      return;
    }

    loginSubmitBtn.disabled = true;
    loginSubmitBtn.textContent = "Ingresando...";
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
      if (error) {
        const lowerMsg = String(error.message || "").toLowerCase();
        if (lowerMsg.includes("email not confirmed")) {
          lastPendingEmail = email;
          resendConfirmBtn.hidden = false;
        } else {
          recordFailedAttempt();
        }
        showFormError(loginError, mapAuthError(error));
        return;
      }

      clearLockout();
      await hydrateAuthenticatedUser(data.user, "LOGIN");
      loginForm.reset();
      closeAuthModal();
      showToast(`¡Hola, ${currentUser.name}!`, "success");
    } finally {
      loginSubmitBtn.disabled = false;
      loginSubmitBtn.textContent = "Iniciar sesión";
    }
  });

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    registerError.hidden = true;
    registerSuccess.hidden = true;

    if (!sb) {
      showFormError(registerError, "El servicio de autenticación no cargó. Recargá la página.");
      return;
    }

    const name = sanitizeWaText(document.getElementById("reg-name").value, 60);
    const email = document.getElementById("reg-email").value.trim().toLowerCase().slice(0, 100);
    const phone = sanitizeWaText(document.getElementById("reg-phone").value, 24);
    const pass = document.getElementById("reg-password").value;

    if (name.length < 2) {
      showFormError(registerError, "Ingresá tu nombre completo.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormError(registerError, "Ingresá un correo electrónico válido.");
      return;
    }
    if (pass.length < 6 || pass.length > 128) {
      showFormError(registerError, "La contraseña debe tener entre 6 y 128 caracteres.");
      return;
    }

    registerSubmitBtn.disabled = true;
    registerSubmitBtn.textContent = "Creando cuenta...";
    try {
      const { data, error } = await sb.auth.signUp({
        email,
        password: pass,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname,
          data: { full_name: name, phone },
        },
      });
      if (error) {
        showFormError(registerError, mapAuthError(error));
        return;
      }

      if (data.session && data.user) {
        await hydrateAuthenticatedUser(data.user, "SIGNUP");
        registerForm.reset();
        closeAuthModal();
        showToast(`¡Cuenta creada en ${BRAND_NAME}!`, "success");
      } else {
        lastPendingEmail = email;
        registerForm.reset();
        showFormSuccess(
          registerSuccess,
          `¡Listo! Te enviamos un mail de confirmación a ${email}. Abrí tu correo (y revisá spam) y tocá el enlace para activar tu cuenta.`
        );
        showToast("Revisá tu correo para confirmar la cuenta.", "success");
      }
    } finally {
      registerSubmitBtn.disabled = false;
      registerSubmitBtn.textContent = "Crear mi cuenta";
    }
  });

  forgotForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    forgotError.hidden = true;
    forgotSuccess.hidden = true;
    if (!sb) return;

    const email = document.getElementById("forgot-email").value.trim().toLowerCase().slice(0, 100);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormError(forgotError, "Ingresá un correo electrónico válido.");
      return;
    }

    forgotSubmitBtn.disabled = true;
    forgotSubmitBtn.textContent = "Enviando...";
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      });
      if (error) {
        showFormError(forgotError, mapAuthError(error));
      } else {
        showFormSuccess(forgotSuccess, "Si el correo existe, te enviamos un enlace para restablecer tu contraseña.");
      }
    } finally {
      forgotSubmitBtn.disabled = false;
      forgotSubmitBtn.textContent = "Enviar enlace de recuperación";
    }
  });

  resetForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    resetError.hidden = true;
    resetSuccess.hidden = true;
    if (!sb) return;

    const newPassword = document.getElementById("reset-password").value;
    if (newPassword.length < 6 || newPassword.length > 128) {
      showFormError(resetError, "La nueva contraseña debe tener entre 6 y 128 caracteres.");
      return;
    }

    resetSubmitBtn.disabled = true;
    resetSubmitBtn.textContent = "Guardando...";
    try {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) {
        showFormError(resetError, mapAuthError(error));
      } else {
        resetForm.reset();
        showFormSuccess(resetSuccess, "¡Contraseña actualizada! Ya podés seguir usando tu cuenta.");
        setTimeout(closeAuthModal, 1500);
      }
    } finally {
      resetSubmitBtn.disabled = false;
      resetSubmitBtn.textContent = "Guardar nueva contraseña";
    }
  });

  /* Delegated Actions */
  document.addEventListener("click", (e) => {
    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    const { action, id, plan } = actionEl.dataset;

    if (action === "details") {
      openModal(id);
    } else if (action === "toggle-combo") {
      toggleCombo(id);
    } else if (action === "remove-combo") {
      removeFromCombo(id);
    } else if (action === "remove-reseller") {
      if (window.VoltraReseller) window.VoltraReseller.remove(id);
      showToast("Quitaste el lote mayorista de Mi Combo.");
    } else if (action === "remove-coupon") {
      removeCoupon();
      showToast("Quitaste el cupón de descuento.");
    } else if (action === "select-plan") {
      setPlan(id, Number(plan));
    }
  });

  document.addEventListener("change", (e) => {
    const selectEl = e.target.closest('[data-action="change-plan"]');
    if (selectEl) {
      setPlan(selectEl.dataset.id, Number(selectEl.value));
      return;
    }
    const rSelect = e.target.closest('[data-action="change-reseller-plan"]');
    if (rSelect && window.VoltraReseller) {
      window.VoltraReseller.setPlan(rSelect.dataset.id, Number(rSelect.value));
    }
  });

  window.addEventListener("voltra:reseller-changed", () => {
    renderCombo();
  });

  couponInputs.forEach((inp) => {
    inp.addEventListener("input", () => {
      const v = inp.value.toUpperCase();
      couponInputs.forEach((other) => {
        if (other !== inp && other.value !== v) other.value = v;
      });
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCouponCode(inp.value);
      }
    });
  });

  couponApplyBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      const val = couponInputs[idx] ? couponInputs[idx].value : "";
      applyCouponCode(val);
    });
  });

  /* Modal & Drawer Controls */
  modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  openComboBtn.addEventListener("click", () => showCartView(true));
  if (comboBackBtn) comboBackBtn.addEventListener("click", () => exitCartView("#catalogo"));
  comboHeaderLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (userDropdown) {
        userDropdown.hidden = true;
        userMenuBtn.setAttribute("aria-expanded", "false");
      }
      showCartView(true);
    });
  });
  retailOnlyNavLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (document.body.classList.contains("admin-view")) {
        if (adminSection) adminSection.hidden = true;
        document.body.classList.remove("admin-view");
      }
      if (document.body.classList.contains("cart-view")) {
        exitCartView(link.getAttribute("href") || "#inicio");
      }
    });
  });
  window.addEventListener("popstate", () => {
    if (window.location.hash === "#combo") {
      showCartView(false);
    } else if (document.body.classList.contains("cart-view")) {
      if (comboSection) comboSection.hidden = true;
      document.body.classList.remove("cart-view");
      if (openComboBtn) openComboBtn.classList.remove("active");
      comboHeaderLinks.forEach((a) => a.classList.remove("active"));
    }
  });
  if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
  if (drawerGotoCombo) drawerGotoCombo.addEventListener("click", (e) => {
    e.preventDefault();
    showCartView(true);
  });
  if (comboDrawer) {
    comboDrawer.addEventListener("click", (e) => {
      if (e.target === comboDrawer) closeDrawer();
    });
  }

  const promoBar = document.getElementById("promo-bar");
  const promoBarClose = document.getElementById("promo-bar-close");
  const promoModal = document.getElementById("promo-modal");
  const promoClose = document.getElementById("promo-close");
  const promoDismissBtn = document.getElementById("promo-dismiss-btn");
  const PROMO_SEEN_KEY = "voltra_promo_fiestas10_seen_v1";

  function closePromoModal() {
    if (!promoModal) return;
    promoModal.hidden = true;
    document.body.style.overflow = "";
    try {
      sessionStorage.setItem(PROMO_SEEN_KEY, "1");
    } catch {
      // ignore
    }
  }

  function openPromoModalIfNeeded() {
    if (!promoModal) return;
    try {
      if (sessionStorage.getItem(PROMO_SEEN_KEY) === "1") return;
    } catch {
      // show anyway
    }
    setTimeout(() => {
      const anyOpen =
        (modal && !modal.hidden) ||
        (authModal && !authModal.hidden) ||
        (accountModal && !accountModal.hidden) ||
        (comboDrawer && !comboDrawer.hidden);
      if (anyOpen) return;
      promoModal.hidden = false;
      document.body.style.overflow = "hidden";
    }, 650);
  }

  if (promoBarClose && promoBar) {
    promoBarClose.addEventListener("click", () => {
      promoBar.hidden = true;
    });
  }
  if (promoClose) promoClose.addEventListener("click", closePromoModal);
  if (promoDismissBtn) promoDismissBtn.addEventListener("click", closePromoModal);
  if (promoModal) {
    promoModal.addEventListener("click", (e) => {
      if (e.target === promoModal) closePromoModal();
    });
  }

  document.addEventListener("click", async (e) => {
    const copyEl = e.target.closest("[data-promo-copy]");
    if (copyEl) {
      const code = copyEl.dataset.promoCopy;
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = code;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      couponInputs.forEach((inp) => { inp.value = code; });
      showToast(`Cupón ${code} copiado.`, "success");
      return;
    }

    const applyEl = e.target.closest("[data-promo-apply]");
    if (applyEl) {
      const code = applyEl.dataset.promoApply;
      closePromoModal();
      couponInputs.forEach((inp) => { inp.value = code; });
      await applyCouponCode(code);
      openDrawer();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!modal.hidden) closeModal();
      if (!comboDrawer.hidden) closeDrawer();
      if (!authModal.hidden) closeAuthModal();
      if (!accountModal.hidden) closeAccountModal();
      if (promoModal && !promoModal.hidden) closePromoModal();
      if (walletModal && !walletModal.hidden) closeWalletModal();
      if (receiptModal && !receiptModal.hidden) closeReceiptModal();
    }
  });

  /* Private Admin Panel (server-verified in Supabase) */
  function updateAdminButtons() {
    if (menuAdminBtn) menuAdminBtn.hidden = !isAdminUser;
    if (dropdownAdminBtn) dropdownAdminBtn.hidden = !isAdminUser;
  }

  async function checkAdminStatus() {
    isAdminUser = false;
    if (sb && currentUser) {
      try {
        const { data, error } = await sb.rpc("admin_is_admin");
        isAdminUser = !error && Boolean(data);
      } catch {
        isAdminUser = false;
      }
    }
    updateAdminButtons();
    if (window.location.hash === "#admin" && isAdminUser) {
      openAdminView(false);
    }
  }

  function setAdminTab(tabName) {
    adminTabs.forEach((t) => t.classList.toggle("active", t.dataset.adminTab === tabName));
    adminPanels.forEach((p) => { p.hidden = p.dataset.adminPanel !== tabName; });
  }

  async function openAdminView(scrollTop = true) {
    if (!isAdminUser || !sb) {
      showToast("Solo el administrador puede acceder al panel.");
      return;
    }
    if (userDropdown) {
      userDropdown.hidden = true;
      userMenuBtn.setAttribute("aria-expanded", "false");
    }
    if (navLinks) navLinks.classList.remove("open");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");

    const resellerSec = document.getElementById("revendedores");
    if (resellerSec) resellerSec.hidden = true;
    document.body.classList.remove("wholesale-view");
    if (comboSection) comboSection.hidden = true;
    document.body.classList.remove("cart-view");
    if (openComboBtn) openComboBtn.classList.remove("active");

    if (adminSection) adminSection.hidden = false;
    document.body.classList.add("admin-view");
    if (window.location.hash !== "#admin") {
      window.history.pushState({ view: "admin" }, "", "#admin");
    }
    if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
    await loadAdminDashboard();
  }

  function exitAdminView() {
    if (adminSection) adminSection.hidden = true;
    document.body.classList.remove("admin-view");
    if (window.location.hash === "#admin") {
      window.history.pushState({ view: "retail" }, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function loadAdminDashboard() {
    if (!sb || !isAdminUser) return;
    const { data, error } = await sb.rpc("admin_dashboard");
    if (error || !data) {
      showToast((error && error.message) || "No pudimos cargar el panel admin.");
      return;
    }
    const stats = data.stats || {};
    if (admStatUsers) admStatUsers.textContent = String(stats.total_users || 0);
    if (admStatTopups) admStatTopups.textContent = String(stats.pending_topups || 0);
    if (admStatOrders) admStatOrders.textContent = String(stats.pending_orders || 0);
    if (admStatWallet) admStatWallet.textContent = formatVmExact(stats.total_wallet_ars || 0);

    const topups = Array.isArray(data.pending_topups) ? data.pending_topups : [];
    if (admPendingTopupsList) {
      admPendingTopupsList.innerHTML = topups.length === 0
        ? `<div class="admin-empty">No hay solicitudes de recarga pendientes.</div>`
        : topups.map((t) => {
            const d = t.created_at ? new Date(t.created_at).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
            return `
              <div class="admin-row">
                <div class="admin-row-main">
                  <strong>${escapeHtml(t.reference_code)} · 🪙 ${escapeHtml(formatVmExact(t.amount_ars))} (${escapeHtml(fmtArs(t.amount_ars))})</strong>
                  <small>${escapeHtml(t.email)}${t.full_name ? ` (${escapeHtml(t.full_name)})` : ""} · ${escapeHtml(d)}</small>
                </div>
                <div class="admin-row-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-adm-approve="${escapeHtml(t.reference_code)}">✓ Aprobar</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-adm-reject="${escapeHtml(t.reference_code)}">✕ Rechazar</button>
                </div>
              </div>
            `;
          }).join("");
    }

    const orders = Array.isArray(data.recent_orders) ? data.recent_orders : [];
    if (admOrdersList) {
      admOrdersList.innerHTML = orders.length === 0
        ? `<div class="admin-empty">Todavía no hay pedidos registrados.</div>`
        : orders.map((o) => {
            const itemsTxt = Array.isArray(o.items)
              ? o.items.map((it) => `${escapeHtml(it.service_name)} (${escapeHtml(it.plan_name)})`).join(", ")
              : "";
            const d = o.created_at ? new Date(o.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" }) : "";
            const opts = ["pending", "confirmed", "active", "cancelled"].map((st) => {
              const lbl = { pending: "Pendiente", confirmed: "Confirmado", active: "Activo", cancelled: "Cancelado" }[st];
              return `<option value="${st}" ${o.status === st ? "selected" : ""}>${lbl}</option>`;
            }).join("");
            return `
              <div class="admin-row">
                <div class="admin-row-main">
                  <strong>${escapeHtml(o.order_code)} · ${escapeHtml(fmtArs(o.total_ars))}</strong>
                  <small>${escapeHtml(o.customer_email || "")}${o.customer_phone ? ` · ${escapeHtml(o.customer_phone)}` : ""} · ${escapeHtml(d)}</small>
                  <small>${itemsTxt}</small>
                </div>
                <div class="admin-row-actions">
                  <select class="admin-status-select" data-adm-order-status="${escapeHtml(o.order_code)}" aria-label="Estado del pedido ${escapeHtml(o.order_code)}">
                    ${opts}
                  </select>
                </div>
              </div>
            `;
          }).join("");
    }

    const users = Array.isArray(data.users) ? data.users : [];
    if (admUsersDatalist) {
      admUsersDatalist.innerHTML = users.map((u) => `<option value="${escapeHtml(u.email)}"></option>`).join("");
    }
    if (admUsersList) {
      admUsersList.innerHTML = users.length === 0
        ? `<div class="admin-empty">Sin usuarios.</div>`
        : users.map((u) => `
            <div class="admin-row">
              <div class="admin-row-main">
                <strong>${escapeHtml(u.email)}</strong>
                <small>${escapeHtml(u.full_name || "Sin nombre")} · <span style="color:#fde68a;font-weight:700;">🪙 ${escapeHtml(formatVmExact(u.balance_ars || 0))}</span> (${escapeHtml(fmtArs(u.balance_ars || 0))})</small>
              </div>
              <div class="admin-row-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-adm-prefill-email="${escapeHtml(u.email)}">+ Cargar saldo</button>
              </div>
            </div>
          `).join("");
    }

    const coupons = Array.isArray(data.coupons) ? data.coupons : [];
    if (admCouponsList) {
      admCouponsList.innerHTML = coupons.length === 0
        ? `<div class="admin-empty">No hay cupones cargados.</div>`
        : coupons.map((c) => {
            const valTxt = c.discount_type === "percent" ? `${c.discount_value}% OFF` : `${fmtArs(c.discount_value)} OFF`;
            return `
              <div class="admin-row">
                <div class="admin-row-main">
                  <strong>${escapeHtml(c.code)} · ${escapeHtml(valTxt)}</strong>
                  <small>${c.active ? "Activo ✓" : "Inactivo"} · Usos: ${Number(c.used_count || 0)} · Mín.: ${escapeHtml(fmtArs(c.min_total_ars || 0))}</small>
                </div>
                <div class="admin-row-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-adm-toggle-coupon="${escapeHtml(c.code)}" data-adm-cp-type="${escapeHtml(c.discount_type)}" data-adm-cp-val="${Number(c.discount_value)}" data-adm-cp-min="${Number(c.min_total_ars || 0)}" data-adm-cp-active="${c.active ? "0" : "1"}">
                    ${c.active ? "Desactivar" : "Activar"}
                  </button>
                </div>
              </div>
            `;
          }).join("");
    }
  }

  if (menuAdminBtn) menuAdminBtn.addEventListener("click", () => openAdminView(true));
  if (dropdownAdminBtn) dropdownAdminBtn.addEventListener("click", () => openAdminView(true));
  if (adminBackBtn) adminBackBtn.addEventListener("click", exitAdminView);
  if (adminRefreshBtn) adminRefreshBtn.addEventListener("click", loadAdminDashboard);
  adminTabs.forEach((tab) => tab.addEventListener("click", () => setAdminTab(tab.dataset.adminTab)));

  if (adminSection) {
    adminSection.addEventListener("click", async (e) => {
      const approveBtn = e.target.closest("[data-adm-approve]");
      if (approveBtn) {
        const ref = approveBtn.dataset.admApprove;
        approveBtn.disabled = true;
        const { data, error } = await sb.rpc("admin_approve_topup", { p_reference_code: ref });
        if (error) {
          showToast(error.message || "Error al aprobar recarga.");
        } else {
          showToast(`¡Aprobada ${ref}! Nuevo saldo: ${fmtArs(data.new_balance_ars)}.`, "success");
          await Promise.all([loadAdminDashboard(), loadWalletData()]);
        }
        return;
      }
      const rejectBtn = e.target.closest("[data-adm-reject]");
      if (rejectBtn) {
        const ref = rejectBtn.dataset.admReject;
        rejectBtn.disabled = true;
        const { error } = await sb.rpc("admin_reject_topup", { p_reference_code: ref });
        if (error) {
          showToast(error.message || "Error al rechazar recarga.");
        } else {
          showToast(`Solicitud ${ref} rechazada.`);
          await loadAdminDashboard();
        }
        return;
      }
      const prefillBtn = e.target.closest("[data-adm-prefill-email]");
      if (prefillBtn) {
        if (admCreditEmail) admCreditEmail.value = prefillBtn.dataset.admPrefillEmail;
        setAdminTab("recargas");
        if (admCreditAmount) admCreditAmount.focus();
        return;
      }
      const toggleCp = e.target.closest("[data-adm-toggle-coupon]");
      if (toggleCp) {
        const active = toggleCp.dataset.admCpActive === "1";
        const { error } = await sb.rpc("admin_upsert_coupon", {
          p_code: toggleCp.dataset.admToggleCoupon,
          p_discount_type: toggleCp.dataset.admCpType,
          p_discount_value: Number(toggleCp.dataset.admCpVal),
          p_min_total_ars: Number(toggleCp.dataset.admCpMin) || 0,
          p_active: active,
        });
        if (error) {
          showToast(error.message || "Error al actualizar cupón.");
        } else {
          showToast(`Cupón ${active ? "activado" : "desactivado"}.`, "success");
          await loadAdminDashboard();
        }
      }
    });

    adminSection.addEventListener("change", async (e) => {
      const sel = e.target.closest("[data-adm-order-status]");
      if (!sel) return;
      const { error } = await sb.rpc("admin_update_order_status", {
        p_order_code: sel.dataset.admOrderStatus,
        p_status: sel.value,
      });
      if (error) {
        showToast(error.message || "Error al cambiar estado.");
      } else {
        showToast(`Pedido ${sel.dataset.admOrderStatus} actualizado.`, "success");
        await loadAdminDashboard();
      }
    });
  }

  if (adminCreditForm) {
    adminCreditForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (admCreditMsg) admCreditMsg.hidden = true;
      if (admCreditErr) admCreditErr.hidden = true;
      const email = admCreditEmail ? admCreditEmail.value.trim().toLowerCase() : "";
      const amount = Math.floor(Number(admCreditAmount ? admCreditAmount.value : 0));
      const note = admCreditNote ? admCreditNote.value.trim() : "";
      const { data, error } = await sb.rpc("admin_credit_wallet", {
        p_email: email,
        p_amount_ars: amount,
        p_description: note || "Carga manual desde Panel Admin",
      });
      if (error) {
        showFormError(admCreditErr, error.message || "No se pudo acreditar el saldo.");
      } else {
        showFormSuccess(admCreditMsg, `Acreditados ${fmtArs(amount)} a ${data.email}. Nuevo saldo: ${fmtArs(data.new_balance_ars)}.`);
        adminCreditForm.reset();
        await Promise.all([loadAdminDashboard(), loadWalletData()]);
      }
    });
  }

  if (adminCouponForm) {
    adminCouponForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (admCpMsg) admCpMsg.hidden = true;
      if (admCpErr) admCpErr.hidden = true;
      const code = admCpCode ? admCpCode.value.trim().toUpperCase() : "";
      const { error } = await sb.rpc("admin_upsert_coupon", {
        p_code: code,
        p_discount_type: admCpType ? admCpType.value : "percent",
        p_discount_value: Math.floor(Number(admCpValue ? admCpValue.value : 0)),
        p_min_total_ars: Math.max(0, Math.floor(Number(admCpMin ? admCpMin.value : 0))),
        p_active: true,
      });
      if (error) {
        showFormError(admCpErr, error.message || "No se pudo guardar el cupón.");
      } else {
        showFormSuccess(admCpMsg, `Cupón ${code} guardado y activado.`);
        adminCouponForm.reset();
        await loadAdminDashboard();
      }
    });
  }

  /* Boot */
  initControls();
  renderAll();
  if (window.location.hash === "#combo") {
    showCartView(false);
  }
  openPromoModalIfNeeded();

  if (sb) {
    sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        openAuthModal("reset");
        return;
      }
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session && session.user) {
        setTimeout(() => {
          hydrateAuthenticatedUser(session.user, event);
        }, 0);
      } else if (event === "SIGNED_OUT") {
        currentUser = null;
        cachedOrders = [];
        state = loadState(null);
        renderAll();
      }
    });
  }
})();
