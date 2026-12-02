import { gameState } from "../state.js";
import { coresElemento } from "../data/elements.js";

export function ajustarCor(corHex, fator) {
  if (!corHex || !corHex.startsWith("#") || corHex.length < 7) return "#ffffff";
  let r = parseInt(corHex.substring(1, 3), 16);
  let g = parseInt(corHex.substring(3, 5), 16);
  let b = parseInt(corHex.substring(5, 7), 16);

  r = Math.min(255, Math.max(0, Math.floor(r * fator)));
  g = Math.min(255, Math.max(0, Math.floor(g * fator)));
  b = Math.min(255, Math.max(0, Math.floor(b * fator)));

  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

export function criarParticulas(qtd, x, y, burst = false, corCustom = null) {
  const cor = corCustom || coresElemento[gameState.elementoSelecionado] || "#ffffff";
  const maxParticulas = 180;
  const list = gameState.runtime.particulas;

  for (let i = 0; i < qtd && list.length < maxParticulas; i++) {
    const velMult = burst ? 2.6 : 1;
    list.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 9 * velMult,
      vy: (burst ? (Math.random() - 0.5) * 9 : -Math.random() * 8) * velMult,
      vida: burst ? 70 : 50,
      maxVida: burst ? 70 : 50,
      cor,
      burst,
    });
  }
}

export function atualizarParticulas(ctx) {
  const list = gameState.runtime.particulas;
  gameState.runtime.particulas = list.filter((p) => {
    if (!p.burst) {
      const targetX = 24;
      const targetY = 24;
      p.vx += (targetX - p.x) * 0.01;
      p.vy += (targetY - p.y) * 0.01;
      p.vx *= 0.9;
      p.vy *= 0.9;
      if (Math.hypot(p.x - targetX, p.y - targetY) < 28) p.vida -= 5;
    } else {
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    p.x += p.vx;
    p.y += p.vy;
    p.vida--;

    ctx.globalAlpha = Math.max(0, p.vida / p.maxVida);
    ctx.fillStyle = p.cor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.burst ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    return p.vida > 0;
  });
}

export function criarFloatingText(texto, x, y, corCustom = null) {
  const list = gameState.runtime.floatingTexts;
  if (list.length > 30) list.shift();
  list.push({
    texto,
    x: x + (Math.random() - 0.5) * 32,
    y,
    vy: -1.7,
    vida: 44,
    maxVida: 44,
    cor: corCustom || coresElemento[gameState.elementoSelecionado] || "#ffffff",
  });
}

export function atualizarFloatingTexts(ctx) {
  ctx.font = '13px "Press Start 2P"';
  ctx.textAlign = "center";

  gameState.runtime.floatingTexts = gameState.runtime.floatingTexts.filter(
    (ft) => {
      ft.y += ft.vy;
      ft.vida--;

      ctx.globalAlpha = Math.max(0, ft.vida / ft.maxVida);
      ctx.fillStyle = "#000";
      ctx.fillText(ft.texto, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.cor;
      ctx.fillText(ft.texto, ft.x, ft.y);
      ctx.globalAlpha = 1;

      return ft.vida > 0;
    },
  );
}
