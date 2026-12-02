import { ELEMENTOS, obterPassivaElemento } from "./data/elements.js";
import { equipamentosDB, poderesDB, raridades } from "./data/items.js";
import { UPGRADE_DEFS, PRESTIGE_UPGRADE_DEFS } from "./data/upgrades.js";

export const SAVE_KEY = "magosSave";
export const CURRENT_SAVE_VERSION = 2;
export const MAX_OFFLINE_SECONDS = 8 * 3600; // 8 horas
export const OFFLINE_EFFICIENCY = 0.75; // 75% da produção passiva

export function createInitialPrestigeUpgrades() {
  return Object.fromEntries(PRESTIGE_UPGRADE_DEFS.map((u) => [u.id, 0]));
}

export function createInitialBattleState() {
  return {
    ativo: false,
    aventuraAtual: null,
    monstroAtual: null,
    xMago: 100,
    xMonstro: 300,
    animacaoMagoAtacando: 0,
    animacaoMagoMovendo: false,
    particulasDano: [],
    projeteis: [],
    turnoJogador: true,
    monstroMorrendo: false,
    aguardandoEscolhaPosChefe: false,
    autoBatalha: false,
    hpMago: 100,
    maxHpMago: 100,
    escudoMago: 0,
    esquivaMago: 0,
    salaAtual: 1,
    andarEscalado: 0,
    salaTipo: "monstro", // 'monstro' | 'evento' | 'boss' | 'pos_boss'
    opcoesEvento: [],
    cooldowns: {}, // { poderId: turnosRestantes }
    buffs: {
      tiroDuplo: false,
      furiaBonus: 0,
    },
    logMsg: "",
  };
}

export function createInitialState() {
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    mana: 0,
    manaTotalAcumulada: 0,
    manaPorCliqueBase: 1,
    manaPassivaBase: 0,
    multiplicadorPrestige: 1,
    rebirthCount: 0,
    essenciasPrestige: 0,
    prestigeUpgrades: createInitialPrestigeUpgrades(),
    elementoSelecionado: null,
    level: 1,
    xp: 0,
    xpMax: 100,
    diamantes: 0,
    upgradeNiveis: UPGRADE_DEFS.map(() => 0),
    buyAmount: 1,
    stats: {
      totalClicks: 0,
      monstrosDerrotados: 0,
      chefesDerrotados: 0,
      caixasAbertas: 0,
      fusoesFeitas: 0,
      itensReciclados: 0,
    },
    questTiers: {
      clicks: 0,
      mana: 0,
      monstros: 0,
      chefes: 0,
      caixas: 0,
      fusoes: 0,
    },
    inventario: ["chapeu_basico", "roupa_basica", "cajado_madeira"],
    equipamentosEquipados: {
      hat: "chapeu_basico",
      robe: "roupa_basica",
      staff: "cajado_madeira",
    },
    poderesInventario: [],
    poderesTemporarios: [],
    poderesEquipados: [null, null, null, null],
    settings: {
      sfxVolume: 0.6,
      muted: false,
      voiceEnabled: true,
    },
    lastSavedAt: Date.now(),

    // Estado em memória (não salvo)
    runtime: {
      lastTime: 0,
      magoScale: 1,
      pulsoMago: 0,
      comboValor: 0, // 0 a 100
      comboDecayTimer: 0,
      particulas: [],
      floatingTexts: [],
      estadoAnimacaoCaixa: {
        ativa: false,
        tempoAtual: 0,
        tempoMax: 2200,
        fase: 0, // 0 = tremendo, 1 = aberto/revelado
        material: "",
        caixaIndex: 0,
        itemSorteado: null,
        raridadeGanha: "",
        isPoder: false,
        itemEntregue: false,
      },
      batalha: createInitialBattleState(),
    },
  };
}

export const gameState = createInitialState();

// === Cálculos Derivados (funções puras para fácil testabilidade) ===

