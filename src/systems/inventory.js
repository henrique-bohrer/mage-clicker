import {
  gameState,
  calcularStatsEquipamentos,
  calcularStatsBatalhaMago,
  calcularBonusPrestige,
  salvarJogo,
} from "../state.js";
import {
  equipamentosDB,
  poderesDB,
  raridades,
  obterProximaRaridade,
} from "../data/items.js";
import { ELEMENTOS } from "../data/elements.js";
import { playSound } from "./audio.js";
import { showToast } from "../ui/toast.js";
import { formatNumber } from "../ui/format.js";

const SLOT_LABELS = {
  hat: "Chapéu",
  robe: "Manto",
  staff: "Cajado",
};

export function pontuarEquipamento(eqId) {
  const eq = equipamentosDB[eqId];
  if (!eq) return 0;
  const rar = raridades[eq.raridade];
  const mult = rar?.multi || 1;
  return (
    (rar?.rank || 1) * 10000 +
    (eq.stats.click || 0) * mult * 2 +
    (eq.stats.passiva || 0) * mult * 2 +
    (eq.stats.dano || 0) * mult * 3 +
    (eq.stats.hp || 0) +
    (eq.stats.defesa || 0) * 10
  );
}

export function equiparMelhoresEquipamentos(state = gameState) {
  const melhores = { hat: null, robe: null, staff: null };
  for (const eqId of state.inventario) {
    const eq = equipamentosDB[eqId];
    if (!eq || !SLOT_LABELS[eq.tipo]) continue;
    const atual = melhores[eq.tipo];
    if (!atual || pontuarEquipamento(eqId) > pontuarEquipamento(atual)) {
      melhores[eq.tipo] = eqId;
    }
  }
  state.equipamentosEquipados = melhores;
  playSound("upgrade");
  salvarJogo(state);
  return melhores;
}

export function calcularPoderScore(pid, elementoMago) {
  const p = poderesDB[pid];
  if (!p) return 0;
  const mult = raridades[p.raridade]?.multi || 1;
  const sinergia = p.elemento === elementoMago ? 1.25 : 1;
  return p.stats.dano * mult * sinergia;
}

export function equiparMelhoresPoderes(state = gameState) {
  const copia = [...state.poderesInventario].filter((id) => Boolean(poderesDB[id]));
  copia.sort(
    (a, b) =>
      calcularPoderScore(b, state.elementoSelecionado) -
      calcularPoderScore(a, state.elementoSelecionado),
  );

  const novos = [null, null, null, null];
  for (let i = 0; i < Math.min(4, copia.length); i++) {
    novos[i] = copia[i];
  }
  state.poderesEquipados = novos;
  playSound("upgrade");
  salvarJogo(state);
  return novos;
}

export function obterEquipamentosNaMochila(state = gameState) {
  // Retira exatamente 1 ocorrência de cada item atualmente equipado
  const equipadosRestantes = Object.values(state.equipamentosEquipados).filter(
    Boolean,
  );
  const mochila = [];
  for (const eqId of state.inventario) {
    const idx = equipadosRestantes.indexOf(eqId);
    if (idx !== -1) {
      equipadosRestantes.splice(idx, 1);
    } else if (equipamentosDB[eqId]) {
      mochila.push(eqId);
    }
  }
  return mochila;
}

export function obterPoderesNaMochila(state = gameState) {
  const equipadosRestantes = state.poderesEquipados.filter(Boolean);
  const mochila = [];
  for (const pid of state.poderesInventario) {
    const idx = equipadosRestantes.indexOf(pid);
    if (idx !== -1) {
      equipadosRestantes.splice(idx, 1);
    } else if (poderesDB[pid]) {
      mochila.push(pid);
    }
  }
  return mochila;
}

export function calcularValorReciclagem(eqId, state = gameState) {
  const eq = equipamentosDB[eqId];
  if (!eq) return 0;
  const base = raridades[eq.raridade]?.valorReciclagem || 1;
  const bonusP = calcularBonusPrestige(state);
  return Math.max(1, Math.floor(base * bonusP.recycleMult));
}

export function reciclarEquipamento(eqId, state = gameState) {
  const mochila = obterEquipamentosNaMochila(state);
  if (!mochila.includes(eqId)) return 0;

  const idx = state.inventario.indexOf(eqId);
  if (idx === -1) return 0;

  const valor = calcularValorReciclagem(eqId, state);
  state.inventario.splice(idx, 1);
  state.diamantes += valor;
  state.stats.itensReciclados++;

  playSound("upgrade");
  salvarJogo(state);
  return valor;
}

