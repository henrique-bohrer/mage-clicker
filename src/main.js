import {
  gameState,
  carregarJogo,
  salvarJogo,
} from "./state.js";
import { ELEMENTOS_LISTA, coresElemento } from "./data/elements.js";
import { poderesDB } from "./data/items.js";
import { initAudio, playSound, playVoiceIntro } from "./systems/audio.js";
import {
  executarCliqueMago,
  atualizarCombo,
  atualizarProducaoPassiva,
} from "./systems/clicker.js";
import {
  renderizarLoja,
  atualizarLojaUI,
  setupShopEvents,
} from "./systems/shop.js";
import {
  renderizarQuests,
  contarQuestsProntas,
} from "./systems/quests.js";
import {
  renderizarLojaPrestige,
  setupRebirthUI,
} from "./systems/prestige.js";
import {
  renderizarInventario,
  setupInventoryEvents,
} from "./systems/inventory.js";
import {
  renderizarCaixas,
  pularOuFecharAnimacaoCaixa,
  setBoxCallbacks,
  setupLootboxOverlayEvents,
} from "./systems/lootbox.js";
import {
  renderizarAventuras,
  setBattleCallbacks,
  setupBattlePanelEvents,
} from "./systems/adventure.js";
import {
  criarParticulas,
  atualizarParticulas,
  criarFloatingText,
  atualizarFloatingTexts,
} from "./render/effects.js";
import { desenharFundo, desenharMagoIdle } from "./render/mage.js";
import { desenharAventura } from "./render/battleRenderer.js";
import { desenharAnimacaoCaixa } from "./render/boxRenderer.js";
import { atualizarHUD } from "./ui/hud.js";
import {
  setupModalEvents,
  setOnOpenTabCallback,
  getCurrentOpenTab,
} from "./ui/modals.js";
import { setupSettingsUI, syncSettingsUI } from "./ui/settings.js";
import { showToast } from "./ui/toast.js";
import { formatNumber, formatDuration } from "./ui/format.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas ? canvas.getContext("2d") : null;

let loopStarted = false;
let lastQuestCheck = 0;

function aplicarCorElemento() {
  const cor = coresElemento[gameState.elementoSelecionado] || "#8a2be2";
  document.documentElement.style.setProperty("--element-color", cor);
}

function atualizarTodasTelas() {
  aplicarCorElemento();
  renderizarLoja({ onChange: atualizarTudoLeve });
  renderizarLojaPrestige({ onChange: atualizarTudoLeve });
  renderizarQuests({ onChange: atualizarTudoLeve, onLevelUp });
  renderizarCaixas();
  renderizarInventario({ onChange: atualizarTudoLeve });
  renderizarAventuras();
  atualizarHUD(contarQuestsProntas(gameState));
}

function atualizarTudoLeve() {
  atualizarHUD(contarQuestsProntas(gameState));
  if (getCurrentOpenTab() === "caixas") renderizarCaixas();
}

function onLevelUp() {
  renderizarAventuras();
  renderizarInventario({ onChange: atualizarTudoLeve });
  atualizarHUD(contarQuestsProntas(gameState));
}

function renderizarSelecaoElementos() {
  const grid = document.getElementById("element-grid");
  if (!grid) return;

  grid.innerHTML = "";
  ELEMENTOS_LISTA.forEach((el) => {
    const btn = document.createElement("button");
    btn.className = "element-btn";
    btn.dataset.element = el.id;
    btn.style.setProperty("--btn-color", el.cor);
    btn.innerHTML = `
      <span class="el-name">${el.nome}</span>
      <span class="el-passive-title">${el.tituloPassiva}</span>
      <span class="el-passive-desc">${el.descPassiva}</span>
    `;
    btn.addEventListener("click", () => {
      gameState.elementoSelecionado = el.id;
      iniciarJogo(false);
    });
    grid.appendChild(btn);
  });
}

function iniciarJogo(loaded = false) {
  initAudio();

  const selectionScreen = document.getElementById("selection-screen");
  const gameScreen = document.getElementById("game-screen");
  if (selectionScreen) selectionScreen.classList.add("hidden");
  if (gameScreen) {
    gameScreen.classList.remove("hidden");
    gameScreen.style.opacity = "0";
    requestAnimationFrame(() => {
      gameScreen.style.opacity = "1";
    });
  }

  // Garante poder comum inicial do elemento escolhido e equipa se estiver vazio
  if (!loaded || gameState.poderesInventario.length === 0) {
    const poderComum = `${gameState.elementoSelecionado}_comum`;
    if (poderesDB[poderComum]) {
      if (!gameState.poderesInventario.includes(poderComum)) {
        gameState.poderesInventario.push(poderComum);
      }
      if (!gameState.poderesEquipados.some(Boolean)) {
        gameState.poderesEquipados[0] = poderComum;
      }
    }
  }

  atualizarTodasTelas();
  salvarJogo();

  if (!loopStarted) {
    loopStarted = true;
    gameState.runtime.lastTime = performance.now();
    requestAnimationFrame(gameLoop);
  }
}

