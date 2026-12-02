import {
  gameState,
  calcularManaPorSegundo,
  calcularManaPorClique,
  calcularMultiplicadorCombo,
  calcularCustoRenascer,
  calcularEssenciasAoRenascer,
} from "../state.js";
import { ELEMENTOS } from "../data/elements.js";
import { formatNumber } from "./format.js";

let refs = null;

function getRefs() {
  if (refs) return refs;
  refs = {
    levelDisplay: document.getElementById("level-display"),
    xpDisplay: document.getElementById("xp-display"),
    xpMaxDisplay: document.getElementById("xp-max-display"),
    xpProgressBar: document.getElementById("xp-progress-bar"),
    manaDisplay: document.getElementById("mana-display"),
    manaPerSecDisplay: document.getElementById("mana-per-sec-display"),
    manaPerClickDisplay: document.getElementById("mana-per-click-display"),
    diamondsDisplay: document.getElementById("diamonds-display"),
    prestigeDisplay: document.getElementById("prestige-display"),
    essencesDisplay: document.getElementById("essences-display"),
    elementBadge: document.getElementById("element-badge"),
    rebirthBtn: document.getElementById("rebirth-btn"),
    rebirthProgressBar: document.getElementById("rebirth-progress-bar"),
    rebirthPercentage: document.getElementById("rebirth-percentage"),
    comboFill: document.getElementById("combo-bar-fill"),
    comboLabel: document.getElementById("combo-label"),
    questBadge: document.getElementById("quest-ready-badge"),
  };
  return refs;
}

export function resetHudRefs() {
  refs = null;
}

export function atualizarHUD(questsProntas = 0) {
  const r = getRefs();
  if (!r.manaDisplay) return;

  const mps = calcularManaPorSegundo(gameState);
  const mpc = calcularManaPorClique(gameState, true);
  const comboMult = calcularMultiplicadorCombo(gameState);
  const rebirthCost = calcularCustoRenascer(gameState);
  const essenciasGanho = calcularEssenciasAoRenascer(gameState);

  r.levelDisplay.textContent = gameState.level;
  r.xpDisplay.textContent = formatNumber(gameState.xp);
  r.xpMaxDisplay.textContent = formatNumber(gameState.xpMax);
  const xpPct = Math.min(100, (gameState.xp / Math.max(1, gameState.xpMax)) * 100);
  if (r.xpProgressBar) r.xpProgressBar.style.width = `${xpPct}%`;

  r.manaDisplay.textContent = formatNumber(gameState.mana);
  r.manaPerSecDisplay.textContent = formatNumber(mps);
  if (r.manaPerClickDisplay) r.manaPerClickDisplay.textContent = formatNumber(mpc);

  r.diamondsDisplay.textContent = formatNumber(gameState.diamantes);
  r.prestigeDisplay.textContent = `${gameState.multiplicadorPrestige}x`;
  if (r.essencesDisplay) {
    r.essencesDisplay.textContent = formatNumber(gameState.essenciasPrestige);
  }

  if (r.elementBadge && gameState.elementoSelecionado) {
    const el = ELEMENTOS[gameState.elementoSelecionado];
    if (el) {
      r.elementBadge.textContent = `${el.nome}`;
      r.elementBadge.title = `${el.tituloPassiva}: ${el.descPassiva}`;
    }
  }

  // Barra de Combo
  if (r.comboFill && r.comboLabel) {
    const pct = Math.min(100, Math.max(0, gameState.runtime.comboValor));
    r.comboFill.style.width = `${pct}%`;
    r.comboLabel.textContent = `Combo ${comboMult.toFixed(1)}x`;
  }

  // Botão e barra de Renascer (nunca mais esconde permanentemente!)
  const pctRebirth = Math.min(100, (gameState.mana / rebirthCost) * 100);
  if (r.rebirthProgressBar) r.rebirthProgressBar.style.width = `${pctRebirth}%`;

  const canRebirth = gameState.mana >= rebirthCost;
  if (r.rebirthBtn) {
    r.rebirthBtn.classList.remove("hidden");
    r.rebirthBtn.disabled = !canRebirth;
    r.rebirthBtn.textContent = canRebirth
      ? `Renascer (+${essenciasGanho}★)`
      : "Renascer";
  }
  if (r.rebirthPercentage) {
    r.rebirthPercentage.textContent = `${pctRebirth.toFixed(1)}% (Req: ${formatNumber(rebirthCost)})`;
  }

  // Badge de quests prontas
  if (r.questBadge) {
    if (questsProntas > 0) {
      r.questBadge.textContent = questsProntas;
      r.questBadge.classList.remove("hidden");
    } else {
      r.questBadge.classList.add("hidden");
    }
  }
}
