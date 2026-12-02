import { gameState, salvarJogo } from "../state.js";
import { playSound } from "./audio.js";
import { ganharXP } from "./clicker.js";
import { formatNumber } from "../ui/format.js";
import { showToast } from "../ui/toast.js";

const QUEST_TRACKS = [
  {
    id: "clicks",
    nome: "Canalizador Veloz",
    descFn: (obj) => `Dê ${formatNumber(obj)} cliques no mago.`,
    progressoFn: (s) => s.stats.totalClicks,
    objetivoFn: (tier) => Math.floor(50 * Math.pow(3.2, tier)),
    recompensaFn: (tier) => ({
      diamantes: Math.floor(8 + tier * 7),
      xp: Math.floor(50 * Math.pow(1.9, tier)),
    }),
  },
  {
    id: "mana",
    nome: "Acumulador Arcano",
    descFn: (obj) => `Acumule ${formatNumber(obj)} Mana no total.`,
    progressoFn: (s) => s.manaTotalAcumulada,
    objetivoFn: (tier) => Math.floor(1000 * Math.pow(8, tier)),
    recompensaFn: (tier) => ({
      diamantes: Math.floor(10 + tier * 9),
      xp: Math.floor(90 * Math.pow(2.0, tier)),
    }),
  },
  {
    id: "monstros",
    nome: "Caçador de Masmorras",
    descFn: (obj) => `Derrote ${formatNumber(obj)} monstros em aventuras.`,
    progressoFn: (s) => s.stats.monstrosDerrotados,
    objetivoFn: (tier) => Math.floor(5 * Math.pow(2.5, tier)),
    recompensaFn: (tier) => ({
      diamantes: Math.floor(12 + tier * 10),
      xp: Math.floor(120 * Math.pow(2.1, tier)),
    }),
  },
  {
    id: "chefes",
    nome: "Matador de Chefes",
    descFn: (obj) => `Derrote ${formatNumber(obj)} chefes de masmorra.`,
    progressoFn: (s) => s.stats.chefesDerrotados,
    objetivoFn: (tier) => Math.max(1, Math.floor(Math.pow(2, tier))),
    recompensaFn: (tier) => ({
      diamantes: Math.floor(25 + tier * 20),
      xp: Math.floor(300 * Math.pow(2.2, tier)),
    }),
  },
  {
    id: "caixas",
    nome: "Colecionador de Relíquias",
    descFn: (obj) => `Abra ${formatNumber(obj)} caixas elementais.`,
    progressoFn: (s) => s.stats.caixasAbertas,
    objetivoFn: (tier) => Math.floor(3 * Math.pow(2.2, tier)),
    recompensaFn: (tier) => ({
      diamantes: Math.floor(12 + tier * 8),
      xp: Math.floor(100 * Math.pow(1.9, tier)),
    }),
  },
  {
    id: "fusoes",
    nome: "Mestre da Alquimia",
    descFn: (obj) => `Realize ${formatNumber(obj)} fusões de poderes.`,
    progressoFn: (s) => s.stats.fusoesFeitas,
    objetivoFn: (tier) => Math.max(1, Math.floor(Math.pow(2.2, tier))),
    recompensaFn: (tier) => ({
      diamantes: Math.floor(18 + tier * 14),
      xp: Math.floor(180 * Math.pow(2.0, tier)),
    }),
  },
];

export function obterQuestsAtuais(state = gameState) {
  return QUEST_TRACKS.map((track) => {
    const tier = state.questTiers[track.id] || 0;
    const objetivo = track.objetivoFn(tier);
    const progresso = Math.min(objetivo, track.progressoFn(state));
    const recompensas = track.recompensaFn(tier);
    return {
      id: track.id,
      tier: tier + 1,
      nome: track.nome,
      desc: track.descFn(objetivo),
      objetivo,
      progresso,
      recompensas,
      pronta: progresso >= objetivo,
    };
  });
}

export function contarQuestsProntas(state = gameState) {
  return obterQuestsAtuais(state).filter((q) => q.pronta).length;
}

export function resgatarQuest(trackId, state = gameState, callbacks = {}) {
  const atual = obterQuestsAtuais(state).find((q) => q.id === trackId);
  if (!atual || !atual.pronta) return false;

  state.diamantes += atual.recompensas.diamantes;
  state.questTiers[trackId] = (state.questTiers[trackId] || 0) + 1;

  ganharXP(atual.recompensas.xp, {
    state,
    onLevelUp: callbacks.onLevelUp,
  });

  playSound("upgrade");
  showToast(
    `Quest concluída! +${atual.recompensas.diamantes} Diamantes e +${formatNumber(atual.recompensas.xp)} XP`,
    "success",
  );
  salvarJogo(state);
  return true;
}

export function renderizarQuests(callbacks = {}) {
  const container = document.getElementById("quests-container");
  if (!container) return;

  const lista = obterQuestsAtuais(gameState);
  // Mostra quests prontas primeiro
  lista.sort((a, b) => Number(b.pronta) - Number(a.pronta));

  container.innerHTML = "";
  lista.forEach((q) => {
    const pct = Math.min(100, (q.progresso / Math.max(1, q.objetivo)) * 100);
    const card = document.createElement("div");
    card.className = `quest-card ${q.pronta ? "ready" : ""}`;
    card.innerHTML = `
      <h4>
        <span>${q.nome}</span>
        <span>Nv ${q.tier}</span>
      </h4>
      <p>${q.desc}</p>
      <p style="color: #00e5ff;">+${q.recompensas.diamantes} Diamantes · +${formatNumber(q.recompensas.xp)} XP</p>
      <div class="progress">
        <div class="progress-fill" style="width: ${pct}%"></div>
      </div>
      <p style="text-align: right;">${formatNumber(q.progresso)} / ${formatNumber(q.objetivo)}</p>
      <button class="quest-btn" ${q.pronta ? "" : "disabled"}>
        ${q.pronta ? "Resgatar Recompensa" : "Em Progresso"}
      </button>
    `;

    const btn = card.querySelector(".quest-btn");
    if (btn && q.pronta) {
      btn.addEventListener("click", () => {
        if (resgatarQuest(q.id, gameState, callbacks)) {
          renderizarQuests(callbacks);
          if (callbacks.onChange) callbacks.onChange();
        }
      });
    }

    container.appendChild(card);
  });
}
