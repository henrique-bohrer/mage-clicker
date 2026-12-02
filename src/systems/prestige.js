import {
  gameState,
  calcularCustoRenascer,
  calcularEssenciasAoRenascer,
  calcularBonusPrestige,
  recalcularBaseDeUpgrades,
  salvarJogo,
} from "../state.js";
import { ELEMENTOS, ELEMENTOS_LISTA } from "../data/elements.js";
import { PRESTIGE_UPGRADE_DEFS, UPGRADE_DEFS } from "../data/upgrades.js";
import { poderesDB } from "../data/items.js";
import { playSound } from "./audio.js";
import { formatNumber } from "../ui/format.js";
import { showToast } from "../ui/toast.js";

let elementoEscolhidoRebirth = null;

export function calcularCustoPrestigeUpgrade(def, nivelAtual) {
  return Math.max(1, Math.floor(def.custoBase * Math.pow(def.multiCusto, nivelAtual)));
}

export function comprarUpgradePrestige(upgradeId, state = gameState) {
  const def = PRESTIGE_UPGRADE_DEFS.find((u) => u.id === upgradeId);
  if (!def) return false;

  const nivelAtual = state.prestigeUpgrades[upgradeId] || 0;
  if (nivelAtual >= def.maxNivel) return false;

  const custo = calcularCustoPrestigeUpgrade(def, nivelAtual);
  if (state.essenciasPrestige < custo) return false;

  state.essenciasPrestige -= custo;
  state.prestigeUpgrades[upgradeId] = nivelAtual + 1;
  playSound("upgrade");
  salvarJogo(state);
  return true;
}

export function executarRenascimento(novoElemento, state = gameState) {
  const custo = calcularCustoRenascer(state);
  if (state.mana < custo) return null;

  const essenciasGanhas = calcularEssenciasAoRenascer(state);
  const elementoFinal =
    novoElemento && ELEMENTOS[novoElemento]
      ? novoElemento
      : state.elementoSelecionado;

  state.multiplicadorPrestige *= 3;
  state.rebirthCount += 1;
  state.essenciasPrestige += essenciasGanhas;
  state.elementoSelecionado = elementoFinal;

  // Reset de ciclo (mantém Nível, Diamantes, Equipamentos, Poderes, Quests e Loja de Prestígio)
  const bonusP = calcularBonusPrestige(state);
  state.mana = bonusP.startMana;
  state.diamantes += bonusP.startDiamonds;
  state.upgradeNiveis = UPGRADE_DEFS.map(() => 0);
  recalcularBaseDeUpgrades(state);

  // Garante o poder comum do novo elemento se o jogador ainda não possuir
  const poderComumId = `${elementoFinal}_comum`;
  if (poderesDB[poderComumId] && !state.poderesInventario.includes(poderComumId)) {
    state.poderesInventario.push(poderComumId);
  }

  playSound("rebirth");
  salvarJogo(state);

  return {
    essenciasGanhas,
    novoMultiplicador: state.multiplicadorPrestige,
    elementoFinal,
  };
}

export function renderizarLojaPrestige(callbacks = {}) {
  const container = document.getElementById("prestige-upgrades-container");
  const essLabel = document.getElementById("prestige-shop-essences");
  if (essLabel) {
    essLabel.textContent = `${formatNumber(gameState.essenciasPrestige)}★`;
  }
  if (!container) return;

  container.innerHTML = "";
  PRESTIGE_UPGRADE_DEFS.forEach((def) => {
    const nivel = gameState.prestigeUpgrades[def.id] || 0;
    const isMax = nivel >= def.maxNivel;
    const custo = calcularCustoPrestigeUpgrade(def, nivel);

    const btn = document.createElement("button");
    btn.className = "upgrade-btn";
    btn.disabled = isMax || gameState.essenciasPrestige < custo;
    btn.innerHTML = `
      <span class="name">
        <span>${def.nome}</span>
        <span>Nv ${nivel}/${def.maxNivel}</span>
      </span>
      <span class="cost" style="color: #ffd700;">
        ${isMax ? "MÁXIMO" : `Custo: ${custo}★ Essências`}
      </span>
      <span class="desc">${def.desc}</span>
    `;

    if (!isMax) {
      btn.addEventListener("click", () => {
        if (comprarUpgradePrestige(def.id, gameState)) {
          showToast(`${def.nome} melhorado para Nv ${nivel + 1}!`, "success");
          renderizarLojaPrestige(callbacks);
          if (callbacks.onChange) callbacks.onChange();
        }
      });
    }

    container.appendChild(btn);
  });
}

export function abrirModalRenascer() {
  const custo = calcularCustoRenascer(gameState);
  if (gameState.mana < custo) {
    playSound("error");
    showToast(`Você precisa de ${formatNumber(custo)} Mana para Renascer.`, "warning");
    return;
  }

  const modal = document.getElementById("rebirth-modal");
  const summary = document.getElementById("rebirth-summary");
  const grid = document.getElementById("rebirth-element-grid");
  if (!modal || !summary || !grid) return;

  const essencias = calcularEssenciasAoRenascer(gameState);
  const proxMult = gameState.multiplicadorPrestige * 3;
  elementoEscolhidoRebirth = gameState.elementoSelecionado;

  summary.innerHTML = `
    <p>Multiplicador: <strong>${gameState.multiplicadorPrestige}x → ${proxMult}x</strong></p>
    <p>Essências ganhas: <strong style="color:#ffd700;">+${essencias}★</strong></p>
    <p style="color:#aaa; font-size:7px; margin-top:4px;">
      Reseta Mana e Upgrades comuns. Mantém Nível, Diamantes, Equipamentos, Poderes e Loja de Prestígio.
    </p>
  `;

  const renderGrid = () => {
    grid.innerHTML = "";
    ELEMENTOS_LISTA.forEach((el) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rebirth-el-option ${elementoEscolhidoRebirth === el.id ? "selected" : ""}`;
      btn.style.setProperty("--el-col", el.cor);
      btn.innerHTML = `
        <strong style="color:${el.cor}">${el.nome} — ${el.tituloPassiva}</strong>
        <span>${el.descPassiva}</span>
      `;
      btn.addEventListener("click", () => {
        elementoEscolhidoRebirth = el.id;
        playSound("click");
        renderGrid();
      });
      grid.appendChild(btn);
    });
  };

  renderGrid();
  modal.classList.remove("hidden");
  playSound("click");
}

export function setupRebirthUI({ onAfterRebirth }) {
  const rebirthBtn = document.getElementById("rebirth-btn");
  const closeBtn = document.getElementById("close-rebirth-modal-btn");
  const confirmBtn = document.getElementById("confirm-rebirth-btn");
  const modal = document.getElementById("rebirth-modal");

  if (rebirthBtn) {
    rebirthBtn.addEventListener("click", abrirModalRenascer);
  }
  if (closeBtn && modal) {
    closeBtn.addEventListener("click", () => {
      modal.classList.add("hidden");
      playSound("click");
    });
  }
  if (confirmBtn && modal) {
    confirmBtn.addEventListener("click", () => {
      const res = executarRenascimento(elementoEscolhidoRebirth, gameState);
      if (res) {
        modal.classList.add("hidden");
        showToast(
          `Renasceu! Multiplicador ${res.novoMultiplicador}x e +${res.essenciasGanhas}★ Essências!`,
          "success",
          4200,
        );
        if (onAfterRebirth) onAfterRebirth(res);
      }
    });
  }
}
