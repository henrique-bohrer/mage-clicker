import {
  gameState,
  calcularStatsBatalhaMago,
  createInitialBattleState,
  salvarJogo,
} from "../state.js";
import { dungeons } from "../data/dungeons.js";
import { poderesDB, raridades, caixas } from "../data/items.js";
import { ELEMENTOS, coresElemento } from "../data/elements.js";
import { monsterSprites } from "../data/sprites.js";
import { playSound, playVoiceSpell } from "./audio.js";
import { ganharXP } from "./clicker.js";
import { abrirCaixa } from "./lootbox.js";
import { closeMainModal } from "../ui/modals.js";
import { showToast } from "../ui/toast.js";
import { formatNumber } from "../ui/format.js";

let battleCallbacks = {};
let autoBattleTimer = null;

export function setBattleCallbacks(cbs) {
  battleCallbacks = cbs;
}

// === Fórmulas Puras de Combate (testáveis em Node) ===

export function escalarMonstroPorAndar(baseHp, baseDano, andarEscalado = 0) {
  const hpMult = 1 + andarEscalado * 0.65;
  const danoMult = 1 + andarEscalado * 0.45;
  return {
    hp: Math.round(baseHp * hpMult),
    dano: Math.round(baseDano * danoMult),
  };
}

export function calcularDanoPoder(poder, state = gameState, isBoss = false) {
  const batStats = calcularStatsBatalhaMago(state);
  const b = state.runtime.batalha;
  const furiaMult = 1 + (b.buffs?.furiaBonus || 0);

  if (!poder) {
    return Math.max(
      1,
      Math.floor(
        (2 + batStats.danoEquip) *
          state.multiplicadorPrestige *
          batStats.danoMult *
          furiaMult,
      ),
    );
  }

  const multRar = raridades[poder.raridade]?.multi || 1;
  const sinergia = poder.elemento === state.elementoSelecionado ? 1.25 : 1;
  const bossBonus =
    isBoss && poder.efeito?.tipo === "sagrado"
      ? 1 + poder.efeito.bonusBossPct
      : 1;

  return Math.max(
    1,
    Math.floor(
      (poder.stats.dano * multRar + batStats.danoEquip) *
        state.multiplicadorPrestige *
        batStats.danoMult *
        sinergia *
        bossBonus *
        furiaMult,
    ),
  );
}

export function calcularDanoRecebido(danoBruto, state = gameState) {
  const batStats = calcularStatsBatalhaMago(state);
  const mitigacaoDefesa = 100 / (100 + Math.max(0, batStats.defesa));
  const mitigacaoElemento = 1 - (batStats.damageReduction || 0);
  return Math.max(1, Math.floor(danoBruto * mitigacaoDefesa * mitigacaoElemento));
}

// === Helpers de UI do Painel Integrado ===

function clearAutoBattleTimer() {
  if (autoBattleTimer) {
    clearTimeout(autoBattleTimer);
    autoBattleTimer = null;
  }
}

export function logBatalha(htmlMsg) {
  gameState.runtime.batalha.logMsg = htmlMsg;
  const el = document.getElementById("batalha-log");
  if (el) el.innerHTML = htmlMsg;
}

function alternarLayoutAventura(ativo) {
  const sidebar = document.getElementById("main-sidebar");
  const battlePanel = document.getElementById("battle-panel");
  const comboHud = document.getElementById("combo-hud");

  if (sidebar) sidebar.classList.toggle("hidden", ativo);
  if (battlePanel) battlePanel.classList.toggle("hidden", !ativo);
  if (comboHud) comboHud.classList.toggle("hidden", ativo);
}

function atualizarStatusChips() {
  const bar = document.getElementById("battle-status-bar");
  const title = document.getElementById("battle-dungeon-title");
  const autoBtn = document.getElementById("auto-battle-btn");
  const b = gameState.runtime.batalha;

  if (title && b.aventuraAtual) {
    const andarTxt = b.andarEscalado > 0 ? ` [Andar +${b.andarEscalado}]` : "";
    title.textContent = `${b.aventuraAtual.nome}${andarTxt}`;
  }
  if (autoBtn) {
    autoBtn.textContent = b.autoBatalha ? "Auto: ON" : "Auto: OFF";
    autoBtn.classList.toggle("btn-primary", b.autoBatalha);
  }
  if (!bar) return;

  const chips = [
    `<span class="status-chip hp">HP: ${Math.floor(b.hpMago)}/${b.maxHpMago}</span>`,
    `<span class="status-chip">Sala ${b.salaAtual}</span>`,
  ];
  if (b.escudoMago > 0) {
    chips.push(`<span class="status-chip shield">Escudo: ${Math.floor(b.escudoMago)}</span>`);
  }
  if (b.buffs.tiroDuplo) {
    chips.push(`<span class="status-chip buff">Magia Dupla</span>`);
  }
  if (b.buffs.furiaBonus > 0) {
    chips.push(`<span class="status-chip buff">+${Math.round(b.buffs.furiaBonus * 100)}% Dano</span>`);
  }
  if (b.monstroAtual?.queimaduraTurnos > 0) {
    chips.push(`<span class="status-chip" style="border-color:#ff5500;color:#ff8844">🔥 Queimando (${b.monstroAtual.queimaduraTurnos})</span>`);
  }
  if (b.monstroAtual?.atordoado) {
    chips.push(`<span class="status-chip" style="border-color:#ffd700;color:#ffd700">⚡ Atordoado</span>`);
  }
  bar.innerHTML = chips.join("");
}