export function reciclarTodasSobras(state = gameState) {
  const mochila = obterEquipamentosNaMochila(state);
  if (mochila.length === 0) return { qtd: 0, diamantes: 0 };

  let totalDiamantes = 0;
  let totalItens = 0;

  // Recicla todos os equipamentos que estão na mochila (não equipados)
  for (const eqId of mochila) {
    const idx = state.inventario.indexOf(eqId);
    if (idx !== -1) {
      totalDiamantes += calcularValorReciclagem(eqId, state);
      state.inventario.splice(idx, 1);
      totalItens++;
    }
  }

  if (totalItens > 0) {
    state.diamantes += totalDiamantes;
    state.stats.itensReciclados += totalItens;
    playSound("upgrade");
    salvarJogo(state);
  }
  return { qtd: totalItens, diamantes: totalDiamantes };
}

export function contarPoderesPermanentesNaMochila(poderId, state = gameState) {
  const mochila = obterPoderesNaMochila(state);
  let totalNaMochila = 0;
  for (const pid of mochila) {
    if (pid === poderId) totalNaMochila++;
  }
  // Nunca permite fundir cópias temporárias obtidas durante a masmorra
  let tempCount = 0;
  for (const tid of state.poderesTemporarios) {
    if (tid === poderId) tempCount++;
  }
  return Math.max(0, totalNaMochila - tempCount);
}

export function fundirPoder(poderId, state = gameState) {
  const template = poderesDB[poderId];
  if (!template) return { ok: false, motivo: "Poder inválido." };

  const proximaRaridade = obterProximaRaridade(template.raridade);
  if (!proximaRaridade) {
    return { ok: false, motivo: "Este poder já está na raridade máxima!" };
  }

  const disponiveis = contarPoderesPermanentesNaMochila(poderId, state);
  if (disponiveis < 3) {
    return {
      ok: false,
      motivo: "Você precisa de 3 cópias permanentes desequipadas para fundir.",
    };
  }

  const proximoId = `${template.elemento}_${proximaRaridade}`;
  const proximoPoder = poderesDB[proximoId];
  if (!proximoPoder) return { ok: false, motivo: "Destino de fusão indisponível." };

  let removidos = 0;
  state.poderesInventario = state.poderesInventario.filter((id) => {
    if (id === poderId && removidos < 3) {
      removidos++;
      return false;
    }
    return true;
  });

  state.poderesInventario.push(proximoId);
  state.stats.fusoesFeitas++;

  playSound("levelup");
  salvarJogo(state);
  return { ok: true, novoPoder: proximoPoder };
}