export function recalcularBaseDeUpgrades(state) {
  let click = 1;
  let passiva = 0;
  UPGRADE_DEFS.forEach((def, idx) => {
    const nivel = state.upgradeNiveis[idx] || 0;
    click += def.clickAdd * nivel;
    passiva += def.passivaAdd * nivel;
  });
  state.manaPorCliqueBase = click;
  state.manaPassivaBase = passiva;
}

export function calcularStatsEquipamentos(state) {
  let bonusClick = 0;
  let bonusPassiva = 0;
  let bonusDano = 0;
  let bonusHp = 0;
  let bonusDefesa = 0;

  Object.values(state.equipamentosEquipados).forEach((eqId) => {
    const eq = equipamentosDB[eqId];
    if (eq && eq.stats) {
      const mult = raridades[eq.raridade]?.multi || 1;
      if (eq.stats.click) bonusClick += eq.stats.click * mult;
      if (eq.stats.passiva) bonusPassiva += eq.stats.passiva * mult;
      if (eq.stats.dano) bonusDano += eq.stats.dano * mult;
      if (eq.stats.hp) bonusHp += eq.stats.hp;
      if (eq.stats.defesa) bonusDefesa += eq.stats.defesa;
    }
  });

  return { bonusClick, bonusPassiva, bonusDano, bonusHp, bonusDefesa };
}

export function calcularBonusPrestige(state) {
  const pu = state.prestigeUpgrades || {};
  return {
    manaMult: 1 + (pu.maestria_mana || 0) * 0.4,
    clickMult: 1 + (pu.forca_clique || 0) * 0.5,
    critChanceBonus: (pu.forca_clique || 0) * 0.05,
    hpMult: 1 + (pu.vitalidade_eterna || 0) * 0.3,
    danoMult: 1 + (pu.vitalidade_eterna || 0) * 0.2,
    luckMult: 1 + (pu.sorte_cosmica || 0) * 0.2,
    recycleMult: 1 + (pu.sorte_cosmica || 0) * 0.15,
    xpMult: 1 + (pu.sabedoria_arcana || 0) * 0.35,
    startMana: (pu.memoria_estelar || 0) * 5000,
    startDiamonds: (pu.memoria_estelar || 0) * 15,
  };
}

export function calcularMultiplicadorCombo(state) {
  const combo = state.runtime?.comboValor || 0;
  return 1 + (combo / 100) * 2; // 1.0x até 3.0x
}

export function calcularManaPorClique(state, incluirCombo = true) {
  const statsEq = calcularStatsEquipamentos(state);
  const passivaEl = obterPassivaElemento(state.elementoSelecionado);
  const bonusP = calcularBonusPrestige(state);
  const comboMult = incluirCombo ? calcularMultiplicadorCombo(state) : 1;

  const base = state.manaPorCliqueBase + statsEq.bonusClick;
  return (
    base *
    state.multiplicadorPrestige *
    bonusP.manaMult *
    bonusP.clickMult *
    (passivaEl.clickManaMult || 1) *
    comboMult
  );
}

export function calcularManaPorSegundo(state) {
  const statsEq = calcularStatsEquipamentos(state);
  const passivaEl = obterPassivaElemento(state.elementoSelecionado);
  const bonusP = calcularBonusPrestige(state);

  const base = state.manaPassivaBase + statsEq.bonusPassiva;
  return (
    base *
    state.multiplicadorPrestige *
    bonusP.manaMult *
    (passivaEl.passiveManaMult || 1)
  );
}