function renderizarMapaAventura() {
  const mapa = document.getElementById("mapa-aventura");
  if (!mapa) return;

  const b = gameState.runtime.batalha;
  const inicioBloco = Math.floor((b.salaAtual - 1) / 5) * 5 + 1;
  mapa.innerHTML = "<span>Salas:</span>";

  for (let i = 0; i < 5; i++) {
    const numSala = inicioBloco + i;
    const node = document.createElement("div");
    let cls = "map-node ";
    if (numSala % 10 === 0) {
      cls += "boss";
      node.title = `Sala ${numSala}: Chefe`;
    } else if (numSala % 5 === 0) {
      cls += "event";
      node.title = `Sala ${numSala}: Área de Descanso`;
    } else {
      cls += "monster";
      node.title = `Sala ${numSala}: Monstro`;
    }
    if (numSala === b.salaAtual) cls += " current";
    else if (numSala < b.salaAtual) cls += " cleared";
    node.className = cls;
    mapa.appendChild(node);

    if (i < 4) {
      const line = document.createElement("div");
      line.className = "map-line";
      mapa.appendChild(line);
    }
  }
}

function descreverEfeitoPoder(poder) {
  const ef = poder.efeito;
  if (!ef) return "";
  switch (ef.tipo) {
    case "queimadura":
      return "🔥 Queimadura";
    case "cura":
      return `💧 Cura ${Math.round(ef.pctHp * 100)}% HP`;
    case "esquiva":
      return "🌪️ +Crít & Esquiva";
    case "atordoar":
      return `⚡ ${Math.round(ef.chance * 100)}% Atordoar`;
    case "escudo":
      return `🪨 Escudo ${Math.round(ef.pctHp * 100)}%`;
    case "sagrado":
      return "✨ +35% vs Chefe";
    default:
      return "";
  }
}

