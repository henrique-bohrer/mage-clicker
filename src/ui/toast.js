// Sistema de notificações Toast e Modal de Confirmação pixel-art (substituindo alert/confirm)

let toastContainer = null;

function ensureToastContainer() {
  if (typeof document === "undefined") return null;
  if (!toastContainer) {
    toastContainer = document.getElementById("toast-container");
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.id = "toast-container";
      document.body.appendChild(toastContainer);
    }
  }
  return toastContainer;
}

export function showToast(mensagem, tipo = "info", duracao = 3200) {
  const container = ensureToastContainer();
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `pixel-toast toast-${tipo}`;
  toast.textContent = mensagem;
  container.appendChild(toast);

  // Limita no máximo 4 toasts simultâneos
  while (container.children.length > 4) {
    container.firstChild.remove();
  }

  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, duracao);
}

export function showConfirmDialog({
  titulo = "Confirmar",
  mensagem = "",
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  danger = false,
}) {
  return new Promise((resolve) => {
    const overlay = document.getElementById("confirm-modal");
    const titleEl = document.getElementById("confirm-modal-title");
    const msgEl = document.getElementById("confirm-modal-msg");
    const okBtn = document.getElementById("confirm-ok-btn");
    const cancelBtn = document.getElementById("confirm-cancel-btn");

    if (!overlay || !okBtn || !cancelBtn) {
      resolve(true);
      return;
    }

    titleEl.textContent = titulo;
    msgEl.textContent = mensagem;
    okBtn.textContent = confirmText;
    cancelBtn.textContent = cancelText;
    okBtn.className = danger ? "btn-pixel btn-danger" : "btn-pixel btn-primary";

    const cleanup = (result) => {
      overlay.classList.add("hidden");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(result);
    };

    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
    overlay.classList.remove("hidden");
  });
}