export function calcularStatsBatalhaMago(state) {
  const statsEq = calcularStatsEquipamentos(state);
  const passivaEl = obterPassivaElemento(state.elementoSelecionado);
  const bonusP = calcularBonusPrestige(state);

  const baseHp = 100 + (state.level - 1) * 35 + statsEq.bonusHp;
  const maxHp = Math.floor(baseHp * (passivaEl.maxHpMult || 1) * bonusP.hpMult);

  const critChance = Math.min(
    0.75,
    0.08 + (passivaEl.critChance || 0) + bonusP.critChanceBonus,
  );
  const critMult = 1.6 + (passivaEl.critDamageBonus || 0);

  return {
    maxHp,
    defesa: statsEq.bonusDefesa,
    danoEquip: statsEq.bonusDano,
    danoMult: bonusP.danoMult,
    critChance,
    critMult,
    doubleStrikeChance: passivaEl.doubleStrikeChance || 0,
    damageReduction: passivaEl.damageReduction || 0,
    healOnRoomPct: passivaEl.healOnRoomPct || 0,
  };
}

export function calcularCustoRenascer(state) {
  return 1e9 * Math.pow(10, state.rebirthCount || 0);
}

export function calcularEssenciasAoRenascer(state) {
  const custo = calcularCustoRenascer(state);
  if (state.mana < custo) return 0;
  const extra = Math.floor(Math.log10(Math.max(1, state.mana / custo)) * 3);
  return Math.max(1, 2 + (state.rebirthCount || 0) + extra);
}

// === Persistência, Migração e Progresso Offline ===

