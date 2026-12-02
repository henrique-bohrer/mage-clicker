import {
  gameState,
  SAVE_KEY,
  salvarJogo,
  exportSaveString,
  importSaveString,
  applyStateInto,
} from "../state.js";
import { playSound } from "../systems/audio.js";
import { showToast, showConfirmDialog } from "./toast.js";

export function syncSettingsUI() {
  const volSlider = document.getElementById("sfx-volume-slider");
  const volLabel = document.getElementById("sfx-volume-value");
  const muteBtn = document.getElementById("toggle-mute-btn");
  const voiceToggle = document.getElementById("toggle-voice-btn");

  const { sfxVolume, muted, voiceEnabled } = gameState.settings;
  if (volSlider) volSlider.value = Math.round(sfxVolume * 100);
  if (volLabel) volLabel.textContent = `${Math.round(sfxVolume * 100)}%`;
  if (muteBtn) {
    muteBtn.textContent = muted ? "Som: Desligado" : "Som: Ligado";
    muteBtn.classList.toggle("btn-danger", muted);
    muteBtn.classList.toggle("btn-primary", !muted);
  }
  if (voiceToggle) {
    voiceToggle.textContent = voiceEnabled ? "Vozes: Ligadas" : "Vozes: Desligadas";
    voiceToggle.classList.toggle("btn-primary", voiceEnabled);
  }
}

export function setupSettingsUI({ onAfterImport }) {
  const configBtn = document.getElementById("config-btn");
  const configModal = document.getElementById("config-modal");
  const closeCfgBtn = document.getElementById("close-config-btn");
  const volSlider = document.getElementById("sfx-volume-slider");
  const muteBtn = document.getElementById("toggle-mute-btn");
  const voiceToggle = document.getElementById("toggle-voice-btn");
  const exportBtn = document.getElementById("export-save-btn");
  const importBtn = document.getElementById("import-save-btn");
  const saveTextarea = document.getElementById("save-code-textarea");
  const hardResetBtn = document.getElementById("hard-reset-btn");

  if (configBtn && configModal) {
    configBtn.addEventListener("click", () => {
      syncSettingsUI();
      configModal.classList.remove("hidden");
      playSound("click");
    });
  }

  if (closeCfgBtn && configModal) {
    closeCfgBtn.addEventListener("click", () => {
      configModal.classList.add("hidden");
      playSound("click");
    });
  }

  if (volSlider) {
    volSlider.addEventListener("input", (e) => {
      gameState.settings.sfxVolume = Number(e.target.value) / 100;
      if (gameState.settings.sfxVolume > 0 && gameState.settings.muted) {
        gameState.settings.muted = false;
      }
      syncSettingsUI();
      salvarJogo();
    });
    volSlider.addEventListener("change", () => playSound("click"));
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      gameState.settings.muted = !gameState.settings.muted;
      syncSettingsUI();
      salvarJogo();
      if (!gameState.settings.muted) playSound("click");
    });
  }

  if (voiceToggle) {
    voiceToggle.addEventListener("click", () => {
      gameState.settings.voiceEnabled = !gameState.settings.voiceEnabled;
      syncSettingsUI();
      salvarJogo();
      playSound("click");
    });
  }

  if (exportBtn && saveTextarea) {
    exportBtn.addEventListener("click", async () => {
      try {
        const code = exportSaveString(gameState);
        saveTextarea.value = code;
        saveTextarea.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
          showToast("Código do save copiado!", "success");
        } else {
          showToast("Código gerado na caixa abaixo.", "info");
        }
        playSound("upgrade");
      } catch {
        showToast("Erro ao exportar save.", "error");
        playSound("error");
      }
    });
  }

  if (importBtn && saveTextarea) {
    importBtn.addEventListener("click", async () => {
      const code = saveTextarea.value.trim();
      if (!code) {
        showToast("Cole um código de save primeiro.", "warning");
        playSound("error");
        return;
      }
      try {
        const imported = importSaveString(code);
        const ok = await showConfirmDialog({
          titulo: "Importar Save",
          mensagem: "Isso substituirá seu progresso atual pelo save importado. Continuar?",
          confirmText: "Importar",
          cancelText: "Cancelar",
        });
        if (!ok) return;

        applyStateInto(gameState, imported);
        salvarJogo();
        if (configModal) configModal.classList.add("hidden");
        if (onAfterImport) onAfterImport();
        showToast("Save importado com sucesso!", "success");
        playSound("levelup");
      } catch (err) {
        showToast(err.message || "Código de save inválido.", "error");
        playSound("error");
      }
    });
  }

  if (hardResetBtn) {
    hardResetBtn.addEventListener("click", async () => {
      const ok = await showConfirmDialog({
        titulo: "Reiniciar Tudo?",
        mensagem:
          "Isso apagará TODO o seu progresso, diamantes, equipamentos e prestígio permanentemente!",
        confirmText: "Apagar Tudo",
        cancelText: "Cancelar",
        danger: true,
      });
      if (!ok) return;
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    });
  }

  syncSettingsUI();
}
