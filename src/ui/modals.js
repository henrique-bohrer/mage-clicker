import { playSound } from "../systems/audio.js";

const TITLES = {
  loja: "Loja de Magia",
  quests: "Quests Progressivas",
  caixas: "Caixas Elementais",
  inventario: "Inventário e Poderes",
  aventuras: "Mapa de Aventuras",
};

let currentTab = null;
let onOpenTabCallback = null;

export function setOnOpenTabCallback(cb) {
  onOpenTabCallback = cb;
}

export function closeMainModal() {
  const modalOverlay = document.getElementById("modal-overlay");
  if (modalOverlay) {
    modalOverlay.classList.add("hidden");
  }
  currentTab = null;
}

export function openMainModal(targetName) {
  const modalOverlay = document.getElementById("modal-overlay");
  const modalBody = document.getElementById("modal-body");
  const modalTitle = document.getElementById("modal-title");
  const contentDiv = document.getElementById(`${targetName}-tab`);
  const storage = document.getElementById("tab-storage");

  if (!modalOverlay || !modalBody || !contentDiv) return;

  // Devolve conteúdos anteriores para o container oculto
  document.querySelectorAll(".tab-content").forEach((c) => {
    c.classList.remove("active");
    if (storage) storage.appendChild(c);
  });

  contentDiv.classList.add("active");
  modalBody.appendChild(contentDiv);
  modalTitle.textContent = TITLES[targetName] || targetName;
  modalOverlay.classList.remove("hidden");
  currentTab = targetName;

  if (onOpenTabCallback) onOpenTabCallback(targetName);
  playSound("click");
}

export function getCurrentOpenTab() {
  return currentTab;
}

export function setupModalEvents() {
  const icons = document.querySelectorAll(".icon-btn[data-target]");
  const closeBtn = document.getElementById("close-modal-btn");
  const modalOverlay = document.getElementById("modal-overlay");

  icons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-target");
      openMainModal(target);
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      closeMainModal();
      playSound("click");
    });
  }

  // Fecha ao clicar no backdrop escuro
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) {
        closeMainModal();
        playSound("click");
      }
    });
  }

  // Tecla ESC fecha modais
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMainModal();
      const cfg = document.getElementById("config-modal");
      if (cfg) cfg.classList.add("hidden");
      const rebirthModal = document.getElementById("rebirth-modal");
      if (rebirthModal) rebirthModal.classList.add("hidden");
    }
  });
}
