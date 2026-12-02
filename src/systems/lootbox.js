import {
  gameState,
  calcularBonusPrestige,
  salvarJogo,
} from "../state.js";
import {
  caixas,
  raridades,
  ORDEM_RARIDADES,
  equipamentosDB,
  poderesDB,
} from "../data/items.js";
import { obterPassivaElemento } from "../data/elements.js";
import { playSound } from "./audio.js";
import { closeMainModal, openMainModal } from "../ui/modals.js";
import { showToast } from "../ui/toast.js";
import { formatPercent } from "../ui/format.js";

export function calcularChancesCaixa(caixaIndex, state = gameState) {
  const caixa = caixas[caixaIndex] || caixas[0];
  const passivaEl = obterPassivaElemento(state.elementoSelecionado);
  const bonusP = calcularBonusPrestige(state);

  const luckTotal =
    caixa.luckMult * (passivaEl.lootLuckMult || 1) * bonusP.luckMult;

  // Multiplica chances de raridades acima de comum pela sorte, ajustando comum para somar 100%
  const pesos = {};
  let somaAltas = 0;
  for (const rar of ORDEM_RARIDADES) {
    if (rar === "comum") continue;
    const p = raridades[rar].chance * luckTotal;
    pesos[rar] = p;
    somaAltas += p;
  }

  // Garante normalização limpa caso a sorte acumulada fique muito alta
  if (somaAltas >= 92) {
    const fator = 92 / somaAltas;
    for (const rar of ORDEM_RARIDADES) {
      if (rar !== "comum") pesos[rar] *= fator;
    }
    pesos.comum = 8;
  } else {
    pesos.comum = Math.max(0, 100 - somaAltas);
  }

  return pesos;
}

export function sortearItemCaixa(caixaIndex, state = gameState, rng = Math.random) {
  const chances = calcularChancesCaixa(caixaIndex, state);
  const roll = rng() * 100;

  let acumulado = 0;
  let raridadeGanha = "comum";
  // Avalia da mais rara para a mais comum
  for (let i = ORDEM_RARIDADES.length - 1; i >= 0; i--) {
    const rar = ORDEM_RARIDADES[i];
    acumulado += chances[rar];
    if (roll <= acumulado) {
      raridadeGanha = rar;
      break;
    }
  }

  const isPoder = rng() >= 0.5;
  const db = isPoder ? poderesDB : equipamentosDB;
  const candidatos = Object.values(db).filter(
    (item) => item.raridade === raridadeGanha,
  );
  const listaFinal =
    candidatos.length > 0
      ? candidatos
      : Object.values(db).filter((item) => item.raridade === "comum");

  const itemGanho = listaFinal[Math.floor(rng() * listaFinal.length)];
  return {
    item: itemGanho,
    raridade: raridadeGanha,
    isPoder,
  };
}

let boxCallbacks = {};

export function setBoxCallbacks(cbs) {
  boxCallbacks = cbs;
}

function atualizarBotoesOverlayCaixa() {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  const skipHint = document.getElementById("box-skip-hint");
  const revealActions = document.getElementById("box-reveal-actions");
  const openAgainBtn = document.getElementById("box-open-again-btn");

  if (skipHint) {
    skipHint.classList.toggle("hidden", !(anim.ativa && anim.fase === 0));
  }
  if (revealActions) {
    revealActions.classList.toggle("hidden", !(anim.ativa && anim.fase === 1));
  }
  if (openAgainBtn && anim.ativa && anim.fase === 1) {
    const caixa = caixas[anim.caixaIndex];
    if (caixa) {
      openAgainBtn.textContent = `Abrir Outra (${caixa.custo}💎)`;
      openAgainBtn.disabled = gameState.diamantes < caixa.custo;
    }
  }
}

export function entregarItemCaixaAtual() {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  if (!anim.ativa || anim.itemEntregue || !anim.itemSorteado) return;

  anim.itemEntregue = true;
  if (anim.isPoder) {
    gameState.poderesInventario.push(anim.itemSorteado.id);
  } else {
    gameState.inventario.push(anim.itemSorteado.id);
  }
  salvarJogo();

  if (boxCallbacks.onItemReceived) {
    boxCallbacks.onItemReceived(anim.itemSorteado, anim.raridadeGanha);
  }
  atualizarBotoesOverlayCaixa();
}

