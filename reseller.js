/* =========================================================
   Voltra DS — Resellers / Wholesale Grid (unified into Mi Combo)
   ========================================================= */

(function () {
  "use strict";

  const MIN_QTY = typeof RESELLER_MIN_QTY === "number" ? RESELLER_MIN_QTY : 5;
  const STORAGE_KEY = "voltra_ds_reseller_v1";

  const gridEl = document.getElementById("reseller-grid");
  const resellerSection = document.getElementById("revendedores");
  const resellerBackBtn = document.getElementById("reseller-back-btn");
  const openComboBtnRef = document.getElementById("open-combo-btn");
  const resellerOpenComboBtn = document.getElementById("reseller-open-combo-btn");
  const toastContainer = document.getElementById("toast-container");
  const headerMayoristaLinks = document.querySelectorAll('a[href="#revendedores"]');
  const retailNavLinks = document.querySelectorAll('a[href="#inicio"], a[href="#catalogo"], a[href="#como-funciona"], a[href="#comparativa"], a[href="#faq"]');

  if (!gridEl || !Array.isArray(SERVICES)) return;

  function showWholesaleView(scrollTop = true) {
    // Exit Cart view if open
    const comboSec = document.getElementById("combo");
    if (comboSec) comboSec.hidden = true;
    document.body.classList.remove("cart-view");
    const adminSec = document.getElementById("admin");
    if (adminSec) adminSec.hidden = true;
    document.body.classList.remove("admin-view");
    if (openComboBtnRef) openComboBtnRef.classList.remove("active");
    document.querySelectorAll('a[href="#combo"]').forEach((a) => a.classList.remove("active"));

    if (resellerSection) resellerSection.hidden = false;
    document.body.classList.add("wholesale-view");
    headerMayoristaLinks.forEach((a) => a.classList.add("active"));
    const navLinksEl = document.getElementById("nav-links");
    if (navLinksEl) navLinksEl.classList.remove("open");
    if (window.location.hash !== "#revendedores") {
      window.history.pushState({ view: "wholesale" }, "", "#revendedores");
    }
    if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showRetailView(targetHash = "") {
    if (resellerSection) resellerSection.hidden = true;
    document.body.classList.remove("wholesale-view");
    headerMayoristaLinks.forEach((a) => a.classList.remove("active"));
    if (targetHash && targetHash !== "#revendedores") {
      window.history.replaceState({ view: "retail" }, "", targetHash);
      const targetEl = document.querySelector(targetHash);
      if (targetEl) {
        setTimeout(() => targetEl.scrollIntoView({ behavior: "smooth" }), 20);
        return;
      }
    } else if (window.location.hash === "#revendedores") {
      window.history.pushState({ view: "retail" }, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const drafts = {};
  SERVICES.forEach((s) => {
    drafts[s.id] = { planIndex: 0, qty: MIN_QTY };
  });

  let cart = loadCart();

  function showToast(message, variant = "success") {
    if (!toastContainer) return;
    const el = document.createElement("div");
    el.className = `toast ${variant}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  function bumpMiCombo() {
    if (!openComboBtnRef) return;
    openComboBtnRef.classList.remove("bump");
    void openComboBtnRef.offsetWidth;
    openComboBtnRef.classList.add("bump");
  }

  function sanitizeCart(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const clean = [];
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const service = SERVICES.find((s) => s.id === entry.id);
      if (!service || seen.has(service.id)) continue;
      const planIndex = Number.isInteger(entry.planIndex)
        ? Math.max(0, Math.min(entry.planIndex, service.plans.length - 1))
        : 0;
      const qty = Math.max(MIN_QTY, Math.min(999, Math.floor(Number(entry.qty) || MIN_QTY)));
      seen.add(service.id);
      clean.push({ id: service.id, planIndex, qty });
    }
    return clean;
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? sanitizeCart(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  }

  function saveAndNotify() {
    const clean = sanitizeCart(cart);
    cart = clean;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent("voltra:reseller-changed"));
  }

  function currentCurrency() {
    const activeBtn = document.querySelector(".seg-btn.active[data-currency]");
    return activeBtn ? activeBtn.dataset.currency : "ARS";
  }

  function fmtMoney(ars) {
    if (currentCurrency() === "VM") {
      return typeof formatVm === "function" ? formatVm(ars) : `${Math.round(ars / 500) / 2} VM`;
    }
    if (currentCurrency() === "USD") {
      const usd = ars / EXCHANGE_RATE_ARS_PER_USD;
      return `US$ ${usd.toLocaleString("es-AR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return `$${Math.round(ars).toLocaleString("es-AR")}`;
  }

  function wholesalePrice(plan) {
    return typeof plan.resellerPriceArs === "number" ? plan.resellerPriceArs : plan.priceArs;
  }

  function discountPct(plan) {
    const w = wholesalePrice(plan);
    if (plan.priceArs <= 0 || w >= plan.priceArs) return 0;
    return Math.round((1 - w / plan.priceArs) * 100);
  }

  function renderGrid() {
    const ordered = [...SERVICES].sort((a, b) => a.featured - b.featured);
    gridEl.innerHTML = ordered
      .map((s) => {
        const inCart = cart.find((c) => c.id === s.id);
        const activePlanIdx = inCart ? inCart.planIndex : drafts[s.id].planIndex;
        const activeQty = inCart ? inCart.qty : drafts[s.id].qty;
        const plan = s.plans[Math.min(activePlanIdx, s.plans.length - 1)];
        const unitW = wholesalePrice(plan);
        const disc = discountPct(plan);
        const lotTotal = unitW * activeQty;
        const period = plan.period || "/mes";

        const planSelect =
          s.plans.length > 1
            ? `<select class="reseller-select" data-r-action="plan" data-r-id="${s.id}" aria-label="Elegir plan mayorista de ${s.name}">
                ${s.plans
                  .map(
                    (p, idx) =>
                      `<option value="${idx}" ${idx === activePlanIdx ? "selected" : ""}>${p.name} — ${fmtMoney(wholesalePrice(p))} c/u</option>`
                  )
                  .join("")}
               </select>`
            : `<div class="reseller-single-plan">${plan.name} · ${plan.screens === 1 ? "1 pantalla" : `Hasta ${plan.screens} disp.`}</div>`;

        return `
          <article class="reseller-card ${inCart ? "selected" : ""} ${s.isMainService ? "featured-main" : ""}" style="--brand-color: ${s.color};">
            <div class="reseller-card-head">
              <div class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</div>
              <div class="reseller-title-wrap">
                <h3>${s.name}</h3>
                <span class="reseller-disc-chip">−${disc}% mayorista</span>
              </div>
            </div>

            ${planSelect}

            <div class="reseller-price-box">
              <div>
                <span class="retail-strike">Minorista: ${fmtMoney(plan.priceArs)}</span>
                <div class="wholesale-price">${fmtMoney(unitW)} <small>c/u ${period}</small></div>
                ${currentCurrency() !== "VM" && typeof formatVm === "function" ? `<span class="vm-price-pill">🪙 ${formatVm(unitW)} c/u</span>` : ""}
              </div>
              <div class="lot-subtotal">
                <small>Lote (${activeQty} u.)</small>
                <strong>${fmtMoney(lotTotal)}</strong>
              </div>
            </div>

            <div class="reseller-controls">
              <div class="qty-stepper" aria-label="Cantidad de cuentas de ${s.name}">
                <button type="button" class="qty-btn" data-r-action="dec" data-r-id="${s.id}" ${activeQty <= MIN_QTY ? "disabled" : ""} aria-label="Restar 1 cuenta">−</button>
                <span class="qty-val">${activeQty}</span>
                <button type="button" class="qty-btn" data-r-action="inc" data-r-id="${s.id}" aria-label="Sumar 1 cuenta">+</button>
              </div>
              <button type="button" class="btn ${inCart ? "btn-added" : "btn-primary"} btn-sm" data-r-action="toggle" data-r-id="${s.id}">
                ${inCart ? "✓ En Mi Combo" : "+ Sumar"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* Public API so app.js merges wholesale items inside the single Mi Combo cart */
  window.VoltraReseller = {
    getItems() {
      return sanitizeCart(cart).map((item) => ({ ...item }));
    },
    remove(id) {
      cart = cart.filter((c) => c.id !== id);
      saveAndNotify();
      renderGrid();
    },
    setPlan(id, planIndex) {
      const entry = cart.find((c) => c.id === id);
      if (!entry) return;
      const service = SERVICES.find((s) => s.id === id);
      if (!service) return;
      entry.planIndex = Math.max(0, Math.min(Number(planIndex) || 0, service.plans.length - 1));
      drafts[id].planIndex = entry.planIndex;
      saveAndNotify();
      renderGrid();
    },
    clear() {
      cart = [];
      saveAndNotify();
      renderGrid();
    },
    refresh() {
      renderGrid();
    },
  };

  gridEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-r-action]");
    if (!btn) return;
    const { rAction, rId } = btn.dataset;
    const s = SERVICES.find((sv) => sv.id === rId);
    const inCart = cart.find((c) => c.id === rId);

    if (rAction === "dec") {
      if (inCart) {
        inCart.qty = Math.max(MIN_QTY, inCart.qty - 1);
        saveAndNotify();
      } else {
        drafts[rId].qty = Math.max(MIN_QTY, drafts[rId].qty - 1);
      }
      renderGrid();
    } else if (rAction === "inc") {
      if (inCart) {
        inCart.qty = Math.min(999, inCart.qty + 1);
        saveAndNotify();
      } else {
        drafts[rId].qty = Math.min(999, drafts[rId].qty + 1);
      }
      renderGrid();
    } else if (rAction === "toggle") {
      if (inCart) {
        cart = cart.filter((c) => c.id !== rId);
        showToast(`Quitaste ${s ? s.name : ""} (Mayorista) de Mi Combo.`, "info");
      } else {
        const qty = Math.max(MIN_QTY, drafts[rId].qty);
        cart.push({ id: rId, planIndex: drafts[rId].planIndex, qty });
        showToast(`Sumaste ${qty}× ${s ? s.name : ""} (Mayorista) a Mi Combo.`, "success");
        bumpMiCombo();
      }
      saveAndNotify();
      renderGrid();
    }
  });

  gridEl.addEventListener("change", (e) => {
    const sel = e.target.closest('[data-r-action="plan"]');
    if (!sel) return;
    const id = sel.dataset.rId;
    const idx = Number(sel.value);
    drafts[id].planIndex = idx;
    const inCart = cart.find((c) => c.id === id);
    if (inCart) {
      inCart.planIndex = idx;
      saveAndNotify();
    }
    renderGrid();
  });

  if (resellerOpenComboBtn && openComboBtnRef) {
    resellerOpenComboBtn.addEventListener("click", () => openComboBtnRef.click());
  }

  if (resellerBackBtn) {
    resellerBackBtn.addEventListener("click", () => showRetailView("#inicio"));
  }

  headerMayoristaLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showWholesaleView(true);
    });
  });

  retailNavLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (document.body.classList.contains("wholesale-view")) {
        const hash = link.getAttribute("href") || "#inicio";
        showRetailView(hash);
      }
    });
  });

  window.addEventListener("popstate", () => {
    if (window.location.hash === "#revendedores") {
      showWholesaleView(false);
    } else {
      if (resellerSection) resellerSection.hidden = true;
      document.body.classList.remove("wholesale-view");
      headerMayoristaLinks.forEach((a) => a.classList.remove("active"));
    }
  });

  // Only show Mayorista automatically if user opened URL with #revendedores
  if (window.location.hash === "#revendedores") {
    showWholesaleView(false);
  }

  document.querySelectorAll("[data-currency]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setTimeout(renderGrid, 0);
    });
  });

  renderGrid();
  // Trigger initial sync in case saved wholesale items already exist in localStorage
  window.dispatchEvent(new CustomEvent("voltra:reseller-changed"));
})();
