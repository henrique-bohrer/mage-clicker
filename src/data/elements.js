export const ELEMENTOS = {
  fogo: {
    id: "fogo",
    nome: "Fogo",
    cor: "#ff4500",
    tituloPassiva: "Chama Crítica",
    descPassiva: "+15% chance de crítico e +20% dano crítico em cliques e batalhas.",
    efeitoBatalhaDesc: "Chance de Queimadura (dano contínuo por 2 turnos).",
    passiva: {
      critChance: 0.15,
      critDamageBonus: 0.2,
    },
  },
  agua: {
    id: "agua",
    nome: "Água",
    cor: "#1e90ff",
    tituloPassiva: "Fluxo Vital",
    descPassiva: "+25% Mana passiva e recupera 8% do HP máximo ao vencer cada sala.",
    efeitoBatalhaDesc: "Cura parte do seu HP ao acertar o inimigo.",
    passiva: {
      passiveManaMult: 1.25,
      healOnRoomPct: 0.08,
    },
  },
  ar: {
    id: "ar",
    nome: "Ar",
    cor: "#00fa9a",
    tituloPassiva: "Rajada Veloz",
    descPassiva: "+20% Mana por clique e a barra de combo carrega 40% mais rápido.",
    efeitoBatalhaDesc: "+25% crítico no ataque e 25% de esquiva no próximo golpe.",
    passiva: {
      clickManaMult: 1.2,
      comboChargeMult: 1.4,
    },
  },
  eletricidade: {
    id: "eletricidade",
    nome: "Eletricidade",
    cor: "#ffd700",
    tituloPassiva: "Sobrecarga",
    descPassiva: "15% de chance de disparar clique ou ataque duplo instantâneo.",
    efeitoBatalhaDesc: "Chance de Atordoar o monstro por 1 turno.",
    passiva: {
      doubleStrikeChance: 0.15,
    },
  },
  terra: {
    id: "terra",
    nome: "Terra",
    cor: "#a0522d",
    tituloPassiva: "Bastião Rochoso",
    descPassiva: "+35% HP máximo e -15% dano recebido em batalhas.",
    efeitoBatalhaDesc: "Concede Escudo temporário que absorve dano.",
    passiva: {
      maxHpMult: 1.35,
      damageReduction: 0.15,
    },
  },
  luz: {
    id: "luz",
    nome: "Luz",
    cor: "#fff4b8",
    tituloPassiva: "Bênção Astral",
    descPassiva: "+25% XP ganho e +20% de sorte para raridades altas em caixas.",
    efeitoBatalhaDesc: "+35% dano contra Chefes e leve regeneração.",
    passiva: {
      xpMult: 1.25,
      lootLuckMult: 1.2,
    },
  },
};

export const ELEMENTOS_LISTA = Object.values(ELEMENTOS);

export const coresElemento = Object.fromEntries(
  ELEMENTOS_LISTA.map((el) => [el.id, el.cor]),
);

export function obterPassivaElemento(elementoId) {
  return ELEMENTOS[elementoId]?.passiva || {};
}
