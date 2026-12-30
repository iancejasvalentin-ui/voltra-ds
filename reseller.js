/* =========================================================
   Voltra DS — Resellers / Wholesale Calculator (min. 5 per platform)
   ========================================================= */

(function () {
  "use strict";

  const MIN_QTY = typeof RESELLER_MIN_QTY === "number" ? RESELLER_MIN_QTY : 5;
  const SAFE_WA = /^\d{10,15}$/.test(WHATSAPP_NUMBER) ? WHATSAPP_NUMBER : "";
  const STORAGE_KEY = "voltra_ds_reseller_v1";

  const gridEl = document.getElementById("reseller-grid");
  const itemsEl = document.getElementById("reseller-items");
  const totalEl = document.getElementById("reseller-total");
  const savingsEl = document.getElementById("reseller-savings");
  const platformsCountEl = document.getElementById("reseller-platforms-count");
  const totalQtyEl = document.getElementById("reseller-total-qty");
  const waPreviewEl = document.getElementById("reseller-wa-preview");
  const waBtn = document.getElementById("reseller-wa-btn");
  const clearBtn = document.getElementById("reseller-clear-btn");

  /* Header button & slide-over drawer next to Mi Combo */
  const openDrawerBtn = document.getElementById("open-reseller-btn");
  const headerCountEl = document.getElementById("header-reseller-count");
  const drawer = document.getElementById("reseller-drawer");
  const drawerClose = document.getElementById("reseller-drawer-close");
  const drawerSubtitle = document.getElementById("reseller-drawer-subtitle");
  const drawerItemsEl = document.getElementById("reseller-drawer-items");
  const drawerTotalEl = document.getElementById("reseller-drawer-total");
  const drawerSavingsEl = document.getElementById("reseller-drawer-savings");
  const drawerWaBtn = document.getElementById("reseller-drawer-wa-btn");
  const drawerClearBtn = document.getElementById("reseller-drawer-clear-btn");
  const drawerGoto = document.getElementById("reseller-drawer-goto");
  const toastContainer = document.getElementById("toast-container");

  if (!gridEl || !Array.isArray(SERVICES)) return;

  const drafts = {};
  SERVICES.forEach((s) => {
    drafts[s.id] = { planIndex: 0, qty: MIN_QTY };
  });

  let cart = loadCart();
  let orderCode = generateCode();

  function generateCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    }
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += chars[bytes[i] % chars.length];
    return `VDS-M-${out}`;
  }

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

  function bumpHeaderBtn() {
    if (!openDrawerBtn) return;
    openDrawerBtn.classList.remove("bump");
    void openDrawerBtn.offsetWidth;
    openDrawerBtn.classList.add("bump");
  }

  function openDrawer() {
    if (!drawer) return;
    drawer.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.hidden = true;
    document.body.style.overflow = "";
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

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeCart(cart)));
    } catch {
      // Ignore storage errors
    }
  }

  function currentCurrency() {
    const activeBtn = document.querySelector(".seg-btn.active[data-currency]");
    return activeBtn ? activeBtn.dataset.currency : "ARS";
  }

  function fmtMoney(ars) {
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

  function buildMessage() {
    const clean = sanitizeCart(cart);
    if (clean.length === 0) {
      return `Hola ${BRAND_NAME}! Quiero info del programa para revendedores (compra mínima ${MIN_QTY} cuentas por plataforma).`;
    }

    let totalArs = 0;
    let retailTotalArs = 0;
    let totalUnits = 0;
    const lines = [
      `Hola ${BRAND_NAME}! Quiero hacer un *PEDIDO MAYORISTA (Revendedor)*:`,
      `Pedido: ${orderCode}`,
      "",
      `🛒 *Lotes (mín. ${MIN_QTY} cuentas por plataforma):*`,
    ];

    clean.forEach((entry, i) => {
      const s = SERVICES.find((sv) => sv.id === entry.id);
      const plan = s.plans[entry.planIndex];
      const unitW = wholesalePrice(plan);
      const subW = unitW * entry.qty;
      const subR = plan.priceArs * entry.qty;
      totalArs += subW;
      retailTotalArs += subR;
      totalUnits += entry.qty;
      lines.push(
        `${i + 1}. *${s.name}* — ${plan.name} × *${entry.qty} cuentas* (${fmtMoney(unitW)} c/u): ${fmtMoney(subW)}`
      );
    });

    const saved = Math.max(0, retailTotalArs - totalArs);
    lines.push("");
    lines.push(`Total cuentas: ${totalUnits}`);
    lines.push(`Ahorro vs minorista: ${fmtMoney(saved)}`);
    lines.push(`*Total mayorista:* ${fmtMoney(totalArs)}`);
    lines.push("Activación por WhatsApp. ¿Cómo coordinamos el pago?");
    return lines.join("\n");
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
                ${inCart ? "✓ En pedido" : `+ Sumar (${MIN_QTY}+)`}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderSummary() {
    const clean = sanitizeCart(cart);
    let totalW = 0;
    let totalR = 0;
    let totalUnits = 0;

    const rowsHtml =
      clean.length === 0
        ? `<div class="reseller-empty">Elegí una o más plataformas (mínimo ${MIN_QTY} cuentas por cada una) para armar tu pedido mayorista.</div>`
        : clean
            .map((entry) => {
              const s = SERVICES.find((sv) => sv.id === entry.id);
              const plan = s.plans[entry.planIndex];
              const unitW = wholesalePrice(plan);
              const subW = unitW * entry.qty;
              const subR = plan.priceArs * entry.qty;
              totalW += subW;
              totalR += subR;
              totalUnits += entry.qty;

              return `
                <div class="reseller-cart-row" style="--brand-color: ${s.color};">
                  <div class="reseller-cart-info">
                    <strong>${s.name}</strong>
                    <small>${plan.name} · ${entry.qty} u. × ${fmtMoney(unitW)}</small>
                  </div>
                  <span class="reseller-cart-sub">${fmtMoney(subW)}</span>
                  <button type="button" class="remove-btn" data-r-action="remove" data-r-id="${s.id}" aria-label="Quitar ${s.name}">&times;</button>
                </div>
              `;
            })
            .join("");

    itemsEl.innerHTML = rowsHtml;

    if (drawerItemsEl) {
      drawerItemsEl.innerHTML =
        clean.length === 0
          ? rowsHtml
          : clean
              .map((entry) => {
                const s = SERVICES.find((sv) => sv.id === entry.id);
                const plan = s.plans[entry.planIndex];
                const unitW = wholesalePrice(plan);
                const subW = unitW * entry.qty;
                return `
                  <div class="combo-row" style="--brand-color: ${s.color};">
                    <div class="service-badge logo-svg" aria-hidden="true">${getServiceLogo(s.id, s.short)}</div>
                    <div class="combo-row-info">
                      <h4>${s.name}</h4>
                      <select class="combo-plan-select" data-r-action="drawer-plan" data-r-id="${s.id}" aria-label="Plan de ${s.name}">
                        ${s.plans
                          .map(
                            (p, idx) =>
                              `<option value="${idx}" ${idx === entry.planIndex ? "selected" : ""}>${p.name} — ${fmtMoney(wholesalePrice(p))} c/u</option>`
                          )
                          .join("")}
                      </select>
                    </div>
                    <div class="combo-row-price">${fmtMoney(subW)}<small style="display:block;font-size:0.7rem;color:var(--text-muted);font-weight:500;">${entry.qty} cuentas</small></div>
                    <button type="button" class="remove-btn" data-r-action="remove" data-r-id="${s.id}" aria-label="Quitar ${s.name}">&times;</button>
                  </div>
                `;
              })
              .join("");
    }

    const saved = Math.max(0, totalR - totalW);
    totalEl.textContent = fmtMoney(totalW);
    savingsEl.textContent = `Ahorro vs minorista: ${fmtMoney(saved)}`;
    platformsCountEl.textContent = String(clean.length);
    totalQtyEl.textContent = String(totalUnits);
    waPreviewEl.textContent = buildMessage();

    if (headerCountEl) headerCountEl.textContent = String(totalUnits);
    if (drawerSubtitle) {
      drawerSubtitle.textContent =
        clean.length === 0
          ? `0 plataformas · mín. ${MIN_QTY} cuentas c/u`
          : `${clean.length} ${clean.length === 1 ? "plataforma" : "plataformas"} · ${totalUnits} cuentas totales`;
    }
    if (drawerTotalEl) drawerTotalEl.textContent = fmtMoney(totalW);
    if (drawerSavingsEl) drawerSavingsEl.textContent = fmtMoney(saved);
  }

  function render() {
    renderGrid();
    renderSummary();
  }

  function sendWholesaleWa() {
    if (!SAFE_WA) return;
    const msg = buildMessage();
    const url = `https://wa.me/${SAFE_WA}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function clearWholesale() {
    cart = [];
    orderCode = generateCode();
    saveCart();
    render();
    showToast("Vaciaste tu pedido mayorista.", "info");
  }

  gridEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-r-action]");
    if (!btn) return;
    const { rAction, rId } = btn.dataset;
    const s = SERVICES.find((sv) => sv.id === rId);
    const inCart = cart.find((c) => c.id === rId);

    if (rAction === "dec") {
      if (inCart) {
        inCart.qty = Math.max(MIN_QTY, inCart.qty - 1);
        saveCart();
      } else {
        drafts[rId].qty = Math.max(MIN_QTY, drafts[rId].qty - 1);
      }
      render();
    } else if (rAction === "inc") {
      if (inCart) {
        inCart.qty = Math.min(999, inCart.qty + 1);
        saveCart();
      } else {
        drafts[rId].qty = Math.min(999, drafts[rId].qty + 1);
      }
      render();
    } else if (rAction === "toggle") {
      if (inCart) {
        cart = cart.filter((c) => c.id !== rId);
        showToast(`Quitaste ${s ? s.name : ""} del pedido mayorista.`, "info");
      } else {
        const qty = Math.max(MIN_QTY, drafts[rId].qty);
        cart.push({ id: rId, planIndex: drafts[rId].planIndex, qty });
        showToast(`Sumaste ${qty}× ${s ? s.name : ""} al botón Mayorista arriba.`, "success");
        bumpHeaderBtn();
      }
      saveCart();
      render();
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
      saveCart();
    }
    render();
  });

  function handleRemoveClick(e) {
    const btn = e.target.closest('[data-r-action="remove"]');
    if (!btn) return;
    const s = SERVICES.find((sv) => sv.id === btn.dataset.rId);
    cart = cart.filter((c) => c.id !== btn.dataset.rId);
    saveCart();
    render();
    if (s) showToast(`Quitaste ${s.name} de mayorista.`, "info");
  }

  itemsEl.addEventListener("click", handleRemoveClick);
  if (drawerItemsEl) {
    drawerItemsEl.addEventListener("click", handleRemoveClick);
    drawerItemsEl.addEventListener("change", (e) => {
      const sel = e.target.closest('[data-r-action="drawer-plan"]');
      if (!sel) return;
      const inCart = cart.find((c) => c.id === sel.dataset.rId);
      if (inCart) {
        inCart.planIndex = Number(sel.value);
        drafts[sel.dataset.rId].planIndex = Number(sel.value);
        saveCart();
        render();
      }
    });
  }

  clearBtn.addEventListener("click", clearWholesale);
  waBtn.addEventListener("click", sendWholesaleWa);

  if (openDrawerBtn) openDrawerBtn.addEventListener("click", openDrawer);
  if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
  if (drawerGoto) drawerGoto.addEventListener("click", closeDrawer);
  if (drawerWaBtn) drawerWaBtn.addEventListener("click", sendWholesaleWa);
  if (drawerClearBtn) drawerClearBtn.addEventListener("click", clearWholesale);
  if (drawer) {
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) closeDrawer();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer && !drawer.hidden) closeDrawer();
  });

  document.querySelectorAll("[data-currency]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setTimeout(render, 0);
    });
  });

  render();
})();
