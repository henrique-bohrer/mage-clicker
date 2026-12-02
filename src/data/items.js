export const ORDEM_RARIDADES = [
  "comum",
  "incomum",
  "raro",
  "epico",
  "lendario",
  "mitico",
];

export const raridades = {
  comum: {
    nome: "Comum",
    cor: "#aaaaaa",
    chance: 68.0,
    multi: 1,
    rank: 1,
    valorReciclagem: 2,
  },
  incomum: {
    nome: "Incomum",
    cor: "#00ff66",
    chance: 18.5,
    multi: 2,
    rank: 2,
    valorReciclagem: 6,
  },
  raro: {
    nome: "Raro",
    cor: "#1e90ff",
    chance: 8.5,
    multi: 5,
    rank: 3,
    valorReciclagem: 18,
  },
  epico: {
    nome: "Épico",
    cor: "#bf40ff",
    chance: 3.5,
    multi: 12,
    rank: 4,
    valorReciclagem: 45,
  },
  lendario: {
    nome: "Lendário",
    cor: "#ffcc00",
    chance: 1.2,
    multi: 30,
    rank: 5,
    valorReciclagem: 120,
  },
  mitico: {
    nome: "Mítico",
    cor: "#ff3344",
    chance: 0.3,
    multi: 100,
    rank: 6,
    valorReciclagem: 350,
  },
};

export function obterProximaRaridade(atual) {
  const idx = ORDEM_RARIDADES.indexOf(atual);
  if (idx !== -1 && idx < ORDEM_RARIDADES.length - 1) {
    return ORDEM_RARIDADES[idx + 1];
  }
  return null;
}

// Catálogo completo de equipamentos (6 raridades x 3 slots = 18 itens)
// Nota: click, passiva e dano multiplicam por raridades[raridade].multi;
// hp e defesa são valores diretos balanceados para o combate tático.
export const equipamentosDB = {
  // === CHAPÉUS (hat) ===
  chapeu_basico: {
    id: "chapeu_basico",
    nome: "Chapéu Básico",
    tipo: "hat",
    raridade: "comum",
    stats: { click: 1, hp: 25, defesa: 1 },
  },
  chapeu_pontudo: {
    id: "chapeu_pontudo",
    nome: "Chapéu Pontudo",
    tipo: "hat",
    raridade: "incomum",
    stats: { click: 2, passiva: 1, hp: 60, defesa: 3 },
  },
  chapeu_estelar: {
    id: "chapeu_estelar",
    nome: "Chapéu Estelar",
    tipo: "hat",
    raridade: "raro",
    stats: { click: 6, passiva: 4, hp: 150, defesa: 7 },
  },
  capuz_sombrio: {
    id: "capuz_sombrio",
    nome: "Capuz Sombrio",
    tipo: "hat",
    raridade: "epico",
    stats: { click: 16, passiva: 12, hp: 350, defesa: 15 },
  },
  diadema_arcano: {
    id: "diadema_arcano",
    nome: "Diadema Arcano",
    tipo: "hat",
    raridade: "lendario",
    stats: { click: 35, passiva: 30, hp: 800, defesa: 30 },
  },
  coroa_rei: {
    id: "coroa_rei",
    nome: "Coroa do Rei",
    tipo: "hat",
    raridade: "mitico",
    stats: { click: 60, passiva: 60, hp: 1800, defesa: 60 },
  },

  // === MANTOS / ROUPAS (robe) ===
  roupa_basica: {
    id: "roupa_basica",
    nome: "Roupão Básico",
    tipo: "robe",
    raridade: "comum",
    stats: { passiva: 1, hp: 40, defesa: 2 },
  },
  tunica_aprendiz: {
    id: "tunica_aprendiz",
    nome: "Túnica do Adepto",
    tipo: "robe",
    raridade: "incomum",
    stats: { passiva: 3, hp: 100, defesa: 5 },
  },
  shorts_hipster: {
    id: "shorts_hipster",
    nome: "Shorts Hipster",
    tipo: "robe",
    raridade: "raro",
    stats: { click: 5, passiva: 4, hp: 240, defesa: 12 },
  },
  manto_arcano: {
    id: "manto_arcano",
    nome: "Manto Arcano",
    tipo: "robe", // Corrigido: era "epico"
    raridade: "epico",
    stats: { click: 20, passiva: 20, hp: 550, defesa: 25 },
  },
  vestes_fenix: {
    id: "vestes_fenix",
    nome: "Vestes da Fênix",
    tipo: "robe",
    raridade: "lendario",
    stats: { click: 40, passiva: 45, hp: 1200, defesa: 50 },
  },
  armadura_cosmica: {
    id: "armadura_cosmica",
    nome: "Manto Cósmico",
    tipo: "robe",
    raridade: "mitico",
    stats: { click: 75, passiva: 90, hp: 2600, defesa: 95 },
  },

  // === CAJADOS (staff) ===
  cajado_madeira: {
    id: "cajado_madeira",
    nome: "Graveto",
    tipo: "staff",
    raridade: "comum",
    stats: { dano: 2, click: 1, hp: 10 },
  },
  cajado_carvalho: {
    id: "cajado_carvalho",
    nome: "Cajado de Carvalho",
    tipo: "staff",
    raridade: "incomum",
    stats: { dano: 5, click: 3, hp: 25, defesa: 1 },
  },
  cajado_runico: {
    id: "cajado_runico",
    nome: "Cajado Rúnico",
    tipo: "staff",
    raridade: "raro",
    stats: { dano: 10, click: 8, passiva: 5, hp: 60, defesa: 3 },
  },
  cajado_obsidiana: {
    id: "cajado_obsidiana",
    nome: "Cajado de Obsidiana",
    tipo: "staff",
    raridade: "epico",
    stats: { dano: 18, click: 18, passiva: 12, hp: 140, defesa: 7 },
  },
  cajado_cristal: {
    id: "cajado_cristal",
    nome: "Cajado de Cristal",
    tipo: "staff",
    raridade: "lendario",
    stats: { dano: 28, click: 30, passiva: 25, hp: 320, defesa: 16 },
  },
  cetro_eternidade: {
    id: "cetro_eternidade",
    nome: "Cetro da Eternidade",
    tipo: "staff",
    raridade: "mitico",
    stats: { dano: 55, click: 70, passiva: 55, hp: 700, defesa: 30 },
  },
};