export function migrateSaveData(raw) {
  const fresh = createInitialState();
  if (!raw || typeof raw !== "object") return fresh;

  fresh.mana = Number.isFinite(raw.mana) ? Math.max(0, raw.mana) : 0;
  fresh.manaTotalAcumulada = Number.isFinite(raw.manaTotalAcumulada)
    ? Math.max(fresh.mana, raw.manaTotalAcumulada)
    : fresh.mana;
  fresh.multiplicadorPrestige =
    Number.isFinite(raw.multiplicadorPrestige) && raw.multiplicadorPrestige >= 1
      ? raw.multiplicadorPrestige
      : 1;
  fresh.rebirthCount = Number.isFinite(raw.rebirthCount)
    ? Math.max(0, Math.floor(raw.rebirthCount))
    : Math.max(0, Math.round(Math.log(fresh.multiplicadorPrestige) / Math.log(3)));
  fresh.essenciasPrestige = Number.isFinite(raw.essenciasPrestige)
    ? Math.max(0, Math.floor(raw.essenciasPrestige))
    : 0;

  if (raw.prestigeUpgrades && typeof raw.prestigeUpgrades === "object") {
    for (const def of PRESTIGE_UPGRADE_DEFS) {
      const val = raw.prestigeUpgrades[def.id];
      if (Number.isFinite(val)) {
        fresh.prestigeUpgrades[def.id] = Math.min(
          def.maxNivel,
          Math.max(0, Math.floor(val)),
        );
      }
    }
  }

  fresh.level =
    Number.isFinite(raw.level) && raw.level >= 1 ? Math.floor(raw.level) : 1;
  fresh.xp = Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0;
  fresh.xpMax =
    Number.isFinite(raw.xpMax) && raw.xpMax >= 100 ? Math.floor(raw.xpMax) : 100;
  fresh.diamantes = Number.isFinite(raw.diamantes)
    ? Math.max(0, Math.floor(raw.diamantes))
    : 0;

  // Upgrades (suporta array antigo `upgrades` ou novo `upgradeNiveis`)
  const rawUpgrades = Array.isArray(raw.upgradeNiveis)
    ? raw.upgradeNiveis
    : Array.isArray(raw.upgrades)
      ? raw.upgrades
      : [];
  fresh.upgradeNiveis = UPGRADE_DEFS.map((_, idx) => {
    const val = rawUpgrades[idx];
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  });
  recalcularBaseDeUpgrades(fresh);

  // Stats
  if (raw.stats && typeof raw.stats === "object") {
    for (const key of Object.keys(fresh.stats)) {
      if (Number.isFinite(raw.stats[key])) {
        fresh.stats[key] = Math.max(0, Math.floor(raw.stats[key]));
      }
    }
  } else if (Number.isFinite(raw.totalClicks)) {
    fresh.stats.totalClicks = Math.max(0, Math.floor(raw.totalClicks));
  }

  // Quest tiers (migração de quests antigas q1/q2/q3)
  if (raw.questTiers && typeof raw.questTiers === "object") {
    for (const key of Object.keys(fresh.questTiers)) {
      if (Number.isFinite(raw.questTiers[key])) {
        fresh.questTiers[key] = Math.max(0, Math.floor(raw.questTiers[key]));
      }
    }
  } else if (Array.isArray(raw.quests)) {
    const clicksDone =
      (raw.quests[0]?.completada ? 1 : 0) + (raw.quests[2]?.completada ? 1 : 0);
    const manaDone = raw.quests[1]?.completada ? 1 : 0;
    fresh.questTiers.clicks = clicksDone;
    fresh.questTiers.mana = manaDone;
  }

  // Inventário de equipamentos
  if (Array.isArray(raw.inventario)) {
    const validos = raw.inventario.filter((id) => Boolean(equipamentosDB[id]));
    if (validos.length > 0) fresh.inventario = validos;
  }

  // Equipamentos equipados (corrige bug legado do manto_arcano em slot "epico")
  if (raw.equipamentosEquipados && typeof raw.equipamentosEquipados === "object") {
    const eqs = { ...raw.equipamentosEquipados };
    if (eqs.epico && equipamentosDB[eqs.epico]) {
      eqs.robe = eqs.epico;
    }
    fresh.equipamentosEquipados = {
      hat: equipamentosDB[eqs.hat]?.tipo === "hat" ? eqs.hat : null,
      robe: equipamentosDB[eqs.robe]?.tipo === "robe" ? eqs.robe : null,
      staff: equipamentosDB[eqs.staff]?.tipo === "staff" ? eqs.staff : null,
    };
  }

  // Poderes (remove eventuais poderes temporários que não deveriam persistir)
  if (Array.isArray(raw.poderesInventario)) {
    fresh.poderesInventario = raw.poderesInventario.filter((id) =>
      Boolean(poderesDB[id]),
    );
  }
  if (Array.isArray(raw.poderesEquipados)) {
    fresh.poderesEquipados = [0, 1, 2, 3].map((i) => {
      const id = raw.poderesEquipados[i];
      return id && poderesDB[id] ? id : null;
    });
  }

  // Elemento
  if (raw.elementoSelecionado && ELEMENTOS[raw.elementoSelecionado]) {
    fresh.elementoSelecionado = raw.elementoSelecionado;
  }

  // Configurações
  if (raw.settings && typeof raw.settings === "object") {
    if (Number.isFinite(raw.settings.sfxVolume)) {
      fresh.settings.sfxVolume = Math.min(1, Math.max(0, raw.settings.sfxVolume));
    }
    if (typeof raw.settings.muted === "boolean") {
      fresh.settings.muted = raw.settings.muted;
    }
    if (typeof raw.settings.voiceEnabled === "boolean") {
      fresh.settings.voiceEnabled = raw.settings.voiceEnabled;
    }
  }

  if (raw.buyAmount === 1 || raw.buyAmount === 10 || raw.buyAmount === "max") {
    fresh.buyAmount = raw.buyAmount;
  }

  fresh.lastSavedAt = Number.isFinite(raw.lastSavedAt)
    ? raw.lastSavedAt
    : Date.now();
  fresh.saveVersion = CURRENT_SAVE_VERSION;
  return fresh;
}