export function renderizarInventario(callbacks = {}) {
  const equipadosContainer = document.getElementById("equipados-container");
  const poderesEquipContainer = document.getElementById("poderes-equipados-container");
  const mochilaEquipContainer = document.getElementById("mochila-equip-container");
  const mochilaPoderesContainer = document.getElementById("mochila-poderes-container");
  const summaryEl = document.getElementById("inv-stats-summary");
  const filterSelect = document.getElementById("inv-filter");

  if (!equipadosContainer || !mochilaEquipContainer || !mochilaPoderesContainer) {
    return;
  }

  // Resumo dos bônus totais
  if (summaryEl) {
    const eqStats = calcularStatsEquipamentos(gameState);
    const batStats = calcularStatsBatalhaMago(gameState);
    summaryEl.innerHTML = `
      <strong>Bônus de Equipamentos:</strong>
      +${formatNumber(eqStats.bonusClick)} Clique ·
      +${formatNumber(eqStats.bonusPassiva)}/s ·
      +${formatNumber(eqStats.bonusDano)} Dano ·
      HP Batalha: <strong style="color:#00e676">${formatNumber(batStats.maxHp)}</strong> ·
      Defesa: <strong style="color:#00e5ff">${batStats.defesa}</strong>
    `;
  }

  equipadosContainer.innerHTML = "";
  if (poderesEquipContainer) poderesEquipContainer.innerHTML = "";
  mochilaEquipContainer.innerHTML = "";
  mochilaPoderesContainer.innerHTML = "";

  const criarCardEquip = (eqId, isEquipped, qtde = 1) => {
    const eq = equipamentosDB[eqId];
    if (!eq) return null;
    const rar = raridades[eq.raridade];
    const mult = rar.multi;

    const linhas = [];
    if (eq.stats.click) linhas.push(`Clq:+${formatNumber(eq.stats.click * mult)}`);
    if (eq.stats.passiva) linhas.push(`Pas:+${formatNumber(eq.stats.passiva * mult)}`);
    if (eq.stats.dano) linhas.push(`Dan:+${formatNumber(eq.stats.dano * mult)}`);
    if (eq.stats.hp) linhas.push(`HP:+${eq.stats.hp}`);
    if (eq.stats.defesa) linhas.push(`Def:+${eq.stats.defesa}`);

    const card = document.createElement("div");
    card.className = `inv-item rarity-${eq.raridade} ${isEquipped ? "equipped" : ""}`;
    card.innerHTML = `
      <div class="item-name" style="color:${rar.cor}">${eq.nome}</div>
      <div class="item-stats">${SLOT_LABELS[eq.tipo]}<br>${linhas.join(" · ")}</div>
    `;

    if (!isEquipped && qtde > 1) {
      const badge = document.createElement("span");
      badge.className = "inv-qty-badge";
      badge.textContent = `x${qtde}`;
      card.appendChild(badge);
    }

    card.addEventListener("click", () => {
      if (isEquipped) {
        gameState.equipamentosEquipados[eq.tipo] = null;
      } else {
        gameState.equipamentosEquipados[eq.tipo] = eq.id;
      }
      playSound("click");
      salvarJogo();
      renderizarInventario(callbacks);
      if (callbacks.onChange) callbacks.onChange();
    });

    if (!isEquipped) {
      const valRec = calcularValorReciclagem(eqId, gameState);
      const btnRec = document.createElement("button");
      btnRec.className = "btn-pixel btn-cyan inv-action-btn";
      btnRec.textContent = `Reciclar (+${valRec}💎)`;
      btnRec.addEventListener("click", (e) => {
        e.stopPropagation();
        const ganho = reciclarEquipamento(eqId, gameState);
        if (ganho > 0) {
          showToast(`Reciclado ${eq.nome} por +${ganho} Diamantes!`, "info");
          renderizarInventario(callbacks);
          if (callbacks.onChange) callbacks.onChange();
        }
      });
      card.appendChild(btnRec);
    }

    return card;
  };

  const criarCardPoder = (poderId, isEquipped, slotIndex = -1, qtde = 1) => {
    const p = poderesDB[poderId];
    if (!p) return null;
    const rar = raridades[p.raridade];
    const isTemp = gameState.poderesTemporarios.includes(poderId);
    const sinergia = p.elemento === gameState.elementoSelecionado;
    const dano = Math.floor(p.stats.dano * rar.multi * (sinergia ? 1.25 : 1));
    const elNome = ELEMENTOS[p.elemento]?.nome || p.elemento;

    const card = document.createElement("div");
    card.className = `inv-item rarity-${p.raridade} ${isEquipped ? "equipped" : ""}`;
    if (isTemp) card.style.borderStyle = "dashed";

    card.innerHTML = `
      <div class="item-name" style="color:${rar.cor}">
        ${p.nome} ${isTemp ? '<span style="color:#ff66ff">[TEMP]</span>' : ""}
      </div>
      <div class="item-stats">
        ${elNome}${sinergia ? " ★" : ""}<br>
        Dano: ${formatNumber(dano)}${p.cooldown > 0 ? ` · CD:${p.cooldown}` : ""}
      </div>
    `;

    if (!isEquipped && qtde > 1) {
      const badge = document.createElement("span");
      badge.className = "inv-qty-badge";
      badge.textContent = `x${qtde}`;
      card.appendChild(badge);
    }

    card.addEventListener("click", () => {
      if (isEquipped) {
        gameState.poderesEquipados[slotIndex] = null;
      } else {
        const emptySlot = gameState.poderesEquipados.findIndex((x) => x === null);
        if (emptySlot === -1) {
          playSound("error");
          showToast("4 poderes equipados! Clique em um equipado para liberar espaço.", "warning");
          return;
        }
        gameState.poderesEquipados[emptySlot] = p.id;
      }
      playSound("click");
      salvarJogo();
      renderizarInventario(callbacks);
      if (callbacks.onChange) callbacks.onChange();
    });

    if (!isEquipped) {
      const qtdPerm = contarPoderesPermanentesNaMochila(poderId, gameState);
      if (qtdPerm >= 3 && obterProximaRaridade(p.raridade)) {
        const btnFundir = document.createElement("button");
        btnFundir.className = "btn-pixel btn-primary inv-action-btn";
        btnFundir.textContent = "Fundir (3→1)";
        btnFundir.addEventListener("click", (e) => {
          e.stopPropagation();
          const res = fundirPoder(poderId, gameState);
          if (res.ok) {
            showToast(`Fusão concluída: ${res.novoPoder.nome}!`, "success");
            renderizarInventario(callbacks);
            if (callbacks.onChange) callbacks.onChange();
          } else {
            playSound("error");
            showToast(res.motivo, "warning");
          }
        });
        card.appendChild(btnFundir);
      }
    }

    return card;
  };

  // 1. Equipamentos Ativos (sempre mostra os 3 slots)
  ["hat", "robe", "staff"].forEach((slot) => {
    const eqId = gameState.equipamentosEquipados[slot];
    if (eqId && equipamentosDB[eqId]) {
      const card = criarCardEquip(eqId, true);
      if (card) equipadosContainer.appendChild(card);
    } else {
      const empty = document.createElement("div");
      empty.className = "inv-item empty-slot";
      empty.textContent = `${SLOT_LABELS[slot]} Vazio`;
      equipadosContainer.appendChild(empty);
    }
  });

  // 2. Poderes Equipados (4 slots)
  if (poderesEquipContainer) {
    for (let i = 0; i < 4; i++) {
      const pid = gameState.poderesEquipados[i];
      if (pid && poderesDB[pid]) {
        const card = criarCardPoder(pid, true, i);
        if (card) poderesEquipContainer.appendChild(card);
      } else {
        const empty = document.createElement("div");
        empty.className = "inv-item empty-slot";
        empty.textContent = `Slot ${i + 1} Vazio`;
        poderesEquipContainer.appendChild(empty);
      }
    }
  }

  // 3. Mochila de Equipamentos (agrupada por ID)
  const equipMochila = obterEquipamentosNaMochila(gameState);
  const equipAgrupado = {};
  equipMochila.forEach((id) => {
    equipAgrupado[id] = (equipAgrupado[id] || 0) + 1;
  });

  const sortMode = filterSelect ? filterSelect.value : "rarity";
  const equipKeys = Object.keys(equipAgrupado);
  if (sortMode === "alpha") {
    equipKeys.sort((a, b) =>
      equipamentosDB[a].nome.localeCompare(equipamentosDB[b].nome),
    );
  } else {
    equipKeys.sort(
      (a, b) =>
        raridades[equipamentosDB[b].raridade].rank -
        raridades[equipamentosDB[a].raridade].rank,
    );
  }

  if (equipKeys.length === 0) {
    mochilaEquipContainer.innerHTML =
      '<p class="muted-small" style="grid-column:1/-1;">Nenhum equipamento sobrando na mochila.</p>';
  } else {
    equipKeys.forEach((eqId) => {
      const card = criarCardEquip(eqId, false, equipAgrupado[eqId]);
      if (card) mochilaEquipContainer.appendChild(card);
    });
  }

  // 4. Mochila de Poderes (agrupada por ID)
  const poderesMochila = obterPoderesNaMochila(gameState);
  const poderesAgrupados = {};
  poderesMochila.forEach((pid) => {
    poderesAgrupados[pid] = (poderesAgrupados[pid] || 0) + 1;
  });

  const poderKeys = Object.keys(poderesAgrupados);
  if (sortMode === "alpha") {
    poderKeys.sort((a, b) =>
      poderesDB[a].nome.localeCompare(poderesDB[b].nome),
    );
  } else {
    poderKeys.sort(
      (a, b) =>
        raridades[poderesDB[b].raridade].rank -
        raridades[poderesDB[a].raridade].rank,
    );
  }

  if (poderKeys.length === 0) {
    mochilaPoderesContainer.innerHTML =
      '<p class="muted-small" style="grid-column:1/-1;">Nenhum poder extra na mochila.</p>';
  } else {
    poderKeys.forEach((pid) => {
      const card = criarCardPoder(pid, false, -1, poderesAgrupados[pid]);
      if (card) mochilaPoderesContainer.appendChild(card);
    });
  }
}