export function renderizarBatalhaUI() {
  const container = document.getElementById("poderes-batalha-container");
  const b = gameState.runtime.batalha;
  atualizarStatusChips();
  renderizarMapaAventura();
  if (!container) return;

  container.innerHTML = "";

  if (b.salaTipo === "evento") {
    container.className = "battle-actions-grid single-col";
    b.opcoesEvento.forEach((op, idx) => {
      const btn = document.createElement("button");
      btn.className = "battle-spell-btn";
      btn.style.borderColor = "#ffd700";
      btn.innerHTML = `
        <span class="spell-name" style="color:#ffd700">${op.nome}</span>
        <span class="spell-meta">${op.desc}</span>
      `;
      btn.addEventListener("click", () => escolherEvento(idx));
      container.appendChild(btn);
    });
    return;
  }

  if (b.salaTipo === "pos_boss") {
    container.className = "battle-actions-grid single-col";
    const btnSair = document.createElement("button");
    btnSair.className = "btn-pixel btn-primary full-width";
    btnSair.textContent = "Coletar Recompensas e Sair Vitorioso";
    btnSair.addEventListener("click", () => sairAventura({ vitoria: true }));

    const btnCont = document.createElement("button");
    btnCont.className = "btn-pixel btn-purple full-width";
    btnCont.textContent = `Continuar para Andar +${b.andarEscalado + 1} (+65% HP, +80% Loot)`;
    btnCont.addEventListener("click", continuarAposChefe);

    container.appendChild(btnSair);
    container.appendChild(btnCont);
    return;
  }

  container.className = "battle-actions-grid";
  const isBoss = b.salaTipo === "boss";
  let temAlgumDisponivel = false;

  gameState.poderesEquipados.forEach((pid) => {
    const btn = document.createElement("button");
    btn.className = "battle-spell-btn";

    if (pid && poderesDB[pid]) {
      const poder = poderesDB[pid];
      const rar = raridades[poder.raridade];
      const dano = calcularDanoPoder(poder, gameState, isBoss);
      const cdRestante = b.cooldowns[pid] || 0;
      const sinergia = poder.elemento === gameState.elementoSelecionado;

      btn.style.borderColor = rar.cor;
      btn.innerHTML = `
        <span class="spell-name" style="color:${rar.cor}">${poder.nome}${sinergia ? " ★" : ""}</span>
        <span class="spell-dmg">Dano: ${formatNumber(dano)}</span>
        <span class="spell-meta">${descreverEfeitoPoder(poder)}</span>
        ${cdRestante > 0 ? `<span class="cd-tag">Recarga: ${cdRestante}t</span>` : ""}
      `;

      const disabled = !b.turnoJogador || b.animacaoMagoMovendo || cdRestante > 0;
      btn.disabled = disabled;
      if (!disabled) temAlgumDisponivel = true;

      btn.addEventListener("click", () => turnoAtaqueMago(poder));
    } else {
      btn.innerHTML = `<span class="spell-meta">Slot Vazio</span>`;
      btn.disabled = true;
    }

    container.appendChild(btn);
  });

  // Sempre oferece Ataque Básico caso todos os poderes estejam vazios ou em cooldown
  const temAlgumEquipado = gameState.poderesEquipados.some(Boolean);
  if (!temAlgumEquipado || !temAlgumDisponivel) {
    const danoBasico = calcularDanoPoder(null, gameState, isBoss);
    const btnBasico = document.createElement("button");
    btnBasico.className = "battle-spell-btn";
    btnBasico.style.gridColumn = "1 / -1";
    btnBasico.innerHTML = `
      <span class="spell-name">Ataque Arcano Básico</span>
      <span class="spell-dmg">Dano: ${formatNumber(danoBasico)}</span>
      <span class="spell-meta">Sem recarga</span>
    `;
    btnBasico.disabled = !b.turnoJogador || b.animacaoMagoMovendo;
    btnBasico.addEventListener("click", () => turnoAtaqueMago(null));
    container.appendChild(btnBasico);
  }

  agendarAutoBatalhaSeAtiva();
}

function agendarAutoBatalhaSeAtiva() {
  clearAutoBattleTimer();
  const b = gameState.runtime.batalha;
  if (
    !b.ativo ||
    !b.autoBatalha ||
    !b.turnoJogador ||
    b.animacaoMagoMovendo ||
    b.monstroMorrendo ||
    !b.monstroAtual ||
    (b.salaTipo !== "monstro" && b.salaTipo !== "boss")
  ) {
    return;
  }

  autoBattleTimer = setTimeout(() => {
    if (!b.ativo || !b.autoBatalha || !b.turnoJogador || !b.monstroAtual) return;
    // Escolhe o poder equipado de maior dano fora de cooldown
    const isBoss = b.salaTipo === "boss";
    let melhorPoder = null;
    let melhorDano = -1;
    for (const pid of gameState.poderesEquipados) {
      if (!pid || !poderesDB[pid]) continue;
      if ((b.cooldowns[pid] || 0) > 0) continue;
      const d = calcularDanoPoder(poderesDB[pid], gameState, isBoss);
      if (d > melhorDano) {
        melhorDano = d;
        melhorPoder = poderesDB[pid];
      }
    }
    turnoAtaqueMago(melhorPoder);
  }, 420);
}

// === Fluxo da Aventura ===

export function renderizarAventuras() {
  const container = document.getElementById("aventuras-container");
  const preview = document.getElementById("adventure-mage-preview");
  if (preview) {
    const stats = calcularStatsBatalhaMago(gameState);
    const el = ELEMENTOS[gameState.elementoSelecionado];
    preview.innerHTML = `
      <strong>Seu Mago em Batalha:</strong>
      HP <strong style="color:#00e676">${formatNumber(stats.maxHp)}</strong> ·
      Defesa <strong style="color:#00e5ff">${stats.defesa}</strong> ·
      Crítico <strong style="color:#ffd700">${Math.round(stats.critChance * 100)}%</strong> ·
      Passiva (${el?.nome || "-"}): ${el?.tituloPassiva || "-"}
    `;
  }
  if (!container) return;

  container.innerHTML = "";
  dungeons.forEach((d) => {
    const desbloqueada = gameState.level >= d.nivelReq;
    const card = document.createElement("div");
    card.className = `adventure-card ${desbloqueada ? "" : "locked"}`;
    card.innerHTML = `
      <h4>${d.nome} (Nv ${d.nivelReq}+)</h4>
      <p>Monstros: ${d.monstros.join(", ")} · Chefe: <strong style="color:#ff80ff">${d.boss.nome}</strong></p>
      <p>Recompensa base: ${formatNumber(d.recompensaMana)} Mana · ${formatNumber(d.recompensaXP)} XP · Chefe: +${d.recompensaDiamantesBoss}💎</p>
      ${desbloqueada ? "" : `<p style="color:#ff5555;">Alcance o Nível ${d.nivelReq} para entrar.</p>`}
    `;

    if (desbloqueada) {
      card.addEventListener("click", () => entrarAventura(d.id));
    }
    container.appendChild(card);
  });
}