export function revelarCaixaAgora() {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  if (!anim.ativa || anim.fase === 1) return;

  anim.fase = 1;
  anim.tempoAtual = 0;
  playSound("box_reveal");
  entregarItemCaixaAtual();
  if (boxCallbacks.onBurstParticles) {
    boxCallbacks.onBurstParticles(90, 220, 200);
  }
  atualizarBotoesOverlayCaixa();
}

export function fecharAnimacaoCaixa() {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  if (!anim.ativa) return;
  if (!anim.itemEntregue) {
    entregarItemCaixaAtual();
  }
  anim.ativa = false;
  atualizarBotoesOverlayCaixa();
}

export function pularOuFecharAnimacaoCaixa() {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  if (!anim.ativa) return false;
  if (anim.fase === 0) {
    revelarCaixaAgora();
    return true;
  }
  fecharAnimacaoCaixa();
  return true;
}

export function abrirCaixa(index, { gratis = false } = {}) {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  if (anim.ativa) {
    fecharAnimacaoCaixa();
  }

  const caixa = caixas[index];
  if (!caixa) return false;

  if (!gratis && gameState.diamantes < caixa.custo) {
    playSound("error");
    showToast(`Diamantes insuficientes! Precisa de ${caixa.custo}💎.`, "warning");
    return false;
  }

  if (!gratis) {
    gameState.diamantes -= caixa.custo;
  }
  gameState.stats.caixasAbertas++;

  const resultado = sortearItemCaixa(index, gameState);

  gameState.runtime.estadoAnimacaoCaixa = {
    ativa: true,
    tempoAtual: 0,
    tempoMax: 2000,
    fase: 0,
    material: caixa.material,
    caixaIndex: index,
    itemSorteado: resultado.item,
    raridadeGanha: resultado.raridade,
    isPoder: resultado.isPoder,
    itemEntregue: false,
  };

  // Fecha o modal para a animação aparecer limpa no Canvas!
  closeMainModal();
  playSound("box_open");
  salvarJogo();
  atualizarBotoesOverlayCaixa();

  if (boxCallbacks.onChange) boxCallbacks.onChange();
  return true;
}

export function renderizarCaixas() {
  const container = document.getElementById("caixas-container");
  if (!container) return;

  container.innerHTML = "";
  caixas.forEach((caixa, index) => {
    const chances = calcularChancesCaixa(index, gameState);
    const podePagar = gameState.diamantes >= caixa.custo;

    const card = document.createElement("div");
    card.className = "box-card";
    card.style.borderColor = caixa.cor;

    const oddsHtml = ORDEM_RARIDADES.map((rar) => {
      const info = raridades[rar];
      return `<span class="odd-pill" style="color:${info.cor}; border-color:${info.cor}66">${info.nome}: ${formatPercent(chances[rar])}</span>`;
    }).join("");

    card.innerHTML = `
      <div class="box-card-header">
        <h4 style="color:${caixa.cor}">${caixa.nome}</h4>
        <span class="box-cost">${caixa.custo} Diamantes</span>
      </div>
      <p class="box-desc">${caixa.desc}</p>
      <div class="box-odds">${oddsHtml}</div>
      <button class="btn-pixel ${podePagar ? "btn-primary" : "btn-secondary"} full-width" ${podePagar ? "" : "disabled"}>
        Abrir ${caixa.nome}
      </button>
    `;

    const btn = card.querySelector("button");
    if (btn) {
      btn.addEventListener("click", () => abrirCaixa(index));
    }

    container.appendChild(card);
  });
}

export function setupLootboxOverlayEvents() {
  const openAgainBtn = document.getElementById("box-open-again-btn");
  const openInvBtn = document.getElementById("box-open-inv-btn");
  const closeRevealBtn = document.getElementById("box-close-reveal-btn");

  if (openAgainBtn) {
    openAgainBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const idx = gameState.runtime.estadoAnimacaoCaixa.caixaIndex;
      fecharAnimacaoCaixa();
      abrirCaixa(idx);
    });
  }

  if (openInvBtn) {
    openInvBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      fecharAnimacaoCaixa();
      openMainModal("inventario");
    });
  }

  if (closeRevealBtn) {
    closeRevealBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      fecharAnimacaoCaixa();
      playSound("click");
    });
  }
}
