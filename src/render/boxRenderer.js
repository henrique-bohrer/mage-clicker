import { gameState } from "../state.js";
import { raridades } from "../data/items.js";
import { revelarCaixaAgora } from "../systems/lootbox.js";

export function desenharCaixaSprite(ctx, x, y, material, aberta) {
  let corPrincipal = "#8b4513";
  let corDetalhe = "#a0522d";
  let corBorda = "#5c3317";

  if (material === "ferro") {
    corPrincipal = "#888899";
    corDetalhe = "#b0b8c5";
    corBorda = "#4e5460";
  } else if (material === "magica") {
    corPrincipal = "#5b1a8a";
    corDetalhe = "#9933ff";
    corBorda = "#2a0050";
  }

  const size = 68;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);

  ctx.fillStyle = corBorda;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = corPrincipal;
  ctx.fillRect(4, 4, size - 8, size - 8);
  ctx.fillStyle = corDetalhe;
  ctx.fillRect(10, 10, size - 20, size - 20);

  if (aberta) {
    ctx.fillStyle = corBorda;
    ctx.fillRect(0, -32, size, 32);
    ctx.fillStyle = corPrincipal;
    ctx.fillRect(4, -28, size - 8, 28);
    ctx.fillStyle = "#08080c";
    ctx.fillRect(4, 4, size - 8, size - 8);
  } else {
    ctx.fillStyle = corBorda;
    ctx.fillRect(0, size / 2 - 5, size, 10);
    ctx.fillStyle = "#ffd700";
    ctx.fillRect(size / 2 - 9, size / 2 - 9, 18, 18);
    ctx.fillStyle = "#000";
    ctx.fillRect(size / 2 - 2, size / 2 - 3, 4, 7);
  }

  if (material === "magica" && !aberta) {
    ctx.shadowBlur = 16;
    ctx.shadowColor = "#c77dff";
    ctx.strokeStyle = "#d580ff";
    ctx.lineWidth = 2;
    ctx.strokeRect(size / 2 - 14, size / 2 - 14, 28, 28);
  }

  ctx.restore();
}

export function desenharItemSprite(ctx, x, y, tipo, cor) {
  const size = 36;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.fillStyle = cor;
  ctx.shadowBlur = 12;
  ctx.shadowColor = cor;

  if (tipo === "hat") {
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(36, 26);
    ctx.lineTo(0, 26);
    ctx.fill();
    ctx.fillRect(0, 26, 36, 8);
  } else if (tipo === "robe") {
    ctx.fillRect(9, 0, 18, 9);
    ctx.fillRect(4, 9, 28, 27);
  } else if (tipo === "staff") {
    ctx.fillStyle = "#8b4513";
    ctx.fillRect(16, 10, 5, 26);
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.arc(18, 9, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(18, 18, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(13, 13, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function desenharAnimacaoCaixa(ctx, canvas, deltaTime) {
  const anim = gameState.runtime.estadoAnimacaoCaixa;
  if (!anim.ativa) return;

  anim.tempoAtual += deltaTime;

  ctx.fillStyle = "rgba(5, 5, 10, 0.9)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2 - 10;

  if (anim.fase === 0) {
    if (anim.tempoAtual >= anim.tempoMax) {
      revelarCaixaAgora();
      return;
    }

    const progresso = anim.tempoAtual / anim.tempoMax;
    const tremor = progresso * 12;
    const ox = (Math.random() - 0.5) * tremor;
    const oy = (Math.random() - 0.5) * tremor;

    if (anim.material === "magica") {
      ctx.globalAlpha = progresso * 0.5;
      ctx.fillStyle = "#aa00ff";
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 55 + progresso * 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    desenharCaixaSprite(ctx, cx + ox, cy + oy, anim.material, false);
    return;
  }

  // Fase 1: Revelação (fica aberta até o usuário clicar nos botões de ação ou no Canvas)
  const rar = raridades[anim.raridadeGanha] || raridades.comum;
  const corRar = rar.cor;

  desenharCaixaSprite(ctx, cx, cy + 44, anim.material, true);

  // Raios giratórios de raridade
  ctx.save();
  ctx.translate(cx, cy - 28);
  ctx.rotate(anim.tempoAtual * 0.0018);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = corRar;
    ctx.globalAlpha = 0.28;
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -105);
    ctx.lineTo(10, -105);
    ctx.fill();
  }
  ctx.restore();

  const floatY = Math.sin(anim.tempoAtual * 0.005) * 6;
  ctx.textAlign = "center";

  ctx.fillStyle = corRar;
  ctx.font = '15px "Press Start 2P"';
  ctx.fillText(rar.nome.toUpperCase(), cx, cy - 105);

  ctx.fillStyle = "#fff";
  ctx.font = '11px "Press Start 2P"';
  ctx.fillText(anim.itemSorteado?.nome || "Item", cx, cy - 82);

  ctx.fillStyle = "#aaa";
  ctx.font = '8px "Press Start 2P"';
  ctx.fillText(
    anim.isPoder ? "Poder Elemental" : "Equipamento",
    cx,
    cy - 65,
  );

  desenharItemSprite(ctx, cx, cy - 28 + floatY, anim.itemSorteado?.tipo, corRar);
}
