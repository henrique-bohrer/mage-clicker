import { gameState } from "../state.js";
import { coresElemento } from "../data/elements.js";
import { equipamentosDB, raridades } from "../data/items.js";
import { monsterSprites } from "../data/sprites.js";
import { ajustarCor } from "./effects.js";

export function obterTierMago(level = gameState.level) {
  if (level >= 30) return 3; // Arquimago
  if (level >= 10) return 2; // Adepto
  return 1; // Aprendiz
}

export function desenharFundo(ctx, canvas) {
  const now = gameState.runtime.lastTime;
  ctx.fillStyle = "#09090f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Poeira mágica / estrelas sutis
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 24; i++) {
    const x = (Math.sin(now * 0.0001 + i * 10) * 0.5 + 0.5) * canvas.width;
    const y = (Math.cos(now * 0.00015 + i * 10) * 0.5 + 0.5) * canvas.height;
    const size = Math.sin(now * 0.002 + i) * 1.4 + 1.6;
    ctx.globalAlpha = (Math.sin(now * 0.001 + i) * 0.5 + 0.5) * 0.45;
    ctx.fillRect(x, y, size, size);
  }

  // Aura elemental central
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const auraPulse = Math.sin(now * 0.003) * 18;
  const cor = coresElemento[gameState.elementoSelecionado] || "#8a2be2";
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 195 + auraPulse);
  grad.addColorStop(0, cor + "33");
  grad.addColorStop(1, "transparent");

  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

export function desenharMagoIdle(ctx, canvas, deltaTime) {
  if (gameState.runtime.pulsoMago > 0) {
    gameState.runtime.pulsoMago = Math.max(
      0,
      gameState.runtime.pulsoMago - deltaTime * 0.009,
    );
  }
  gameState.runtime.magoScale = 1 + gameState.runtime.pulsoMago * 0.18;
  desenharMago(ctx, canvas.width / 2, canvas.height / 2 - 10);
}

