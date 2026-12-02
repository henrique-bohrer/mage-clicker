import { gameState } from "../state.js";
import { desenharMago, desenharMonstroSprite } from "./mage.js";
import { criarParticulas } from "./effects.js";
import { avancarSala, aplicarDanoMonstro } from "../systems/adventure.js";
import { formatNumber } from "../ui/format.js";

export function desenharAventura(ctx, canvas, deltaTime) {
  const b = gameState.runtime.batalha;
  if (!b.ativo || !b.aventuraAtual) return;

  // Fundo e chão da dungeon
  ctx.fillStyle = b.aventuraAtual.bg || "#12121a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = b.aventuraAtual.chaoCor || "#1b1b26";
  ctx.fillRect(0, canvas.height / 2 + 54, canvas.width, canvas.height / 2);

  // Linha decorativa do chão
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, canvas.height / 2 + 54, canvas.width, 3);

  // Movimento do Mago entre salas
  if (b.animacaoMagoMovendo) {
    b.xMago += deltaTime * 0.24;
    gameState.runtime.magoScale = 1;
    if (b.xMago > canvas.width + 55) {
      b.xMago = -45;
      avancarSala(false);
    }
  } else {
    b.xMago += (95 - b.xMago) * 0.12;
    if (b.animacaoMagoAtacando > 0) {
      b.xMago += 9;
      b.animacaoMagoAtacando--;
    }
  }

  desenharMago(ctx, b.xMago, canvas.height / 2);

  // Barra de HP + Escudo do Mago no topo esquerdo do Canvas
  if (!b.animacaoMagoMovendo) {
    const barW = 128;
    const barH = 12;
    ctx.fillStyle = "#222";
    ctx.fillRect(12, 12, barW, barH);
    ctx.fillStyle = "#00e676";
    const hpPct = Math.max(0, Math.min(1, b.hpMago / Math.max(1, b.maxHpMago)));
    ctx.fillRect(12, 12, barW * hpPct, barH);
    if (b.escudoMago > 0) {
      const escPct = Math.min(1, b.escudoMago / Math.max(1, b.maxHpMago));
      ctx.fillStyle = "rgba(0, 229, 255, 0.7)";
      ctx.fillRect(12, 24, barW * escPct, 4);
    }
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, barW, barH);

    ctx.font = '8px "Press Start 2P"';
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.fillText(
      `Mago ${Math.floor(b.hpMago)}/${b.maxHpMago}`,
      12,
      38,
    );
  }

  // Monstro, Chefe ou Baú de Evento
  if ((b.salaTipo === "monstro" || b.salaTipo === "boss") && b.monstroAtual) {
    const isBoss = b.salaTipo === "boss";
    const now = gameState.runtime.lastTime;
    const baseSize = isBoss ? 88 : 48;
    const breath = Math.sin(now * (isBoss ? 0.003 : 0.005)) * (isBoss ? 8 : 4);
    const sSize = baseSize + breath;

    desenharMonstroSprite(
      ctx,
      b.xMonstro,
      canvas.height / 2 + 16 + breath / 2,
      sSize,
      b.monstroAtual.cor,
      b.monstroAtual.spriteKey,
    );

    if (isBoss) {
      const barW = 240;
      const barH = 14;
      const hpPct = Math.max(0, b.monstroAtual.hp / Math.max(1, b.monstroAtual.hpMax));
      const barX = canvas.width - barW - 14;
      const barY = 12;

      ctx.fillStyle = "#331111";
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = "#ff2244";
      ctx.fillRect(barX, barY, barW * hpPct, barH);
      ctx.strokeStyle = "#ffd700";
      ctx.strokeRect(barX, barY, barW, barH);

      ctx.font = '9px "Press Start 2P"';
      ctx.fillStyle = "#ffd700";
      ctx.textAlign = "right";
      ctx.fillText(
        `${b.monstroAtual.nome} (${formatNumber(Math.max(0, b.monstroAtual.hp))}/${formatNumber(b.monstroAtual.hpMax)})`,
        canvas.width - 14,
        barY + 28,
      );
    } else {
      const barW = 84;
      const barH = 9;
      const hpPct = Math.max(0, b.monstroAtual.hp / Math.max(1, b.monstroAtual.hpMax));
      ctx.fillStyle = "#331111";
      ctx.fillRect(b.xMonstro - barW / 2, canvas.height / 2 - 44, barW, barH);
      ctx.fillStyle = "#ff3344";
      ctx.fillRect(b.xMonstro - barW / 2, canvas.height / 2 - 44, barW * hpPct, barH);

      ctx.font = '9px "Press Start 2P"';
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.fillText(b.monstroAtual.nome, b.xMonstro, canvas.height / 2 - 52);
    }
  } else if (b.salaTipo === "evento") {
    const evX = canvas.width - 135;
    const evY = canvas.height / 2 + 18;
    ctx.fillStyle = "#8b4513";
    ctx.fillRect(evX, evY, 44, 32);
    ctx.fillStyle = "#ffd700";
    ctx.fillRect(evX - 2, evY + 10, 48, 5);
    ctx.fillRect(evX + 17, evY + 8, 10, 10);

    ctx.font = '9px "Press Start 2P"';
    ctx.fillStyle = "#ffd700";
    ctx.textAlign = "center";
    ctx.fillText("Descanso!", evX + 22, evY - 14);
  } else if (b.salaTipo === "pos_boss") {
    ctx.font = '13px "Press Start 2P"';
    ctx.fillStyle = "#ffd700";
    ctx.textAlign = "center";
    ctx.fillText("CHEFE DERROTADO!", canvas.width / 2 + 30, canvas.height / 2 - 20);
  }

  // Projéteis elementais
  b.projeteis = b.projeteis.filter((proj) => {
    proj.progresso += deltaTime * 0.0036;
    if (proj.progresso >= 1) {
      aplicarDanoMonstro(proj);
      criarParticulas(18, proj.targetX, proj.targetY, true, proj.cor);
      return false;
    }

    const ax = proj.x + (proj.targetX - proj.x) * proj.progresso;
    const ay = proj.y + (proj.targetY - proj.y) * proj.progresso;

    ctx.save();
    if (proj.tipo === "projetil") {
      ctx.fillStyle = proj.cor;
      ctx.beginPath();
      ctx.arc(ax, ay, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 12;
      ctx.shadowColor = proj.cor;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ax, ay, 4, 0, Math.PI * 2);
      ctx.fill();
      if (Math.random() > 0.3) proj.rastro.push({ x: ax, y: ay, vida: 10 });
    } else if (proj.tipo === "raio") {
      ctx.strokeStyle = proj.cor;
      ctx.lineWidth = 3;
      ctx.shadowBlur = 14;
      ctx.shadowColor = proj.cor;
      ctx.beginPath();
      ctx.moveTo(proj.x, proj.y);
      const segs = 5;
      for (let i = 1; i <= segs; i++) {
        let sx = proj.x + ((ax - proj.x) / segs) * i;
        let sy = proj.y + ((ay - proj.y) / segs) * i;
        if (i < segs) {
          sx += (Math.random() - 0.5) * 18;
          sy += (Math.random() - 0.5) * 18;
        }
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    } else if (proj.tipo === "vento") {
      ctx.strokeStyle = proj.cor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ax, ay, 14, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ax - 6, ay, 10, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    ctx.restore();

    if (proj.rastro) {
      proj.rastro = proj.rastro.filter((r) => {
        r.vida--;
        ctx.fillStyle = proj.cor;
        ctx.globalAlpha = r.vida / 10;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        return r.vida > 0;
      });
    }

    return true;
  });

  // Popups de dano
  b.particulasDano = b.particulasDano.filter((p) => {
    p.y += p.vy;
    p.vida--;
    ctx.font = '13px "Press Start 2P"';
    ctx.textAlign = "center";
    ctx.globalAlpha = Math.max(0, p.vida / 34);
    ctx.fillStyle = "#000";
    ctx.fillText(p.texto, p.x + 2, p.y + 2);
    ctx.fillStyle = p.cor || "#ff3344";
    ctx.fillText(p.texto, p.x, p.y);
    ctx.globalAlpha = 1;
    return p.vida > 0;
  });
}