export function entrarAventura(dungeonId) {
  const dungeon = dungeons.find((d) => d.id === dungeonId);
  if (!dungeon || gameState.level < dungeon.nivelReq) return false;

  clearAutoBattleTimer();
  const stats = calcularStatsBatalhaMago(gameState);

  gameState.poderesTemporarios = [];
  gameState.runtime.batalha = {
    ...createInitialBattleState(),
    ativo: true,
    aventuraAtual: dungeon,
    maxHpMago: stats.maxHp,
    hpMago: stats.maxHp,
    xMago: 95,
    salaAtual: 1,
  };

  closeMainModal();
  alternarLayoutAventura(true);
  avancarSala(true);
  playSound("rebirth");
  return true;
}

export function sairAventura({ vitoria = false } = {}) {
  clearAutoBattleTimer();

  // Remove poderes temporários obtidos na masmorra
  if (gameState.poderesTemporarios.length > 0) {
    gameState.poderesTemporarios.forEach((tempId) => {
      const idx = gameState.poderesInventario.indexOf(tempId);
      if (idx !== -1) gameState.poderesInventario.splice(idx, 1);
      const eqIdx = gameState.poderesEquipados.indexOf(tempId);
      if (eqIdx !== -1) gameState.poderesEquipados[eqIdx] = null;
    });
  }
  gameState.poderesTemporarios = [];
  gameState.runtime.batalha = createInitialBattleState();

  alternarLayoutAventura(false);
  salvarJogo();

  if (vitoria) {
    showToast("Você retornou vitorioso da masmorra!", "success");
  }
  if (battleCallbacks.onExit) battleCallbacks.onExit();
}

function normalizarSpriteKey(nome) {
  let key = nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "_");
  if (key === "deus_do_vazio") key = "deus_vazio";
  if (monsterSprites[key]) return key;
  const lastWord = key.split("_").pop();
  return monsterSprites[lastWord] ? lastWord : "fantasma";
}

export function avancarSala(isPrimeira = false) {
  const b = gameState.runtime.batalha;
  if (!b.ativo || !b.aventuraAtual) return;

  if (!isPrimeira) {
    b.salaAtual++;
  }
  b.cooldowns = {};
  b.esquivaMago = 0;

  if (b.salaAtual > 1 && b.salaAtual % 10 === 0) {
    gerarBoss();
  } else if (b.salaAtual > 1 && b.salaAtual % 5 === 0) {
    gerarEvento();
  } else {
    gerarMonstro();
  }
}

function gerarBoss() {
  const b = gameState.runtime.batalha;
  const d = b.aventuraAtual;
  const scaled = escalarMonstroPorAndar(d.boss.hp, d.boss.dano, b.andarEscalado);

  b.salaTipo = "boss";
  b.animacaoMagoMovendo = false;
  b.monstroMorrendo = false;
  b.turnoJogador = true;
  b.xMonstro = 310;
  b.monstroAtual = {
    nome: d.boss.nome,
    hpMax: scaled.hp,
    hp: scaled.hp,
    dano: scaled.dano,
    cor: d.boss.cor,
    spriteKey: normalizarSpriteKey(d.boss.nome),
    queimaduraTurnos: 0,
    queimaduraDano: 0,
    atordoado: false,
  };

  logBatalha(`⚠️ CHEFE! <b>${b.monstroAtual.nome}</b> apareceu na Sala ${b.salaAtual}!`);
  renderizarBatalhaUI();
}