function configurarCliqueCanvas() {
  if (!canvas) return;

  canvas.addEventListener("click", (e) => {
    // Se animação de caixa estiver ativa, clique pula ou fecha
    if (gameState.runtime.estadoAnimacaoCaixa.ativa) {
      pularOuFecharAnimacaoCaixa();
      return;
    }

    if (gameState.runtime.batalha.ativo) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const cx = canvas.width / 2;
    const cy = canvas.height / 2 - 10;
    const hitbox = 95;

    if (
      x > cx - hitbox &&
      x < cx + hitbox &&
      y > cy - hitbox &&
      y < cy + hitbox
    ) {
      executarCliqueMago(x, y, {
        onParticles: criarParticulas,
        onFloatingText: criarFloatingText,
        onLevelUp,
      });
    }
  });
}

function gameLoop(timestamp) {
  // Limita deltaTime para evitar saltos ao trocar de aba
  const rawDelta = timestamp - gameState.runtime.lastTime;
  const deltaTime = Math.min(Math.max(0, rawDelta), 100);
  gameState.runtime.lastTime = timestamp;

  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gameState.runtime.batalha.ativo) {
      desenharAventura(ctx, canvas, deltaTime);
    } else {
      desenharFundo(ctx, canvas);
      desenharMagoIdle(ctx, canvas, deltaTime);
    }

    atualizarParticulas(ctx);
    atualizarFloatingTexts(ctx);

    if (gameState.runtime.estadoAnimacaoCaixa.ativa) {
      desenharAnimacaoCaixa(ctx, canvas, deltaTime);
    }
  }

  atualizarCombo(deltaTime);
  atualizarProducaoPassiva(deltaTime);

  const questsProntas = contarQuestsProntas(gameState);
  atualizarHUD(questsProntas);

  if (getCurrentOpenTab() === "loja") {
    atualizarLojaUI();
  }

  if (timestamp - lastQuestCheck > 1000) {
    lastQuestCheck = timestamp;
    if (getCurrentOpenTab() === "quests") {
      renderizarQuests({ onChange: atualizarTudoLeve, onLevelUp });
    }
  }

  requestAnimationFrame(gameLoop);
}

function bootstrap() {
  renderizarSelecaoElementos();
  configurarCliqueCanvas();
  setupModalEvents();
  setupShopEvents({
    onChange: atualizarTudoLeve,
    onRenderPrestige: () => renderizarLojaPrestige({ onChange: atualizarTudoLeve }),
  });
  setupInventoryEvents({ onChange: atualizarTudoLeve });
  setupLootboxOverlayEvents();
  setupBattlePanelEvents();
  setupRebirthUI({
    onAfterRebirth: () => {
      atualizarTodasTelas();
      if (canvas) criarParticulas(140, canvas.width / 2, canvas.height / 2, true);
    },
  });
  setupSettingsUI({
    onAfterImport: () => {
      syncSettingsUI();
      iniciarJogo(true);
    },
  });

  setOnOpenTabCallback((tabName) => {
    if (tabName === "loja") {
      renderizarLoja({ onChange: atualizarTudoLeve });
      renderizarLojaPrestige({ onChange: atualizarTudoLeve });
    } else if (tabName === "quests") {
      renderizarQuests({ onChange: atualizarTudoLeve, onLevelUp });
    } else if (tabName === "caixas") {
      renderizarCaixas();
    } else if (tabName === "inventario") {
      renderizarInventario({ onChange: atualizarTudoLeve });
    } else if (tabName === "aventuras") {
      renderizarAventuras();
    }
  });

  setBoxCallbacks({
    onChange: atualizarTudoLeve,
    onItemReceived: () => {
      renderizarInventario({ onChange: atualizarTudoLeve });
      atualizarTudoLeve();
    },
    onBurstParticles: (qtd, x, y) => criarParticulas(qtd, x, y, true),
  });

  setBattleCallbacks({
    onChange: atualizarTudoLeve,
    onLevelUp,
    onExit: () => {
      renderizarInventario({ onChange: atualizarTudoLeve });
      renderizarAventuras();
      atualizarTudoLeve();
    },
  });

  // Botão da Intro
  const introBtn = document.getElementById("start-intro-btn");
  const introScreen = document.getElementById("intro-screen");
  if (introBtn && introScreen) {
    introBtn.addEventListener("click", () => {
      initAudio();
      playSound("click");
      playVoiceIntro();
      introScreen.classList.add("hidden");
    });
  }

  // Carrega save (com migração automática + progresso offline)
  const { loaded, offline } = carregarJogo();
  syncSettingsUI();

  if (loaded) {
    iniciarJogo(true);
    if (offline && offline.manaGanha > 0) {
      showToast(
        `Bem-vindo de volta! Em ${formatDuration(offline.segundos)} offline você ganhou +${formatNumber(offline.manaGanha)} Mana!`,
        "info",
        5000,
      );
    }
  }

  // Auto-save a cada 10 segundos e ao sair da página
  setInterval(() => salvarJogo(), 10000);
  window.addEventListener("beforeunload", () => salvarJogo());
}

// Expõe gameState para depuração/testes E2E controlados
window.__MAGE_CLICKER__ = { gameState };

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
