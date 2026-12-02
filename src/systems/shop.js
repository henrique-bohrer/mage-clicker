import {
  UPGRADE_DEFS,
  CONVERSOR_MANA_CUSTO,
  CONVERSOR_DIAMANTES_RECOMPENSA,
} from "../data/upgrades.js";
import {
  gameState,
  recalcularBaseDeUpgrades,
  salvarJogo,
} from "../state.js";
import { playSound } from "./audio.js";
import { formatNumber } from "../ui/format.js";
import { showToast } from "../ui/toast.js";

export function calcularCustoNivel(def, nivel) {
  return Math.floor(def.custoBase * Math.pow(def.multiCusto, nivel));
}

export function calcularCustoLote(def, nivelAtual, quantidade) {
  let total = 0;
  for (let i = 0; i < quantidade; i++) {
    total += calcularCustoNivel(def, nivelAtual + i);
  }
  return total;
}

export function calcularMaxCompravel(def, nivelAtual, manaDisponivel) {
  let qtd = 0;
  let custoTotal = 0;
  while (qtd < 500) {
    const prox = calcularCustoNivel(def, nivelAtual + qtd);
    if (custoTotal + prox > manaDisponivel) break;
    custoTotal += prox;
    qtd++;
  }
  return { qtd, custoTotal };
}

export function obterCompraPlanejada(index, state = gameState) {
  const def = UPGRADE_DEFS[index];
  const nivelAtual = state.upgradeNiveis[index] || 0;
  if (state.buyAmount === "max") {
    const { qtd, custoTotal } = calcularMaxCompravel(def, nivelAtual, state.mana);
    if (qtd === 0) {
      return { qtd: 1, custo: calcularCustoNivel(def, nivelAtual), podeComprar: false };
    }
    return { qtd, custo: custoTotal, podeComprar: true };
  }
  const qtd = state.buyAmount === 10 ? 10 : 1;
  const custo = calcularCustoLote(def, nivelAtual, qtd);
  return { qtd, custo, podeComprar: state.mana >= custo };
}

export function comprarUpgrade(index, state = gameState) {
  const plan = obterCompraPlanejada(index, state);
  if (!plan.podeComprar) return false;

  state.mana -= plan.custo;
  state.upgradeNiveis[index] = (state.upgradeNiveis[index] || 0) + plan.qtd;
  recalcularBaseDeUpgrades(state);

  playSound("upgrade");
  salvarJogo(state);
  return true;
}

export function converterManaEmDiamantes(modo = 1, state = gameState) {
  const maxPossivel = Math.floor(state.mana / CONVERSOR_MANA_CUSTO);
  let vezes = 0;
  if (modo === "max") {
    vezes = maxPossivel;
  } else {
    vezes = Math.min(modo, maxPossivel);
  }

  if (vezes <= 0) {
    playSound("error");
    showToast(
      `Você precisa de pelo menos ${formatNumber(CONVERSOR_MANA_CUSTO)} Mana.`,
      "warning",
    );
    return 0;
  }

  const custoTotal = vezes * CONVERSOR_MANA_CUSTO;
  const ganho = vezes * CONVERSOR_DIAMANTES_RECOMPENSA;
  state.mana -= custoTotal;
  state.diamantes += ganho;

  playSound("upgrade");
  showToast(`+${formatNumber(ganho)} Diamantes obtidos!`, "success");
  salvarJogo(state);
  return ganho;
}

export function renderizarLoja(callbacks = {}) {
  const container = document.getElementById("upgrades-container");
  if (!container) return;

  const convDesc = document.getElementById("converter-desc");
  if (convDesc) {
    convDesc.textContent = `${formatNumber(CONVERSOR_MANA_CUSTO)} Mana → ${CONVERSOR_DIAMANTES_RECOMPENSA} Diamantes`;
  }

  container.innerHTML = "";
  UPGRADE_DEFS.forEach((def, index) => {
    const nivel = gameState.upgradeNiveis[index] || 0;
    const plan = obterCompraPlanejada(index, gameState);

    const btn = document.createElement("button");
    btn.className = "upgrade-btn";
    btn.id = `upgrade-${index}`;
    btn.disabled = !plan.podeComprar;

    btn.innerHTML = `
      <span class="name">
        <span>${def.nome} (Nv ${nivel})</span>
        <span>+${plan.qtd}</span>
      </span>
      <span class="cost">Custo: ${formatNumber(plan.custo)} Mana</span>
      <span class="desc">${def.desc}</span>
    `;

    btn.addEventListener("click", () => {
      if (comprarUpgrade(index, gameState)) {
        renderizarLoja(callbacks);
        if (callbacks.onChange) callbacks.onChange();
      }
    });

    container.appendChild(btn);
  });

  // Atualiza estado visual dos botões x1 / x10 / Máx
  document.querySelectorAll(".buy-qty-btn").forEach((b) => {
    const q = b.getAttribute("data-qty");
    const active = String(gameState.buyAmount) === q;
    b.classList.toggle("active", active);
  });
}

export function atualizarLojaUI() {
  UPGRADE_DEFS.forEach((def, index) => {
    const btn = document.getElementById(`upgrade-${index}`);
    if (!btn) return;
    const plan = obterCompraPlanejada(index, gameState);
    btn.disabled = !plan.podeComprar;
    const costSpan = btn.querySelector(".cost");
    if (costSpan) {
      costSpan.textContent = `Custo: ${formatNumber(plan.custo)} Mana`;
    }
    const nameSpan = btn.querySelector(".name span:last-child");
    if (nameSpan) {
      nameSpan.textContent = `+${plan.qtd}`;
    }
  });
}

export function setupShopEvents({ onChange, onRenderPrestige }) {
  document.querySelectorAll(".buy-qty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-qty");
      gameState.buyAmount = val === "max" ? "max" : Number(val);
      playSound("click");
      renderizarLoja({ onChange });
    });
  });

  const c1 = document.getElementById("convert-1-btn");
  const c10 = document.getElementById("convert-10-btn");
  const cMax = document.getElementById("convert-max-btn");
  if (c1) {
    c1.addEventListener("click", () => {
      converterManaEmDiamantes(1);
      if (onChange) onChange();
    });
  }
  if (c10) {
    c10.addEventListener("click", () => {
      converterManaEmDiamantes(10);
      if (onChange) onChange();
    });
  }
  if (cMax) {
    cMax.addEventListener("click", () => {
      converterManaEmDiamantes("max");
      if (onChange) onChange();
    });
  }

  // Sub-abas da Loja (Upgrades vs Prestígio)
  const subUp = document.getElementById("shop-subtab-upgrades");
  const subPr = document.getElementById("shop-subtab-prestige");
  const panelUp = document.getElementById("shop-panel-upgrades");
  const panelPr = document.getElementById("shop-panel-prestige");

  const setSubtab = (which) => {
    if (!subUp || !subPr || !panelUp || !panelPr) return;
    const isPr = which === "prestige";
    subUp.classList.toggle("active", !isPr);
    subPr.classList.toggle("active", isPr);
    panelUp.classList.toggle("hidden", isPr);
    panelPr.classList.toggle("hidden", !isPr);
    if (isPr && onRenderPrestige) onRenderPrestige();
    playSound("click");
  };

  if (subUp) subUp.addEventListener("click", () => setSubtab("upgrades"));
  if (subPr) subPr.addEventListener("click", () => setSubtab("prestige"));
}