function criarPoderesElemento(elemento, nomesPorRaridade) {
  const danoBase = {
    comum: 5,
    incomum: 15,
    raro: 40,
    epico: 100,
    lendario: 250,
    mitico: 600,
  };
  const cooldownPorRaridade = {
    comum: 0,
    incomum: 0,
    raro: 1,
    epico: 1,
    lendario: 2,
    mitico: 2,
  };

  const result = {};
  for (const rar of ORDEM_RARIDADES) {
    const id = `${elemento}_${rar}`;
    const rank = raridades[rar].rank;
    let efeito = null;

    if (elemento === "fogo") {
      efeito = { tipo: "queimadura", chance: 0.4 + rank * 0.05, turnos: 2, pctDano: 0.25 };
    } else if (elemento === "agua") {
      efeito = { tipo: "cura", pctHp: 0.08 + rank * 0.02 };
    } else if (elemento === "ar") {
      efeito = { tipo: "esquiva", chanceCritExtra: 0.25, chanceEsquiva: 0.25 };
    } else if (elemento === "eletricidade") {
      efeito = { tipo: "atordoar", chance: 0.22 + rank * 0.04 };
    } else if (elemento === "terra") {
      efeito = { tipo: "escudo", pctHp: 0.12 + rank * 0.03 };
    } else if (elemento === "luz") {
      efeito = { tipo: "sagrado", bonusBossPct: 0.35, curaPct: 0.05 };
    }

    result[id] = {
      id,
      nome: nomesPorRaridade[rar],
      tipo: "poder",
      raridade: rar,
      elemento,
      cooldown: cooldownPorRaridade[rar],
      efeito,
      stats: { dano: danoBase[rar] },
    };
  }
  return result;
}

export const poderesDB = {
  ...criarPoderesElemento("fogo", {
    comum: "Bola de Fogo",
    incomum: "Explosão Solar",
    raro: "Tempestade Ígnea",
    epico: "Inferno",
    lendario: "Chuva de Meteoros",
    mitico: "Supernova",
  }),
  ...criarPoderesElemento("agua", {
    comum: "Rajada de Água",
    incomum: "Tsunami",
    raro: "Gêiser Mágico",
    epico: "Maremoto",
    lendario: "Fúria dos Oceanos",
    mitico: "Dilúvio Ancestral",
  }),
  ...criarPoderesElemento("ar", {
    comum: "Sopro de Vento",
    incomum: "Lâmina de Vento",
    raro: "Tornado",
    epico: "Furacão",
    lendario: "Ciclone Divino",
    mitico: "Ira dos Céus",
  }),
  ...criarPoderesElemento("eletricidade", {
    comum: "Choque",
    incomum: "Raio",
    raro: "Relâmpago",
    epico: "Tempestade Elétrica",
    lendario: "Trovão Ancestral",
    mitico: "Cólera de Zeus",
  }),
  ...criarPoderesElemento("terra", {
    comum: "Pedrada",
    incomum: "Terremoto",
    raro: "Deslizamento",
    epico: "Esmagamento",
    lendario: "Fúria Tectônica",
    mitico: "Cataclisma",
  }),
  ...criarPoderesElemento("luz", {
    comum: "Clarão",
    incomum: "Raio Solar",
    raro: "Lança de Luz",
    epico: "Julgamento",
    lendario: "Esplendor Divino",
    mitico: "Gênesis",
  }),
};

export const caixas = [
  {
    id: "c1",
    nome: "Caixa de Madeira",
    custo: 10,
    cor: "#b87333",
    material: "madeira",
    luckMult: 1.0,
    desc: "Equipamento ou poder aleatório com chances padrão.",
  },
  {
    id: "c2",
    nome: "Caixa de Ferro",
    custo: 50,
    cor: "#c0c8d0",
    material: "ferro",
    luckMult: 1.75,
    desc: "Maiores chances de itens Raros e Épicos.",
  },
  {
    id: "c3",
    nome: "Caixa Mágica",
    custo: 200,
    cor: "#dda0dd",
    material: "magica",
    luckMult: 3.0,
    desc: "Altas chances de Lendários e Míticos!",
  },
];