function gerarMonstro() {
  const b = gameState.runtime.batalha;
  const d = b.aventuraAtual;
  const nome = d.monstros[Math.floor(Math.random() * d.monstros.length)];
  const spriteKey = normalizarSpriteKey(nome);
  const scaled = escalarMonstroPorAndar(d.hpMonstro, d.danoMonstro, b.andarEscalado);

  let corBase = `hsl(${Math.floor(Math.random() * 360)}, 68%, 52%)`;
  if (spriteKey === "goblin") corBase = "#2e9e2e";
  else if (spriteKey === "fantasma") corBase = "#e6f2ff";
  else if (spriteKey === "gargula") corBase = "#8a94a0";

  b.salaTipo = "monstro";
  b.animacaoMagoMovendo = false;
  b.monstroMorrendo = false;
  b.turnoJogador = true;
  b.xMonstro = 335;
  b.monstroAtual = {
    nome,
    hpMax: scaled.hp,
    hp: scaled.hp,
    dano: scaled.dano,
    cor: corBase,
    spriteKey,
    queimaduraTurnos: 0,
    queimaduraDano: 0,
    atordoado: false,
  };

  logBatalha(`Um <b>${nome}</b> apareceu! (Sala ${b.salaAtual})`);
  renderizarBatalhaUI();
}

function gerarEvento() {
  const b = gameState.runtime.batalha;
  b.salaTipo = "evento";
  b.animacaoMagoMovendo = false;
  b.monstroAtual = null;
  b.turnoJogador = false;

  const poderesEl = Object.values(poderesDB).filter(
    (p) => p.elemento === gameState.elementoSelecionado,
  );
  const poderRand =
    poderesEl[Math.floor(Math.random() * poderesEl.length)] || null;

  const opcoes = [
    {
      tipo: "pocao",
      nome: "Fonte Vital",
      desc: "Restaura 100% do HP e concede Escudo de 20% HP.",
    },
    b.buffs.tiroDuplo
      ? {
          tipo: "furia",
          nome: "Fúria Arcana",
          desc: "+35% de Dano em todos os ataques nesta aventura!",
        }
      : {
          tipo: "tiroDuplo",
          nome: "Magia Dupla",
          desc: "Todos os ataques lançam 2x projéteis nesta aventura!",
        },
    poderRand
      ? {
          tipo: "poder",
          nome: `Tomar ${poderRand.nome} [TEMP]`,
          desc: `Equipa/adiciona ${poderRand.nome} (${raridades[poderRand.raridade].nome}) nesta masmorra.`,
          id: poderRand.id,
        }
      : {
          tipo: "mana",
          nome: "Cristal de Mana",
          desc: "Recebe um grande bônus de Mana.",
        },
  ];

  b.opcoesEvento = opcoes;
  logBatalha("✨ Área de Descanso! Escolha uma bênção para continuar.");
  renderizarBatalhaUI();
}

export function escolherEvento(index) {
  const b = gameState.runtime.batalha;
  const esc = b.opcoesEvento[index];
  if (!esc) return;

  if (esc.tipo === "pocao") {
    b.hpMago = b.maxHpMago;
    b.escudoMago += Math.floor(b.maxHpMago * 0.2);
    logBatalha("💧 HP restaurado e Escudo arcano ativado!");
    playSound("heal");
  } else if (esc.tipo === "tiroDuplo") {
    b.buffs.tiroDuplo = true;
    logBatalha("⚡ Magia Dupla ativada! Seus feitiços atingem 2 vezes.");
    playSound("upgrade");
  } else if (esc.tipo === "furia") {
    b.buffs.furiaBonus += 0.35;
    logBatalha("🔥 Fúria Arcana! +35% de dano na aventura.");
    playSound("upgrade");
  } else if (esc.tipo === "poder") {
    gameState.poderesInventario.push(esc.id);
    gameState.poderesTemporarios.push(esc.id);
    // Equipa automaticamente se houver slot livre
    const livre = gameState.poderesEquipados.findIndex((p) => p === null);
    if (livre !== -1) gameState.poderesEquipados[livre] = esc.id;
    logBatalha(`✨ Você recebeu o poder temporário <b>${poderesDB[esc.id].nome}</b>!`);
    playSound("upgrade");
  } else if (esc.tipo === "mana") {
    const ganho = b.aventuraAtual.recompensaMana * 5 * gameState.multiplicadorPrestige;
    gameState.mana += ganho;
    gameState.manaTotalAcumulada += ganho;
    logBatalha(`💎 Você coletou +${formatNumber(ganho)} Mana!`);
    playSound("upgrade");
  }

  b.opcoesEvento = [];
  b.animacaoMagoMovendo = true;
  renderizarBatalhaUI();
}

// === Turno de Ataque ===