export function desenharMago(ctx, x, y) {
  const now = gameState.runtime.lastTime;
  const eqs = gameState.equipamentosEquipados;
  const hatEq = equipamentosDB[eqs.hat];
  const robeEq = equipamentosDB[eqs.robe];
  const staffEq = equipamentosDB[eqs.staff];

  ctx.save();
  ctx.translate(x, y);
  ctx.translate(0, Math.sin(now * 0.0025) * 5);

  // Aura baseada na maior raridade equipada (Épico+)
  let auraRank = 0;
  let auraColor = "transparent";
  [hatEq, robeEq, staffEq].forEach((eq) => {
    if (!eq) return;
    const rar = raridades[eq.raridade];
    if (rar && rar.rank > auraRank) {
      auraRank = rar.rank;
      auraColor = rar.cor;
    }
  });

  if (auraRank >= 4) {
    const auraPulse = Math.sin(now * 0.005) * (auraRank * 2);
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 82 + auraPulse);
    grad.addColorStop(0, auraColor + "66");
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(-100, -100, 200, 200);
  }

  ctx.scale(gameState.runtime.magoScale, gameState.runtime.magoScale);

  const ps = 4;
  const offsetX = -16 * ps;
  const offsetY = -16 * ps;

  const C = coresElemento[gameState.elementoSelecionado] || "#8a2be2";
  const L = ajustarCor(C, 1.3);
  const S = "#f4a460";
  const W = "#ffffff";
  const B = "#000000";
  const X = null;

  const tier = obterTierMago();
  const EYE_COLOR = tier >= 2 ? L : B;

  const HC = hatEq ? raridades[hatEq.raridade].cor : C;
  const RC = robeEq ? raridades[robeEq.raridade].cor : C;
  const RC_D = ajustarCor(RC, 0.6);

  const HH = L;
  const RH = L;
  const SH = staffEq ? raridades[staffEq.raridade].cor : L;
  const SC = "#3e2723";

  const BR = "#8b4513";
  const BR_D = "#5c2e0b";

  const HC_Final = eqs.hat === "chapeu_basico" ? BR : HC;
  const RC_Final = eqs.robe === "roupa_basica" ? BR : RC;
  const RC_Dark_Final = eqs.robe === "roupa_basica" ? BR_D : RC_D;

  const makeGrid = () =>
    Array.from({ length: 32 }, () => new Array(32).fill(X));

  // Layer 1: Corpo / Rosto / Barba
  const bodySprite = makeGrid();
  for (let px = 13; px <= 21; px++) bodySprite[13][px] = S;
  for (let px = 13; px <= 21; px++) bodySprite[14][px] = S;
  bodySprite[14][15] = EYE_COLOR;
  bodySprite[14][19] = EYE_COLOR;
  for (let px = 13; px <= 21; px++) bodySprite[15][px] = S;
  for (let px = 13; px <= 21; px++) bodySprite[16][px] = W;
  for (let px = 13; px <= 21; px++) bodySprite[17][px] = W;
  for (let px = 14; px <= 20; px++) bodySprite[18][px] = W;
  for (let px = 15; px <= 19; px++) bodySprite[19][px] = W;
  for (let px = 16; px <= 18; px++) {
    bodySprite[20][px] = W;
    bodySprite[21][px] = W;
  }
  if (tier >= 3) {
    for (let px = 16; px <= 18; px++) {
      bodySprite[22][px] = W;
      bodySprite[23][px] = W;
    }
    bodySprite[24][17] = W;
  }

  // Layer 2: Manto
  const robeSprite = makeGrid();
  robeSprite[18][13] = RC_Final;
  robeSprite[18][21] = RC_Final;
  robeSprite[19][12] = RC_Final;
  robeSprite[19][13] = RC_Final;
  robeSprite[19][20] = RC_Final;
  robeSprite[19][21] = RC_Final;
  [12, 13, 14, 19, 20, 21].forEach((px) => (robeSprite[20][px] = RC_Final));
  [13, 14, 15, 19, 20, 21].forEach((px) => (robeSprite[21][px] = RC_Final));
  for (let py = 22; py <= 30; py++) {
    robeSprite[py][14] = RC_Final;
    robeSprite[py][15] = RC_Final;
    robeSprite[py][19] = RC_Final;
    robeSprite[py][20] = RC_Final;
    robeSprite[py][17] = RH;
    robeSprite[py][16] = RC_Dark_Final;
    robeSprite[py][18] = RC_Dark_Final;
  }
  robeSprite[21][11] = RC_Final;
  robeSprite[21][12] = RC_Final;
  robeSprite[22][11] = RC_Final;
  robeSprite[22][12] = RC_Final;
  bodySprite[21][9] = S;
  bodySprite[21][10] = S;
  bodySprite[22][9] = S;
  bodySprite[22][10] = S;
  [13, 14, 15, 19, 20, 21].forEach((px) => (robeSprite[31][px] = RC_Dark_Final));

  // Layer 3: Chapéu ou Coroa
  const hatSprite = makeGrid();
  if (eqs.hat === "coroa_rei" || eqs.hat === "diadema_arcano") {
    hatSprite[11][14] = HH;
    hatSprite[11][16] = HH;
    hatSprite[11][18] = HH;
    hatSprite[11][20] = HH;
    for (let px = 14; px <= 20; px++) hatSprite[12][px] = HC_Final;
  } else if (eqs.hat) {
    for (let px = 14; px <= 18; px++) hatSprite[4][px] = HC_Final;
    for (let px = 12; px <= 17; px++) hatSprite[5][px] = HC_Final;
    for (let px = 15; px <= 18; px++) hatSprite[6][px] = HC_Final;
    for (let px = 15; px <= 19; px++) {
      hatSprite[7][px] = HC_Final;
      hatSprite[8][px] = HC_Final;
    }
    for (let px = 14; px <= 20; px++) hatSprite[9][px] = HC_Final;
    for (let py = 10; py <= 11; py++) {
      hatSprite[py][14] = B;
      for (let px = 15; px <= 18; px++) hatSprite[py][px] = HH;
      hatSprite[py][19] = B;
      hatSprite[py][20] = B;
    }
    for (let px = 10; px <= 24; px++) hatSprite[12][px] = HC_Final;
  }

  // Layer 4: Cajado
  const staffSprite = makeGrid();
  for (let py = 10; py <= 31; py++) {
    staffSprite[py][8] = SC;
    staffSprite[py][9] = SC;
  }
  for (let py = 15; py <= 17; py++) {
    staffSprite[py][8] = X;
    staffSprite[py][10] = SC;
  }
  staffSprite[8][8] = HH;
  staffSprite[8][9] = HH;
  staffSprite[9][8] = HH;
  staffSprite[9][9] = HH;
  for (let px = 7; px <= 10; px++) {
    staffSprite[6][px] = SH;
    staffSprite[7][px] = SH;
  }

  // Faíscas do cajado
  const sparkles = [
    [2, 8], [3, 8], [2, 9], [3, 9],
    [4, 5], [5, 5], [4, 6], [5, 6],
    [2, 12], [3, 12], [2, 13], [3, 13],
    [6, 12], [7, 12], [6, 13], [7, 13],
  ];
  sparkles.forEach(([py, px]) => (staffSprite[py][px] = C));

  const drawLayer = (layer) => {
    for (let py = 0; py < 32; py++) {
      for (let px = 0; px < 32; px++) {
        const cor = layer[py][px];
        if (cor !== null) {
          ctx.fillStyle = cor;
          ctx.fillRect(offsetX + px * ps, offsetY + py * ps, ps, ps);
        }
      }
    }
  };

  drawLayer(bodySprite);
  drawLayer(robeSprite);
  drawLayer(hatSprite);
  drawLayer(staffSprite);

  ctx.restore();
}

export function desenharMonstroSprite(ctx, centerX, centerY, size, baseColor, spriteKey) {
  const ps = size / 24;
  const startX = centerX - size / 2;
  const startY = centerY - size / 2;
  const template = monsterSprites[spriteKey] || monsterSprites["fantasma"];

  for (let py = 0; py < 24; py++) {
    for (let px = 0; px < 24; px++) {
      const val = template[py][px];
      if (val === 0) continue;

      if (typeof val === "string") {
        ctx.fillStyle = val;
      } else if (val === 1) {
        ctx.fillStyle = "#151525";
      } else if (val === 2) {
        ctx.fillStyle = baseColor;
        ctx.fillRect(startX + px * ps, startY + py * ps, ps + 0.5, ps + 0.5);
        ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
        ctx.fillRect(startX + px * ps, startY + py * ps, ps + 0.5, ps + 0.5);
        continue;
      } else if (val === 3) {
        ctx.fillStyle = baseColor;
        ctx.fillRect(startX + px * ps, startY + py * ps, ps + 0.5, ps + 0.5);
        ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
        ctx.fillRect(startX + px * ps, startY + py * ps, ps + 0.5, ps + 0.5);
        continue;
      } else {
        ctx.fillStyle = baseColor;
      }

      ctx.fillRect(startX + px * ps, startY + py * ps, ps + 0.5, ps + 0.5);
    }
  }
}
