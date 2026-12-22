import { INK_PALETTE, WORLD_H, WORLD_W } from '@/constants/gameData';
import type {
  AfterimageEntity,
  BladeDef,
  ProjectileEntity,
  SlashTrail,
  SlicedHalf,
  TargetEntity,
} from '@/types';

export interface SamuraiCatHeroOptions {
  x: number;
  y: number;
  facing: number;
  dashesLeft: number;
  maxDashes: number;
  blade: BladeDef;
  shieldActive: boolean;
  isRush: boolean;
  isSlowMo: boolean;
  timeSec: number;
  afterimages: AfterimageEntity[];
}

export function drawInkBackground(
  ctx: CanvasRenderingContext2D,
  cameraY: number,
  _heightMeters: number,
  _timeSec: number,
  isRush: boolean,
): void {
  // 1. 눈이 편안한 따뜻한 중명도 한지 그라데이션
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  bg.addColorStop(0, isRush ? '#E9D9CE' : INK_PALETTE.paperBg);
  bg.addColorStop(1, INK_PALETTE.paperWarm);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 2. 연주홍 보름달/태양 (패럴랙스)
  const sunY = 175 - ((cameraY * 0.04) % 120);
  ctx.save();
  ctx.fillStyle = isRush ? 'rgba(255, 126, 165, 0.28)' : 'rgba(232, 93, 74, 0.16)';
  ctx.beginPath();
  ctx.arc(WORLD_W * 0.68, sunY, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. 수묵 산 실루엣 (패럴랙스)
  const offset = (-cameraY * 0.12) % 240;
  ctx.save();
  ctx.fillStyle = 'rgba(74, 67, 60, 0.08)';
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  ctx.lineTo(0, WORLD_H - 180 + offset * 0.25);
  ctx.quadraticCurveTo(
    WORLD_W * 0.28,
    WORLD_H - 270 + offset * 0.25,
    WORLD_W * 0.55,
    WORLD_H - 170 + offset * 0.25,
  );
  ctx.quadraticCurveTo(
    WORLD_W * 0.82,
    WORLD_H - 250 + offset * 0.25,
    WORLD_W,
    WORLD_H - 150 + offset * 0.25,
  );
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawTaperedSlashTrail(ctx: CanvasRenderingContext2D, trail: SlashTrail): void {
  const ratio = Math.max(0, trail.life / Math.max(0.001, trail.maxLife));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = trail.glow;
  ctx.globalAlpha = ratio * 0.7;
  ctx.lineWidth = trail.width * 1.7 * ratio;
  ctx.beginPath();
  ctx.moveTo(trail.x1, trail.y1);
  ctx.lineTo(trail.x2, trail.y2);
  ctx.stroke();

  ctx.strokeStyle = trail.color;
  ctx.globalAlpha = ratio;
  ctx.lineWidth = trail.width * ratio;
  ctx.beginPath();
  ctx.moveTo(trail.x1, trail.y1);
  ctx.lineTo(trail.x2, trail.y2);
  ctx.stroke();
  ctx.restore();
}

export function drawDetailedTarget(
  ctx: CanvasRenderingContext2D,
  t: TargetEntity,
  timeSec: number,
  playerX: number,
  playerY: number,
): void {
  const bob = Math.sin(timeSec * 3.2 + t.phase) * 3.5;
  const x = t.x;
  const y = t.y + bob;
  const r = t.radius;

  ctx.save();
  ctx.translate(x, y);

  if (t.kind === 'lantern') {
    // 장난꾸러기 등불 요괴 얼굴
    ctx.fillStyle = INK_PALETTE.lanternRed;
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.95, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 232, 180, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.38);
    ctx.lineTo(r * 0.78, -r * 0.38);
    ctx.moveTo(-r * 0.78, r * 0.42);
    ctx.lineTo(r * 0.78, r * 0.42);
    ctx.stroke();

    ctx.fillStyle = INK_PALETTE.inkDark;
    ctx.fillRect(-7, -r - 3, 14, 5);
    ctx.fillRect(-6, r - 2, 12, 5);

    // 귀여운 눈 + 미소
    ctx.fillStyle = '#FFFDF8';
    ctx.beginPath();
    ctx.arc(-5.5, -1, 3.2, 0, Math.PI * 2);
    ctx.arc(5.5, -1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK_PALETTE.inkDark;
    ctx.beginPath();
    ctx.arc(-5, -1, 1.7, 0, Math.PI * 2);
    ctx.arc(6, -1, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 4, 3.5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (t.kind === 'bomb') {
    // 화약 달마 얼굴 (굵은 눈썹 + 부릅뜬 눈 + 도화선)
    ctx.fillStyle = INK_PALETTE.bombDark;
    ctx.strokeStyle = INK_PALETTE.bombFuse;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 타오르는 심지
    ctx.strokeStyle = '#D9CCB3';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(6, -r - 7, 11, -r - 4);
    ctx.stroke();
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.arc(12, -r - 4, 4.5 + Math.sin(timeSec * 16) * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // 붉은 얼굴 안쪽
    ctx.fillStyle = '#E64B3C';
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 0.68, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // 부릅뜬 눈 + 화난 눈썹
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6, 1, 4.2, 0, Math.PI * 2);
    ctx.arc(6, 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK_PALETTE.inkDark;
    ctx.beginPath();
    ctx.arc(-5.5, 1, 2.1, 0, Math.PI * 2);
    ctx.arc(5.5, 1, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-3, -2.5);
    ctx.moveTo(11, -5);
    ctx.lineTo(3, -2.5);
    ctx.stroke();
  } else if (t.kind === 'gold') {
    // 황금 복고양이(마네키네코) 얼굴!
    ctx.fillStyle = INK_PALETTE.goldBag;
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.5;

    // 고양이 귀
    ctx.beginPath();
    ctx.moveTo(-13, -8);
    ctx.lineTo(-15, -21);
    ctx.lineTo(-4, -15);
    ctx.moveTo(13, -8);
    ctx.lineTo(15, -21);
    ctx.lineTo(4, -15);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 1, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 웃는 눈 (^ ^) + 고양이 입
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6.5, 1, 3.6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6.5, 1, 3.6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // 볼터치 + 작은 방울
    ctx.fillStyle = 'rgba(230, 75, 60, 0.45)';
    ctx.beginPath();
    ctx.arc(-10, 5, 3, 0, Math.PI * 2);
    ctx.arc(10, 5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E64B3C';
    ctx.fillRect(-9, r * 0.62, 18, 4);
  } else if (t.kind === 'sakura') {
    ctx.rotate(timeSec * 1.4);
    ctx.fillStyle = INK_PALETTE.sakuraPink;
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.55, r * 0.38, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FFF3BF';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.kind === 'archer') {
    const aimAngle = Math.atan2(playerY - t.y, playerX - t.x);
    if (t.fireTimer !== undefined && t.fireTimer < 0.65) {
      ctx.save();
      ctx.strokeStyle = 'rgba(230, 75, 60, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(aimAngle) * 180, Math.sin(aimAngle) * 180);
      ctx.stroke();
      ctx.restore();
    }

    // 청옥 닌자 복면 얼굴 + 황금 활
    ctx.fillStyle = '#0F766E';
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 복면 눈 틈새 (어두운 띠 + 빛나는 노란 눈)
    ctx.fillStyle = '#134E4A';
    ctx.beginPath();
    ctx.roundRect(-13, -5, 26, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.ellipse(-5.5, 0, 3.2, 2.2, 0.2, 0, Math.PI * 2);
    ctx.ellipse(5.5, 0, 3.2, 2.2, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 황금 장궁
    ctx.save();
    ctx.rotate(aimAngle);
    ctx.strokeStyle = '#F2B705';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(4, 0, r * 0.98, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  } else if (t.kind === 'shielded') {
    // 무표정한 철갑옷 병사 얼굴 + 은빛 곡면 방패
    const shieldAngle = t.shieldAngle ?? Math.PI / 2;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 투구 챙 + 일자 눈 (- -)
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-13, -10, 26, 5);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-3, 0);
    ctx.moveTo(3, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();

    // 은빛 철방패 아크
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.14, shieldAngle - 1.05, shieldAngle + 1.05);
    ctx.stroke();
  } else if (t.kind === 'boss') {
    // 황금 뿔 2개 + 송곳니 오니 대장 얼굴!
    ctx.fillStyle = '#F2B705';
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, -r * 0.72);
    ctx.lineTo(-24, -r - 14);
    ctx.lineTo(-7, -r * 0.88);
    ctx.moveTo(18, -r * 0.72);
    ctx.lineTo(24, -r - 14);
    ctx.lineTo(7, -r * 0.88);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = t.hitFlash > 0.2 ? '#FFFFFF' : INK_PALETTE.bossPurple;
    ctx.strokeStyle = INK_PALETTE.goldBag;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 오니 눈 & 험상궂은 눈썹
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-11, -3, 5.5, 0, Math.PI * 2);
    ctx.arc(11, -3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK_PALETTE.inkDark;
    ctx.beginPath();
    ctx.arc(-10, -3, 2.6, 0, Math.PI * 2);
    ctx.arc(10, -3, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, -12);
    ctx.lineTo(-5, -7);
    ctx.moveTo(20, -12);
    ctx.lineTo(5, -7);
    ctx.stroke();

    // 입 + 하얀 송곳니 2개
    ctx.fillStyle = INK_PALETTE.inkDark;
    ctx.beginPath();
    ctx.roundRect(-14, 9, 28, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-10, 9);
    ctx.lineTo(-7, 16);
    ctx.lineTo(-4, 9);
    ctx.moveTo(4, 9);
    ctx.lineTo(7, 16);
    ctx.lineTo(10, 9);
    ctx.fill();

    // HP 점 3개
    for (let i = 0; i < t.maxHp; i += 1) {
      ctx.fillStyle = i < t.hp ? '#FFD43B' : 'rgba(30,27,24,0.35)';
      ctx.strokeStyle = INK_PALETTE.inkDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc((i - (t.maxHp - 1) / 2) * 14, -r - 22, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // 가시 철구 (진홍 + 흰색 X 경고)
    ctx.save();
    ctx.rotate(timeSec * 2.2);
    ctx.fillStyle = INK_PALETTE.spikeRed;
    ctx.strokeStyle = INK_PALETTE.inkDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i += 1) {
      const rad = i % 2 === 0 ? r + 6 : r * 0.68;
      const a = (i * Math.PI) / spikes;
      const sx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(5, 5);
    ctx.moveTo(5, -5);
    ctx.lineTo(-5, 5);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawProjectileArrow(ctx: CanvasRenderingContext2D, proj: ProjectileEntity): void {
  const angle = Math.atan2(proj.vy, proj.vx);
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(angle);
  ctx.strokeStyle = proj.parried ? '#F2B705' : '#E64B3C';
  ctx.lineWidth = proj.parried ? 4 : 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();

  ctx.fillStyle = proj.parried ? '#FFF3BF' : '#1E1B18';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(5, -5);
  ctx.lineTo(5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSamuraiCatHero(ctx: CanvasRenderingContext2D, opts: SamuraiCatHeroOptions): void {
  const { x, y, facing, dashesLeft, maxDashes, blade, shieldActive, isRush, timeSec, afterimages } =
    opts;

  for (const img of afterimages) {
    if (img.alpha <= 0.02) continue;
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.3;
    ctx.fillStyle = blade.trailPrimary;
    ctx.beginPath();
    ctx.arc(img.x, img.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);

  if (isRush) {
    ctx.fillStyle = 'rgba(255, 126, 165, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 34 + Math.sin(timeSec * 20) * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (shieldActive) {
    ctx.strokeStyle = INK_PALETTE.shieldJade;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(timeSec * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 휘날리는 머플러
  ctx.strokeStyle = blade.scarfColor;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.quadraticCurveTo(
    -facing * 18,
    10 + Math.sin(timeSec * 14) * 5,
    -facing * 30,
    18,
  );
  ctx.stroke();

  // 고양이 얼굴 (초기안 시그니처)
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK_PALETTE.inkDark;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(-14, -20);
  ctx.lineTo(-3, -14);
  ctx.moveTo(12, -8);
  ctx.lineTo(14, -20);
  ctx.lineTo(3, -14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = blade.scarfColor;
  ctx.fillRect(-14, -10, 28, 4.5);

  ctx.fillStyle = INK_PALETTE.inkDark;
  ctx.beginPath();
  ctx.arc(-5, 0, 2.3, 0, Math.PI * 2);
  ctx.arc(5, 0, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // 잔여 대시 표시 점
  const startOffset = -((maxDashes - 1) * 10) / 2;
  for (let i = 0; i < maxDashes; i += 1) {
    ctx.fillStyle = i < dashesLeft ? blade.trailPrimary : 'rgba(30,27,24,0.2)';
    ctx.beginPath();
    ctx.arc(startOffset + i * 10, 25, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawInkMistWave(
  ctx: CanvasRenderingContext2D,
  mistY: number,
  timeSec: number,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(178, 58, 58, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, mistY + 260);
  ctx.lineTo(0, mistY);
  for (let x = 0; x <= WORLD_W; x += 26) {
    const wave = Math.sin(x * 0.05 + timeSec * 4) * 7;
    ctx.lineTo(x, mistY + wave);
  }
  ctx.lineTo(WORLD_W, mistY + 260);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSlicedSpriteHalf(ctx: CanvasRenderingContext2D, h: SlicedHalf): void {
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(h.angle);
  ctx.globalAlpha = Math.max(0, h.life / Math.max(0.001, h.maxLife));
  ctx.fillStyle = h.color;
  ctx.strokeStyle = INK_PALETTE.inkDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, h.radius, h.side === 1 ? 0 : Math.PI, h.side === 1 ? Math.PI : Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