export function turnoAtaqueMago(poder) {
  const b = gameState.runtime.batalha;
  if (!b.ativo || !b.monstroAtual || !b.turnoJogador || b.animacaoMagoMovendo) {
    return;
  }

  b.turnoJogador = false;
  b.animacaoMagoAtacando = 10;

  // Reduz cooldowns anteriores e aplica o do poder usado agora
  for (const key of Object.keys(b.cooldowns)) {
    b.cooldowns[key] = Math.max(0, b.cooldowns[key] - 1);
  }
  if (poder && poder.cooldown > 0) {
    b.cooldowns[poder.id] = poder.cooldown;
  }

  playSound("spell");
  if (poder) playVoiceSpell(poder.id);

  const isBoss = b.salaTipo === "boss";
  const batStats = calcularStatsBatalhaMago(gameState);
  let danoBase = calcularDanoPoder(poder, gameState, isBoss);

  const critChanceFinal =
    batStats.critChance +
    (poder?.efeito?.tipo === "esquiva" ? poder.efeito.chanceCritExtra : 0);
  const isCrit = Math.random() < critChanceFinal;
  if (isCrit) {
    danoBase = Math.floor(danoBase * batStats.critMult);
  }

  const nomePoder = poder ? poder.nome : "Ataque Arcano";
  const elemento = poder ? poder.elemento : "fisico";
  const duplo = b.buffs.tiroDuplo || Math.random() < batStats.doubleStrikeChance;

  const startX = b.xMago + 18;
  const startY = 200;
  const endX = b.xMonstro;
  const endY = 200;

  if (duplo) {
    lancarProjetil({
      elemento,
      startX,
      startY: startY - 12,
      endX,
      endY: endY - 12,
      dano: danoBase,
      isCrit,
      nomePoder,
      poder,
      isUltimo: false,
    });
    setTimeout(() => {
      if (b.ativo && b.monstroAtual && !b.monstroMorrendo) {
        playSound("spell");
        lancarProjetil({
          elemento,
          startX,
          startY: startY + 12,
          endX,
          endY: endY + 12,
          dano: danoBase,
          isCrit,
          nomePoder,
          poder,
          isUltimo: true,
        });
      }
    }, 180);
  } else {
    lancarProjetil({
      elemento,
      startX,
      startY,
      endX,
      endY,
      dano: danoBase,
      isCrit,
      nomePoder,
      poder,
      isUltimo: true,
    });
  }

  renderizarBatalhaUI();
}

function lancarProjetil({
  elemento,
  startX,
  startY,
  endX,
  endY,
  dano,
  isCrit,
  nomePoder,
  poder,
  isUltimo,
}) {
  const cor = coresElemento[elemento] || "#cccccc";
  let tipo = "projetil";
  if (elemento === "eletricidade") tipo = "raio";
  else if (elemento === "ar") tipo = "vento";

  gameState.runtime.batalha.projeteis.push({
    x: startX,
    y: startY,
    targetX: endX,
    targetY: endY,
    elemento,
    cor,
    tipo,
    progresso: 0,
    dano,
    isCrit,
    nomePoder,
    poder,
    isUltimo,
    rastro: [],
  });
}

export function aplicarDanoMonstro(proj) {
  const b = gameState.runtime.batalha;
  if (!b.ativo || !b.monstroAtual || b.monstroMorrendo) return;

  b.monstroAtual.hp -= proj.dano;

  let extras = [];
  const ef = proj.poder?.efeito;
  if (ef) {
    if (ef.tipo === "queimadura" && Math.random() < ef.chance) {
      b.monstroAtual.queimaduraTurnos = ef.turnos;
      b.monstroAtual.queimaduraDano = Math.max(1, Math.floor(proj.dano * ef.pctDano));
      extras.push("🔥 Queimadura!");
    } else if (ef.tipo === "cura") {
      const cura = Math.max(1, Math.floor(b.maxHpMago * ef.pctHp));
      b.hpMago = Math.min(b.maxHpMago, b.hpMago + cura);
      extras.push(`💧 +${cura} HP`);
      playSound("heal");
    } else if (ef.tipo === "esquiva") {
      b.esquivaMago = Math.max(b.esquivaMago, ef.chanceEsquiva);
      extras.push("🌪️ +Esquiva");
    } else if (ef.tipo === "atordoar" && Math.random() < ef.chance) {
      b.monstroAtual.atordoado = true;
      extras.push("⚡ Atordoado!");
    } else if (ef.tipo === "escudo") {
      const esc = Math.max(1, Math.floor(b.maxHpMago * ef.pctHp));
      b.escudoMago = Math.min(b.maxHpMago, b.escudoMago + esc);
      extras.push(`🪨 +${esc} Escudo`);
    } else if (ef.tipo === "sagrado") {
      const cura = Math.max(1, Math.floor(b.maxHpMago * ef.curaPct));
      b.hpMago = Math.min(b.maxHpMago, b.hpMago + cura);
      if (b.salaTipo === "boss") extras.push("✨ Dano Sagrado!");
    }
  }

  const critTxt = proj.isCrit ? " <b>CRÍTICO!</b>" : "";
  const extraTxt = extras.length > 0 ? ` (${extras.join(", ")})` : "";
  logBatalha(
    `Você usou <b>${proj.nomePoder}</b> e causou <b>${formatNumber(proj.dano)}</b>!${critTxt}${extraTxt}`,
  );

  b.particulasDano.push({
    texto: `${proj.isCrit ? "!" : ""}-${formatNumber(proj.dano)}`,
    x: b.xMonstro + (Math.random() - 0.5) * 20,
    y: 175,
    vy: -1.8,
    vida: 34,
    cor: proj.isCrit ? "#ffd700" : "#ff5555",
  });

  atualizarStatusChips();

  if (b.monstroAtual.hp <= 0) {
    b.monstroMorrendo = true;
    setTimeout(monstroDerrotado, 420);
  } else if (proj.isUltimo) {
    setTimeout(turnoAtaqueMonstro, 440);
  }
}