export function setupInventoryEvents({ onChange }) {
  const filterSelect = document.getElementById("inv-filter");
  const bestGearBtn = document.getElementById("equip-best-gear-btn");
  const bestPowersBtn = document.getElementById("equip-best-powers-btn");
  const recycleAllBtn = document.getElementById("recycle-all-btn");

  if (filterSelect) {
    filterSelect.addEventListener("change", () =>
      renderizarInventario({ onChange }),
    );
  }

  if (bestGearBtn) {
    bestGearBtn.addEventListener("click", () => {
      equiparMelhoresEquipamentos(gameState);
      showToast("Melhores equipamentos equipados!", "success");
      renderizarInventario({ onChange });
      if (onChange) onChange();
    });
  }

  if (bestPowersBtn) {
    bestPowersBtn.addEventListener("click", () => {
      equiparMelhoresPoderes(gameState);
      showToast("Melhores poderes equipados!", "success");
      renderizarInventario({ onChange });
      if (onChange) onChange();
    });
  }

  if (recycleAllBtn) {
    recycleAllBtn.addEventListener("click", () => {
      const res = reciclarTodasSobras(gameState);
      if (res.qtd === 0) {
        playSound("error");
        showToast("Não há equipamentos sobrando para reciclar.", "info");
      } else {
        showToast(
          `${res.qtd} equipamento(s) reciclado(s) por +${res.diamantes} Diamantes!`,
          "success",
        );
        renderizarInventario({ onChange });
        if (onChange) onChange();
      }
    });
  }
}
