/* =========================================================
   Voltra DS — Naranja X Transfer Payment Modal (0% commission)
   ========================================================= */

(function () {
  "use strict";

  const SAFE_WA = /^\d{10,15}$/.test(WHATSAPP_NUMBER) ? WHATSAPP_NUMBER : "";
  const cfg = typeof PAYMENT_CONFIG === "object" && PAYMENT_CONFIG ? PAYMENT_CONFIG : { provider: "Naranja X", alias: "", cvu: "", holder: "", cardNote: "" };

  const modal = document.getElementById("payment-modal");
  const closeBtn = document.getElementById("payment-close");
  const backBtn = document.getElementById("pay-back-btn");
  const summaryEl = document.getElementById("pay-summary-items");
  const totalEl = document.getElementById("pay-total-amount");
  const copyAmountBtn = document.getElementById("pay-copy-amount");
  const nxCardEl = document.getElementById("nx-data-card");
  const cardNoteEl = document.getElementById("pay-card-note");
  const sentWaBtn = document.getElementById("pay-sent-wa-btn");
  const comboDrawer = document.getElementById("combo-drawer");
  const toastContainer = document.getElementById("toast-container");

  if (!modal) return;

  let lastTotalArs = 0;

  function showToast(msg, variant = "success") {
    if (!toastContainer) return;
    const el = document.createElement("div");
    el.className = `toast ${variant}`;
    el.textContent = msg;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast(`${label} copiado.`, "success");
  }

  function getActiveCartLines() {
    const lines = [];
    let totalArs = 0;

    // Read current retail cart from any active voltra_ds_cart_v2_* key (matches guest or signed-in user)
    try {
      const activeRows = document.querySelectorAll("#combo-items .combo-row:not(.combo-row-wholesale)");
      activeRows.forEach((row) => {
        const btn = row.querySelector("[data-action='remove-combo']");
        const sel = row.querySelector("[data-action='change-plan']");
        if (!btn) return;
        const s = SERVICES.find((sv) => sv.id === btn.dataset.id);
        if (!s) return;
        const idx = sel ? Math.max(0, Math.min(Number(sel.value) || 0, s.plans.length - 1)) : 0;
        const plan = s.plans[idx];
        totalArs += plan.priceArs;
        lines.push({
          label: `${s.name} (${plan.name})`,
          price: plan.priceArs,
          detail: plan.period || "/mes",
        });
      });
    } catch {
      // ignore
    }

    // Wholesale items from unified cart
    const wholesale =
      window.VoltraReseller && typeof window.VoltraReseller.getItems === "function"
        ? window.VoltraReseller.getItems()
        : [];
    wholesale.forEach((entry) => {
      const s = SERVICES.find((sv) => sv.id === entry.id);
      if (!s) return;
      const plan = s.plans[Math.min(entry.planIndex, s.plans.length - 1)];
      const unitW = typeof plan.resellerPriceArs === "number" ? plan.resellerPriceArs : plan.priceArs;
      const subW = unitW * entry.qty;
      totalArs += subW;
      lines.push({
        label: `${s.name} Mayorista (${plan.name} × ${entry.qty} u.)`,
        price: subW,
        detail: `$${unitW.toLocaleString("es-AR")} c/u`,
      });
    });

    let couponInfo = null;
    let discountArs = 0;
    if (window.VoltraCoupon && typeof window.VoltraCoupon.getApplied === "function") {
      const c = window.VoltraCoupon.getApplied();
      const d = window.VoltraCoupon.getDiscountArs(totalArs);
      if (c && d > 0) {
        couponInfo = c;
        discountArs = d;
      }
    }
    const finalTotalArs = Math.max(0, totalArs - discountArs);

    return { lines, totalArs, discountArs, finalTotalArs, couponInfo };
  }

  function renderPaymentModal() {
    const { lines, discountArs, finalTotalArs, couponInfo } = getActiveCartLines();
    lastTotalArs = finalTotalArs;

    if (lines.length === 0) {
      summaryEl.innerHTML = `<div style="text-align:center;color:var(--text-muted);">Tu carrito está vacío. Sumá al menos un servicio para ver el total a transferir.</div>`;
    } else {
      const rows = lines
        .map(
          (l) => `
            <div class="pay-summary-row">
              <span>${esc(l.label)}</span>
              <strong>$${l.price.toLocaleString("es-AR")}</strong>
            </div>
          `
        );
      if (couponInfo && discountArs > 0) {
        rows.push(`
          <div class="pay-summary-row" style="color:#6ee7b7;">
            <span>Cupón ${esc(couponInfo.code)} (${esc(couponInfo.label)})</span>
            <strong>−$${discountArs.toLocaleString("es-AR")}</strong>
          </div>
        `);
      }
      summaryEl.innerHTML = rows.join("");
    }

    totalEl.textContent = `$${finalTotalArs.toLocaleString("es-AR")}`;

    if (cfg.alias || cfg.cvu) {
      const parts = [];
      parts.push(`
        <div class="nx-field">
          <div class="nx-field-info">
            <small>Entidad</small>
            <strong>${esc(cfg.provider || "Naranja X")}</strong>
          </div>
        </div>
      `);
      if (cfg.holder) {
        parts.push(`
          <div class="nx-field">
            <div class="nx-field-info">
              <small>Titular</small>
              <strong>${esc(cfg.holder)}</strong>
            </div>
          </div>
        `);
      }
      if (cfg.alias) {
        parts.push(`
          <div class="nx-field">
            <div class="nx-field-info">
              <small>Alias</small>
              <strong>${esc(cfg.alias)}</strong>
            </div>
            <button type="button" class="copy-mini-btn" data-copy-val="${esc(cfg.alias)}" data-copy-label="Alias">Copiar</button>
          </div>
        `);
      }
      if (cfg.cvu) {
        parts.push(`
          <div class="nx-field">
            <div class="nx-field-info">
              <small>CBU / CVU</small>
              <strong>${esc(cfg.cvu)}</strong>
            </div>
            <button type="button" class="copy-mini-btn" data-copy-val="${esc(cfg.cvu)}" data-copy-label="CBU / CVU">Copiar</button>
          </div>
        `);
      }
      nxCardEl.innerHTML = parts.join("");
    } else {
      nxCardEl.innerHTML = `
        <div class="nx-pending-note">
          <strong style="color:#fdba74;">Pagá desde cualquier banco o billetera (0% comisión)</strong><br />
          Tocá el botón verde abajo para pedir el <strong>Alias / CVU</strong> al instante y confirmar tu pedido por WhatsApp.
        </div>
      `;
    }

    cardNoteEl.textContent = cfg.cardNote || "";
    cardNoteEl.hidden = !cfg.cardNote;

    if (window.VoltraWallet && typeof window.VoltraWallet.syncAndRefresh === "function") {
      window.VoltraWallet.syncAndRefresh();
    } else if (window.VoltraWallet && typeof window.VoltraWallet.refreshPaymentBox === "function") {
      window.VoltraWallet.refreshPaymentBox();
    }
  }

  function openPayment() {
    if (comboDrawer && !comboDrawer.hidden) {
      comboDrawer.hidden = true;
    }
    renderPaymentModal();
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closePayment() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-open-payment]");
    if (trigger) {
      openPayment();
      return;
    }
    const copyBtn = e.target.closest("[data-copy-val]");
    if (copyBtn) {
      copyText(copyBtn.dataset.copyVal, copyBtn.dataset.copyLabel || "Dato");
    }
  });

  if (copyAmountBtn) {
    copyAmountBtn.addEventListener("click", () => {
      copyText(String(lastTotalArs), "Monto");
    });
  }

  if (sentWaBtn) {
    sentWaBtn.addEventListener("click", () => {
      if (!SAFE_WA) return;
      const { lines, discountArs, finalTotalArs, couponInfo } = getActiveCartLines();
      const msgLines = [`Hola ${BRAND_NAME}! Quiero pagar mi pedido por *transferencia*:`];
      if (lines.length > 0) {
        msgLines.push("");
        msgLines.push("🛒 *Mi pedido:*");
        lines.forEach((l, i) => {
          msgLines.push(`${i + 1}. *${l.label}*: $${l.price.toLocaleString("es-AR")}`);
        });
        if (couponInfo && discountArs > 0) {
          msgLines.push(`Cupón *${couponInfo.code}* (${couponInfo.label}): −$${discountArs.toLocaleString("es-AR")}`);
        }
        msgLines.push("");
        msgLines.push(`*Total a transferir:* $${finalTotalArs.toLocaleString("es-AR")}`);
      }
      msgLines.push(
        cfg.alias || cfg.cvu
          ? "Ya realicé la transferencia, te adjunto el comprobante para activar:"
          : "Pasame el Alias/CVU así te transfiero y te envío el comprobante."
      );
      const url = `https://wa.me/${SAFE_WA}?text=${encodeURIComponent(msgLines.join("\n"))}`;
      window.open(url, "_blank", "noopener,noreferrer");
      showToast("Abriendo WhatsApp para enviar tu comprobante.", "success");
    });
  }

  if (closeBtn) closeBtn.addEventListener("click", closePayment);
  if (backBtn) backBtn.addEventListener("click", closePayment);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePayment();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closePayment();
  });
})();