function turnoAtaqueMonstro() {
  const b = gameState.runtime.batalha;
  if (!b.ativo || !b.monstroAtual || b.monstroMorrendo || b.animacaoMagoMovendo) {
    return;
  }

  // Processa Queimadura antes do ataque do monstro
  if (b.monstroAtual.queimaduraTurnos > 0) {
    const danoBurn = b.monstroAtual.queimaduraDano;
    b.monstroAtual.hp -= danoBurn;
    b.monstroAtual.queimaduraTurnos--;
    b.particulasDano.push({
      texto: `🔥-${formatNumber(danoBurn)}`,
      x: b.xMonstro,
      y: 160,
      vy: -1.6,
      vida: 32,
      cor: "#ff7722",
    });
    if (b.monstroAtual.hp <= 0) {
      logBatalha(`🔥 <b>${b.monstroAtual.nome}</b> sucumbiu à queimadura!`);
      b.monstroMorrendo = true;
      setTimeout(monstroDerrotado, 420);
      return;
    }
  }

  // Verifica Atordoamento
  if (b.monstroAtual.atordoado) {
    b.monstroAtual.atordoado = false;
    logBatalha(`⚡ <b>${b.monstroAtual.nome}</b> está atordoado e perdeu o turno!`);
    b.turnoJogador = true;
    renderizarBatalhaUI();
    return;
  }

  // Verifica Esquiva do Mago (Ar)
  if (b.esquivaMago > 0 && Math.random() < b.esquivaMago) {
    b.esquivaMago = 0;
    logBatalha(`🌪️ Você esquivou do golpe de <b>${b.monstroAtual.nome}</b>!`);
    b.particulasDano.push({
      texto: "ESQUIVA!",
      x: b.xMago,
      y: 170,
      vy: -1.5,
      vida: 32,
      cor: "#00fa9a",
    });
    b.turnoJogador = true;
    renderizarBatalhaUI();
    return;
  }
  b.esquivaMago = 0;

  const variacao = 0.85 + Math.random() * 0.3;
  const danoBruto = b.monstroAtual.dano * variacao;
  let danoFinal = calcularDanoRecebido(danoBruto, gameState);

  // Escudo absorve dano antes do HP
  let absorvido = 0;
  if (b.escudoMago > 0) {
    absorvido = Math.min(b.escudoMago, danoFinal);
    b.escudoMago -= absorvido;
    danoFinal -= absorvido;
  }

  b.hpMago = Math.max(0, b.hpMago - danoFinal);
  playSound("hit");

  const escTxt = absorvido > 0 ? ` (${formatNumber(absorvido)} absorvido pelo escudo)` : "";
  logBatalha(
    `<b>${b.monstroAtual.nome}</b> atacou e causou <b>${formatNumber(danoFinal)}</b> de dano!${escTxt}`,
  );

  b.particulasDano.push({
    texto: danoFinal > 0 ? `-${formatNumber(danoFinal)}` : "BLOQUEADO!",
    x: b.xMago + (Math.random() - 0.5) * 16,
    y: 175,
    vy: -1.8,
    vida: 34,
    cor: danoFinal > 0 ? "#ff3344" : "#00e5ff",
  });

  // Lunge visual do monstro
  b.xMonstro -= 18;
  setTimeout(() => {
    if (gameState.runtime.batalha.ativo) {
      gameState.runtime.batalha.xMonstro += 18;
    }
  }, 110);

  if (b.hpMago <= 0) {
    playSound("defeat");
    logBatalha("💀 Você foi derrotado e recuou da masmorra...");
    atualizarStatusChips();
    setTimeout(() => {
      showToast("Você foi derrotado! Equipe itens mais fortes ou use cura/escudo.", "error", 4000);
      sairAventura({ vitoria: false });
    }, 1200);
  } else {
    b.turnoJogador = true;
    renderizarBatalhaUI();
  }
}