export function serializeSave(state) {
  // Remove poderes temporários da aventura antes de salvar
  const poderesSemTemp = [...state.poderesInventario];
  for (const tempId of state.poderesTemporarios) {
    const idx = poderesSemTemp.indexOf(tempId);
    if (idx !== -1) poderesSemTemp.splice(idx, 1);
  }
  const equipadosSemTemp = state.poderesEquipados.map((pid) =>
    pid && state.poderesTemporarios.includes(pid) ? null : pid,
  );

  return {
    saveVersion: CURRENT_SAVE_VERSION,
    mana: state.mana,
    manaTotalAcumulada: state.manaTotalAcumulada,
    multiplicadorPrestige: state.multiplicadorPrestige,
    rebirthCount: state.rebirthCount,
    essenciasPrestige: state.essenciasPrestige,
    prestigeUpgrades: state.prestigeUpgrades,
    elementoSelecionado: state.elementoSelecionado,
    level: state.level,
    xp: state.xp,
    xpMax: state.xpMax,
    diamantes: state.diamantes,
    upgradeNiveis: state.upgradeNiveis,
    buyAmount: state.buyAmount,
    stats: state.stats,
    questTiers: state.questTiers,
    inventario: state.inventario,
    equipamentosEquipados: state.equipamentosEquipados,
    poderesInventario: poderesSemTemp,
    poderesEquipados: equipadosSemTemp,
    settings: state.settings,
    lastSavedAt: Date.now(),
  };
}

export function salvarJogo(state = gameState) {
  if (!state.elementoSelecionado) return false;
  if (typeof localStorage === "undefined") return false;
  try {
    const payload = serializeSave(state);
    state.lastSavedAt = payload.lastSavedAt;
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.error("Erro ao salvar jogo:", err);
    return false;
  }
}

export function calcularProgressoOffline(state, nowMs = Date.now()) {
  if (!state.elementoSelecionado || !state.lastSavedAt) {
    return { segundos: 0, manaGanha: 0 };
  }
  const diffSec = Math.floor((nowMs - state.lastSavedAt) / 1000);
  if (diffSec < 15) return { segundos: 0, manaGanha: 0 };

  const clampedSec = Math.min(diffSec, MAX_OFFLINE_SECONDS);
  const mps = calcularManaPorSegundo(state);
  const manaGanha = Math.floor(mps * clampedSec * OFFLINE_EFFICIENCY);
  return { segundos: clampedSec, manaGanha };
}

export function applyStateInto(target, loaded) {
  const runtime = target.runtime;
  Object.assign(target, loaded);
  target.runtime = runtime;
}

export function carregarJogo(state = gameState) {
  if (typeof localStorage === "undefined") return { loaded: false, offline: null };
  const rawStr = localStorage.getItem(SAVE_KEY);
  if (!rawStr) return { loaded: false, offline: null };
  try {
    const raw = JSON.parse(rawStr);
    const migrated = migrateSaveData(raw);
    applyStateInto(state, migrated);
    const offline = calcularProgressoOffline(state, Date.now());
    if (offline.manaGanha > 0) {
      state.mana += offline.manaGanha;
      state.manaTotalAcumulada += offline.manaGanha;
    }
    state.lastSavedAt = Date.now();
    return {
      loaded: Boolean(state.elementoSelecionado),
      offline: offline.manaGanha > 0 ? offline : null,
    };
  } catch (err) {
    console.error("Erro ao carregar save:", err);
    return { loaded: false, offline: null };
  }
}

export function exportSaveString(state = gameState) {
  const json = JSON.stringify(serializeSave(state));
  if (typeof Buffer !== "undefined") {
    return Buffer.from(json, "utf8").toString("base64");
  }
  return btoa(unescape(encodeURIComponent(json)));
}

export function importSaveString(encoded) {
  if (!encoded || typeof encoded !== "string") {
    throw new Error("Código de save vazio ou inválido.");
  }
  const clean = encoded.trim();
  let jsonStr;
  if (typeof Buffer !== "undefined") {
    jsonStr = Buffer.from(clean, "base64").toString("utf8");
  } else {
    jsonStr = decodeURIComponent(escape(atob(clean)));
  }
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== "object" || !parsed.elementoSelecionado) {
    throw new Error("Save inválido: elemento não encontrado.");
  }
  return migrateSaveData(parsed);
}
