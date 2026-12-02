import {
  gameState,
  calcularManaPorClique,
  calcularManaPorSegundo,
  calcularBonusPrestige,
  calcularStatsBatalhaMago,
} from "../state.js";
import { obterPassivaElemento } from "../data/elements.js";
import { poderesDB } from "../data/items.js";
import { playSound } from "./audio.js";
import { showToast } from "../ui/toast.js";
import { formatNumber } from "../ui/format.js";

export function ganharXP(amount, { state = gameState, onLevelUp, onFloatingText } = {}) {
  const passiva = obterPassivaElemento(state.elementoSelecionado);
  const bonusP = calcularBonusPrestige(state);
  const xpFinal = Math.max(
    1,
    Math.floor(amount * (passiva.xpMult || 1) * bonusP.xpMult),
  );

  state.xp += xpFinal;
  let subiuNivel = false;

  while (state.xp >= state.xpMax) {
    state.xp -= state.xpMax;
    state.level++;
    state.xpMax = Math.floor(state.xpMax * 1.45);
    subiuNivel = true;

    // Milestone a cada 5 níveis: ganha poder incomum aleatório
    if (state.level % 5 === 0) {
      const incomuns = Object.values(poderesDB).filter(
        (p) => p.raridade === "incomum",
      );
      if (incomuns.length > 0) {
        const ganho = incomuns[Math.floor(Math.random() * incomuns.length)];
        state.poderesInventario.push(ganho.id);
        showToast(
          `Nível ${state.level}! Poder ganho: ${ganho.nome}!`,
          "success",
        );
      }
    }
  }

  if (subiuNivel) {
    playSound("levelup");
    if (onFloatingText) {
      onFloatingText(`NÍVEL ${state.level}!`, 220, 150, "#ffd700");
    }
    if (onLevelUp) onLevelUp(state.level);
  }

  return subiuNivel;
}

export function executarCliqueMago(
  x,
  y,
  { state = gameState, onParticles, onFloatingText, onLevelUp } = {},
) {
  if (state.runtime.batalha.ativo) return null;
  if (state.runtime.estadoAnimacaoCaixa.ativa) return null;

  const passiva = obterPassivaElemento(state.elementoSelecionado);
  const statsBatalha = calcularStatsBatalhaMago(state);

  // Incrementa barra de combo
  const ganhoCombo = 7 * (passiva.comboChargeMult || 1);
  state.runtime.comboValor = Math.min(100, state.runtime.comboValor + ganhoCombo);
  state.runtime.comboDecayTimer = 1800; // 1.8s sem clicar antes de decair

  let ganho = calcularManaPorClique(state, true);
  const isCrit = Math.random() < statsBatalha.critChance;
  if (isCrit) {
    ganho *= statsBatalha.critMult;
  }

  const isDouble = Math.random() < statsBatalha.doubleStrikeChance;
  if (isDouble) {
    ganho *= 2;
  }

  ganho = Math.max(1, Math.floor(ganho));
  state.mana += ganho;
  state.manaTotalAcumulada += ganho;
  state.stats.totalClicks++;

  ganharXP(1, { state, onLevelUp, onFloatingText });

  state.runtime.pulsoMago = isCrit ? 1.35 : 1;
  playSound(isCrit ? "crit" : "click");

  if (onParticles) {
    onParticles(isCrit ? 24 : 12, x, y, isCrit);
  }

  if (onFloatingText) {
    let prefix = "";
    if (isCrit) prefix += "CRIT! ";
    if (isDouble) prefix += "2x! ";
    const cor = isCrit ? "#ffd700" : isDouble ? "#00e5ff" : null;
    onFloatingText(`${prefix}+${formatNumber(ganho)}`, x, y, cor);
  }

  return { ganho, isCrit, isDouble };
}

export function atualizarCombo(deltaTime, state = gameState) {
  if (state.runtime.comboDecayTimer > 0) {
    state.runtime.comboDecayTimer -= deltaTime;
  } else if (state.runtime.comboValor > 0) {
    state.runtime.comboValor = Math.max(
      0,
      state.runtime.comboValor - deltaTime * 0.028,
    );
  }
}

export function atualizarProducaoPassiva(deltaTime, state = gameState) {
  const mps = calcularManaPorSegundo(state);
  if (mps <= 0) return;
  const deltaMana = mps * (deltaTime / 1000);
  state.mana += deltaMana;
  state.manaTotalAcumulada += deltaMana;
}