function monstroDerrotado() {
  const b = gameState.runtime.batalha;
  if (!b.ativo || !b.aventuraAtual) return;

  const isBoss = b.salaTipo === "boss";
  const multBoss = isBoss ? 8 : 1;
  const multAndar = 1 + b.andarEscalado * 0.8;

  const manaGanha = Math.floor(
    b.aventuraAtual.recompensaMana *
      multBoss *
      multAndar *
      gameState.multiplicadorPrestige,
  );
  const xpGanho = Math.floor(b.aventuraAtual.recompensaXP * multBoss * multAndar);

  gameState.mana += manaGanha;
  gameState.manaTotalAcumulada += manaGanha;
  ganharXP(xpGanho, {
    state: gameState,
    onLevelUp: battleCallbacks.onLevelUp,
  });

  gameState.stats.monstrosDerrotados++;
  if (isBoss) {
    gameState.stats.chefesDerrotados++;
    const diamBoss = Math.floor(b.aventuraAtual.recompensaDiamantesBoss * multAndar);
    gameState.diamantes += diamBoss;
    showToast(
      `Chefe derrotado! +${formatNumber(manaGanha)} Mana · +${formatNumber(xpGanho)} XP · +${diamBoss}💎`,
      "success",
      4200,
    );
  }

  // Passiva de Água: recupera 8% do HP máximo ao vencer cada sala
  const statsMago = calcularStatsBatalhaMago(gameState);
  if (statsMago.healOnRoomPct > 0) {
    const cura = Math.floor(b.maxHpMago * statsMago.healOnRoomPct);
    b.hpMago = Math.min(b.maxHpMago, b.hpMago + cura);
  }

  playSound(isBoss ? "victory" : "upgrade");
  const nomeDerrotado = b.monstroAtual?.nome || "Inimigo";
  b.monstroAtual = null;
  b.monstroMorrendo = false;
  salvarJogo();

  if (isBoss) {
    // Drop de caixa garantido no chefe (se houver)
    if (b.aventuraAtual.dropCaixa) {
      const idxCaixa = caixas.findIndex((c) => c.id === b.aventuraAtual.dropCaixa);
      if (idxCaixa >= 0) {
        abrirCaixa(idxCaixa, { gratis: true });
      }
    }
    b.salaTipo = "pos_boss";
    b.turnoJogador = false;
    logBatalha(
      `🏆 <b>${nomeDerrotado}</b> derrotado! Você ganhou +${formatNumber(manaGanha)} Mana e +${formatNumber(xpGanho)} XP!`,
    );
    renderizarBatalhaUI();
  } else {
    logBatalha(
      `✅ <b>${nomeDerrotado}</b> derrotado! (+${formatNumber(manaGanha)} Mana, +${formatNumber(xpGanho)} XP)`,
    );
    b.animacaoMagoMovendo = true;
    renderizarBatalhaUI();
  }

  if (battleCallbacks.onChange) battleCallbacks.onChange();
}

function continuarAposChefe() {
  const b = gameState.runtime.batalha;
  if (!b.ativo) return;
  b.andarEscalado += 1;
  b.hpMago = Math.min(b.maxHpMago, b.hpMago + Math.floor(b.maxHpMago * 0.4));
  b.animacaoMagoMovendo = true;
  b.salaTipo = "monstro";
  playSound("rebirth");
  logBatalha(`🔥 Avançando para o Andar +${b.andarEscalado}! (+40% HP recuperado)`);
  renderizarBatalhaUI();
}

export function setupBattlePanelEvents() {
  const leaveBtn = document.getElementById("btn-leave-adventure");
  const autoBtn = document.getElementById("auto-battle-btn");

  if (leaveBtn) {
    leaveBtn.addEventListener("click", () => {
      playSound("click");
      sairAventura({ vitoria: false });
    });
  }

  if (autoBtn) {
    autoBtn.addEventListener("click", () => {
      const b = gameState.runtime.batalha;
      b.autoBatalha = !b.autoBatalha;
      playSound("click");
      atualizarStatusChips();
      if (b.autoBatalha) {
        agendarAutoBatalhaSeAtiva();
      } else {
        clearAutoBattleTimer();
      }
    });
  }
}
