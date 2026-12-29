/* =========================================================
   Voltra DS — Interactive Logic (Catalog, Combo, Auth & WhatsApp)
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "voltra_ds_state_v1";
  const USERS_KEY = "voltra_ds_users_v1";
  const SESSION_KEY = "voltra_ds_session_v1";

  const defaultState = {
    filter: "all",
    search: "",
    sort: "featured",
    currency: "ARS",
    compareOnlyCombo: false,
    budgetArs: 25000,
    combo: [
      { id: "flow", planIndex: 1 },
      { id: "netflix", planIndex: 0 },
      { id: "prime", planIndex: 0 },
    ],
  };

  let state = loadState();
  let currentUser = loadSession();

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
  const comboDrawer = document.getElementById("combo-drawer");
  const drawerClose = document.getElementById("drawer-close");
  const drawerItems = document.getElementById("drawer-items");
  const drawerSubtitle = document.getElementById("drawer-subtitle");
  const drawerTotal = document.getElementById("drawer-total");
  const drawerWaBtn = document.getElementById("drawer-wa-btn");
  const drawerCopyBtn = document.getElementById("drawer-copy-btn");
  const drawerGotoCombo = document.getElementById("drawer-goto-combo");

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
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const loginError = document.getElementById("login-error");
  const registerError = document.getElementById("register-error");
  const demoLoginBtn = document.getElementById("demo-login-btn");

  const accountModal = document.getElementById("account-modal");
  const accountClose = document.getElementById("account-close");
  const accountAvatarLg = document.getElementById("account-avatar-lg");
  const accountModalTitle = document.getElementById("account-modal-title");
  const accountEmailText = document.getElementById("account-email-text");
  const accountSummaryBox = document.getElementById("account-summary-box");
  const accountWaBtn = document.getElementById("account-wa-btn");
  const accountLogoutBtn = document.getElementById("account-logout-btn");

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

  /* Persistence Helpers */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        ...parsed,
        combo: Array.isArray(parsed.combo)
          ? parsed.combo.filter((item) => SERVICES.some((s) => s.id === item.id))
          : defaultState.combo,
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (currentUser) {
        const users = loadUsers();
        const idx = users.findIndex((u) => u.email === currentUser.email);
        if (idx >= 0) {
          users[idx].savedCombo = state.combo;
          saveUsers(users);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  function loadUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      return raw ? JSON.parse(raw) : [];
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
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(user, remember = true) {
    currentUser = user;
    try {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      if (user) {
        const target = remember ? localStorage : sessionStorage;
        target.setItem(SESSION_KEY, JSON.stringify(user));
      }
    } catch {
      // Ignore storage errors
    }
  }

  /* WhatsApp Link Builders */
  function buildWhatsAppUrl(message) {
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  }

  function getGreetingPrefix() {
    return currentUser ? `Hola ${BRAND_NAME}, soy ${currentUser.name}. ` : `Hola ${BRAND_NAME}! `;
  }

  function getComboMessage() {
    if (state.combo.length === 0) {
      return `${getGreetingPrefix()}Quería consultar por los planes y combos disponibles (Flow TV Full, Netflix, Disney+, Prime Video, etc.).`;
    }

    let totalArs = 0;
    const lines = [`${getGreetingPrefix()}Quiero confirmar mi pedido en ${BRAND_NAME}:`];
    lines.push("");
    lines.push("🛒 *Mi carrito:*");
    state.combo.forEach((entry, i) => {
      const s = getServiceById(entry.id);
      const safeIdx = Math.min(entry.planIndex, s.plans.length - 1);
      const plan = s.plans[safeIdx];
      totalArs += plan.priceArs;
      const period = plan.period || "/mes";
      const screens = plan.screens === 1 ? "1 pantalla" : `${plan.screens} disp.`;
      lines.push(`${i + 1}. *${s.name}* — ${plan.name} (${screens}): ${formatMoney(plan.priceArs)}${period}`);
    });
    lines.push("");
    lines.push(`*Total del carrito:* ${formatMoney(totalArs)}`);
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
    if (state.currency === "USD") {
      const usd = adjustedArs / EXCHANGE_RATE_ARS_PER_USD;
      return `US$ ${usd.toLocaleString("es-AR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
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

  /* Render Combo Calculator + Drawer */
  function renderCombo() {
    headerComboCount.textContent = String(state.combo.length);
    drawerSubtitle.textContent = `${state.combo.length} ${
      state.combo.length === 1 ? "plataforma seleccionada" : "plataformas seleccionadas"
    }`;

    if (state.combo.length === 0) {
      const emptyMarkup = `
        <div class="combo-empty">
          <strong>Todavía no sumaste servicios</strong>
          <span>Hacé clic en "+ Sumar al combo" en cualquier plataforma o elegí un pack rápido arriba.</span>
        </div>
      `;
      comboItemsEl.innerHTML = emptyMarkup;
      drawerItems.innerHTML = emptyMarkup;
    } else {
      const rowsMarkup = state.combo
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

    const formattedMonthly = formatMoney(totalBaseArs);
    const formattedAnnual = formatMoney(totalBaseArs * 12);

    summaryMonthly.textContent = formattedMonthly;
    summaryAnnual.textContent = `Equivale a ${formattedAnnual} por año`;
    drawerTotal.textContent = formattedMonthly;

    metricCount.textContent = String(state.combo.length);
    metricScreens.textContent = String(totalScreens);
    metricQuality.textContent = bestQualityLabel;

    // Budget Meter
    const adjustedTotalArs = computePriceArs(totalBaseArs);
    budgetSlider.value = String(state.budgetArs);
    budgetValue.textContent =
      state.currency === "USD"
        ? `US$ ${(state.budgetArs / EXCHANGE_RATE_ARS_PER_USD).toFixed(0)}`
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
        state.currency === "USD"
          ? `US$ ${(diffArs / EXCHANGE_RATE_ARS_PER_USD).toFixed(2)}`
          : `$${diffArs.toLocaleString("es-AR")}`;
      budgetStatus.textContent = `Te pasás por ${diffFormatted} de tu presupuesto mensual.`;
    } else {
      if (pct >= 85) budgetFill.classList.add("warn");
      const leftArs = state.budgetArs - adjustedTotalArs;
      const leftFormatted =
        state.currency === "USD"
          ? `US$ ${(leftArs / EXCHANGE_RATE_ARS_PER_USD).toFixed(2)}`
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
            </div>
            <small>${p.screens === 1 ? "1 pantalla" : `Hasta ${p.screens} dispositivos`} · Pack Fútbol</small>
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
            <td><strong>${formatMoney(basePlan.priceArs)}</strong>${basePlan.period && basePlan.period !== "/mes" ? ` <small style="color:var(--text-muted)">${basePlan.period}</small>` : ""}</td>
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
            <div class="plan-price">${formatMoney(p.priceArs)}<small style="font-size:0.75rem;color:var(--text-muted);font-weight:500;"> ${p.period || "/mes"}</small></div>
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
          <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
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
    authTabs.forEach((tab) => {
      const active = tab.dataset.authTab === tabName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    loginForm.hidden = tabName !== "login";
    registerForm.hidden = tabName !== "register";
    loginError.hidden = true;
    registerError.hidden = true;
  }

  function openAuthModal(initialTab = "login") {
    if (currentUser) {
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

  function openAccountModal() {
    if (!currentUser) {
      openAuthModal("login");
      return;
    }
    const firstInitial = (currentUser.name.trim().charAt(0) || "V").toUpperCase();
    accountAvatarLg.textContent = firstInitial;
    accountModalTitle.textContent = currentUser.name;
    accountEmailText.textContent = currentUser.phone
      ? `${currentUser.email} · ${currentUser.phone}`
      : currentUser.email;

    let totalArs = 0;
    const names = state.combo.map((entry) => {
      const s = getServiceById(entry.id);
      const safeIdx = Math.min(entry.planIndex, s.plans.length - 1);
      totalArs += s.plans[safeIdx].priceArs;
      return `${s.name} (${s.plans[safeIdx].name})`;
    });

    accountSummaryBox.innerHTML =
      names.length > 0
        ? `<div><strong>Combo guardado (${names.length}):</strong></div><div style="margin-top:0.35rem;">${names.join(", ")}</div><div style="margin-top:0.55rem;">Total estimado: <strong>${formatMoney(totalArs)}/mes</strong></div>`
        : `Todavía no guardaste servicios en tu combo.`;

    userDropdown.hidden = true;
    userMenuBtn.setAttribute("aria-expanded", "false");
    accountModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeAccountModal() {
    accountModal.hidden = true;
    document.body.style.overflow = "";
  }

  function showFormError(el, msg) {
    el.textContent = msg;
    el.hidden = false;
  }

  function handleLogout() {
    saveSession(null);
    renderAuth();
    closeAccountModal();
    showToast("Cerraste sesión correctamente.");
  }

  /* Drawer */
  function openDrawer() {
    comboDrawer.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeDrawer() {
    comboDrawer.hidden = true;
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

  function openComboWhatsApp() {
    const msg = getComboMessage();
    const url = buildWhatsAppUrl(msg);
    window.open(url, "_blank", "noopener,noreferrer");
    showToast(
      state.combo.length > 0
        ? "Abriendo WhatsApp con tu carrito listo para enviar."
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
    if (state.combo.length === 0) return;
    state.combo = [];
    saveState();
    renderAll();
    showToast("Vaciaste tu combo.");
  });

  copyComboBtn.addEventListener("click", copyComboSummary);
  drawerCopyBtn.addEventListener("click", copyComboSummary);
  waComboBtn.addEventListener("click", openComboWhatsApp);
  drawerWaBtn.addEventListener("click", openComboWhatsApp);
  accountWaBtn.addEventListener("click", openComboWhatsApp);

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
  });

  openAccountBtn.addEventListener("click", openAccountModal);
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

  demoLoginBtn.addEventListener("click", () => {
    const demoUser = {
      name: "Cliente Demo",
      email: "demo@voltrads.com",
      phone: "+54 9 11 0000-0000",
    };
    saveSession(demoUser, true);
    renderAuth();
    closeAuthModal();
    showToast("Ingresaste como Cliente Demo.", "success");
  });

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loginError.hidden = true;
    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const pass = document.getElementById("login-password").value;
    const remember = document.getElementById("login-remember").checked;

    if (!email || !email.includes("@")) {
      showFormError(loginError, "Ingresá un correo electrónico válido.");
      return;
    }
    if (pass.length < 4) {
      showFormError(loginError, "Ingresá tu contraseña (mínimo 4 caracteres).");
      return;
    }

    const users = loadUsers();
    const found = users.find((u) => u.email === email);
    if (found && found.password !== pass) {
      showFormError(loginError, "Contraseña incorrecta para ese correo.");
      return;
    }

    const sessionUser = found
      ? { name: found.name, email: found.email, phone: found.phone || "" }
      : {
          name: email.split("@")[0].replace(/[._-]+/g, " "),
          email,
          phone: "",
        };

    if (found && Array.isArray(found.savedCombo) && found.savedCombo.length > 0) {
      state.combo = found.savedCombo.filter((item) => SERVICES.some((s) => s.id === item.id));
      saveState();
    }

    saveSession(sessionUser, remember);
    loginForm.reset();
    renderAll();
    closeAuthModal();
    showToast(`¡Hola, ${sessionUser.name}!`, "success");
  });

  registerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    registerError.hidden = true;
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const phone = document.getElementById("reg-phone").value.trim();
    const pass = document.getElementById("reg-password").value;

    if (name.length < 2) {
      showFormError(registerError, "Ingresá tu nombre completo.");
      return;
    }
    if (!email || !email.includes("@")) {
      showFormError(registerError, "Ingresá un correo electrónico válido.");
      return;
    }
    if (pass.length < 6) {
      showFormError(registerError, "La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    const users = loadUsers();
    if (users.some((u) => u.email === email)) {
      showFormError(registerError, "Ese correo ya está registrado. Probá iniciar sesión.");
      return;
    }

    const newUser = { name, email, phone, password: pass, savedCombo: state.combo };
    users.push(newUser);
    saveUsers(users);
    saveSession({ name, email, phone }, true);
    registerForm.reset();
    renderAll();
    closeAuthModal();
    showToast(`¡Cuenta creada en ${BRAND_NAME}!`, "success");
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
    } else if (action === "select-plan") {
      setPlan(id, Number(plan));
    }
  });

  document.addEventListener("change", (e) => {
    const selectEl = e.target.closest('[data-action="change-plan"]');
    if (!selectEl) return;
    setPlan(selectEl.dataset.id, Number(selectEl.value));
  });

  /* Modal & Drawer Controls */
  modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  openComboBtn.addEventListener("click", openDrawer);
  drawerClose.addEventListener("click", closeDrawer);
  drawerGotoCombo.addEventListener("click", closeDrawer);
  comboDrawer.addEventListener("click", (e) => {
    if (e.target === comboDrawer) closeDrawer();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!modal.hidden) closeModal();
      if (!comboDrawer.hidden) closeDrawer();
      if (!authModal.hidden) closeAuthModal();
      if (!accountModal.hidden) closeAccountModal();
    }
  });

  /* Boot */
  initControls();
  renderAll();
})();
