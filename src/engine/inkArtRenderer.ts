import { INK_PALETTE, WORLD_H, WORLD_W } from '@/constants/gameData';
import {
  drawStylizedSamuraiCat,
  drawStylizedYokaiTarget,
  makePreviewTargetEntity,
} from '@/engine/stylizedCharacterArt';
import type {
  AfterimageEntity,
  AltitudeZoneId,
  BladeDef,
  CatSkinId,
  ProjectileEntity,
  SlashTrail,
  SlicedHalf,
  TargetEntity,
} from '@/types';

export interface AltitudeZoneDef {
  id: AltitudeZoneId;
  index: number;
  name: string;
  badge: string;
  bgTop: string;
  bgBottom: string;
  sunColor: string;
  mountainColor: string;
  petalColor: string;
}

const ALTITUDE_ZONES: readonly AltitudeZoneDef[] = [
  {
    id: 'sakura_village',
    index: 1,
    name: '벚꽃 마을',
    badge: '🌸 벚꽃 마을',
    bgTop: '#F7F4EE',
    bgBottom: '#ECE5D8',
    sunColor: 'rgba(232, 93, 74, 0.13)',
    mountainColor: 'rgba(74, 67, 60, 0.06)',
    petalColor: 'rgba(244, 114, 182, 0.42)',
  },
  {
    id: 'sunset_bamboo',
    index: 2,
    name: '노을 대나무숲',
    badge: '🌅 노을 대나무숲',
    bgTop: '#F5E8D8',
    bgBottom: '#E9D2BA',
    sunColor: 'rgba(217, 83, 47, 0.17)',
    mountainColor: 'rgba(92, 58, 38, 0.08)',
    petalColor: 'rgba(245, 158, 11, 0.42)',
  },
  {
    id: 'moonlit_shrine',
    index: 3,
    name: '월야 신사',
    badge: '🌙 월야 신사',
    bgTop: '#E4EAF2',
    bgBottom: '#D2DCE8',
    sunColor: 'rgba(255, 248, 214, 0.55)',
    mountainColor: 'rgba(51, 65, 85, 0.09)',
    petalColor: 'rgba(148, 163, 184, 0.45)',
  },
  {
    id: 'blood_citadel',
    index: 4,
    name: '혈월 성채',
    badge: '🔥 혈월 성채',
    bgTop: '#EFE1DF',
    bgBottom: '#DEC6C3',
    sunColor: 'rgba(190, 42, 52, 0.22)',
    mountainColor: 'rgba(46, 36, 38, 0.10)',
    petalColor: 'rgba(225, 29, 72, 0.38)',
  },
  {
    id: 'celestial_clouds',
    index: 5,
    name: '천상 운해',
    badge: '✨ 천상 운해',
    bgTop: '#FBF8EE',
    bgBottom: '#F0E6CC',
    sunColor: 'rgba(234, 179, 8, 0.20)',
    mountainColor: 'rgba(132, 118, 92, 0.07)',
    petalColor: 'rgba(250, 204, 21, 0.44)',
  },
  {
    id: 'abyss_eclipse',
    index: 6,
    name: '무간 월식',
    badge: '🌑 무간 월식',
    bgTop: '#DDD5E6',
    bgBottom: '#C9BDD6',
    sunColor: 'rgba(159, 18, 57, 0.28)',
    mountainColor: 'rgba(30, 20, 42, 0.13)',
    petalColor: 'rgba(244, 63, 94, 0.48)',
  },
] as const;

const ZONE_THRESHOLDS = [80, 160, 260, 380, 750] as const;

export function getAltitudeZone(heightMeters: number): AltitudeZoneDef {
  if (heightMeters < 80) return ALTITUDE_ZONES[0];
  if (heightMeters < 160) return ALTITUDE_ZONES[1];
  if (heightMeters < 260) return ALTITUDE_ZONES[2];
  if (heightMeters < 380) return ALTITUDE_ZONES[3];
  if (heightMeters < 750) return ALTITUDE_ZONES[4];
  return ALTITUDE_ZONES[5];
}

const parseHex = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
};

const lerpHex = (a: string, b: string, t: number): string => {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${bl})`;
};

export type HeroAnimState = 'idle' | 'aim' | 'slash' | 'ascend' | 'fall' | 'hurt';

export interface SamuraiCatHeroOptions {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  facing: number;
  dashesLeft: number;
  maxDashes: number;
  blade: BladeDef;
  skinId?: CatSkinId;
  shieldActive: boolean;
  isRush: boolean;
  isSlowMo: boolean;
  animState?: HeroAnimState;
  slashAnimProgress?: number;
  slashAngle?: number;
  slashSwingDir?: 1 | -1;
  aimAngle?: number;
  combo?: number;
  timeSec: number;
  afterimages: AfterimageEntity[];
}

export function drawInkBackground(
  ctx: CanvasRenderingContext2D,
  cameraY: number,
  heightMeters: number,
  timeSec: number,
  isRush: boolean,
  worldH: number = WORLD_H,
): void {
  const zone = getAltitudeZone(heightMeters);
  const zoneIdx = zone.index - 1;
  let topColor = zone.bgTop;
  let bottomColor = zone.bgBottom;

  if (zoneIdx < ZONE_THRESHOLDS.length) {
    const nextBoundary = ZONE_THRESHOLDS[zoneIdx];
    const distToNext = nextBoundary - heightMeters;
    if (distToNext > 0 && distToNext < 14) {
      const t = 1 - distToNext / 14;
      const nextZone = ALTITUDE_ZONES[zoneIdx + 1];
      topColor = lerpHex(zone.bgTop, nextZone.bgTop, t);
      bottomColor = lerpHex(zone.bgBottom, nextZone.bgBottom, t);
    }
  }

  const bg = ctx.createLinearGradient(0, 0, 0, worldH);
  bg.addColorStop(0, isRush ? '#E9D9CE' : topColor);
  bg.addColorStop(1, bottomColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, worldH);

  const sunX = WORLD_W * 0.68;
  const sunY = 175 - ((cameraY * 0.04) % 120);
  ctx.save();
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 36, sunX, sunY, 150);
  sunGlow.addColorStop(0, isRush ? 'rgba(255, 126, 165, 0.34)' : zone.sunColor);
  sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isRush ? 'rgba(255, 126, 165, 0.28)' : zone.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 82, 0, Math.PI * 2);
  ctx.fill();

  const cloudDrift = (timeSec * 8) % (WORLD_W + 220);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  for (let i = 0; i < 2; i += 1) {
    const cx = ((cloudDrift + i * 230) % (WORLD_W + 220)) - 110;
    const cy = 110 + i * 190 - ((cameraY * 0.03) % 140);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 86, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (zone.id === 'moonlit_shrine') {
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 102 + Math.sin(timeSec * 1.4) * 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 230, 0.45)';
    const stars = [
      [54, 110],
      [118, 72],
      [196, 126],
      [340, 88],
      [82, 194],
      [310, 210],
    ];
    for (let i = 0; i < stars.length; i += 1) {
      const [sx, sy] = stars[i];
      const r = 1.4 + Math.sin(timeSec * 2.4 + i) * 0.6;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.6, r), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (zone.id === 'blood_citadel') {
    ctx.strokeStyle = 'rgba(190, 42, 52, 0.24)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 96 + Math.sin(timeSec * 2.2) * 3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (zone.id === 'celestial_clouds') {
    ctx.strokeStyle = 'rgba(230, 175, 46, 0.26)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 102, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230, 175, 46, 0.16)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 122 + Math.sin(timeSec * 1.6) * 4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (zone.id === 'abyss_eclipse') {
    ctx.fillStyle = 'rgba(24, 18, 30, 0.55)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 74 + Math.sin(timeSec * 2.4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  if (zone.id === 'sunset_bamboo') {
    const bambooOffset = (-cameraY * 0.08) % 160;
    ctx.save();
    ctx.strokeStyle = 'rgba(84, 56, 36, 0.10)';
    ctx.lineWidth = 7;
    const stalks = [26, 52, WORLD_W - 48, WORLD_W - 22];
    for (const bx of stalks) {
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + (bx < WORLD_W / 2 ? 4 : -4), worldH);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let ny = bambooOffset; ny < worldH; ny += 80) {
        ctx.beginPath();
        ctx.moveTo(bx - 6, ny);
        ctx.lineTo(bx + 6, ny);
        ctx.stroke();
      }
      ctx.lineWidth = 7;
    }
    ctx.restore();
  } else if (zone.id === 'celestial_clouds') {
    const drift = (timeSec * 12) % (WORLD_W + 160);
    ctx.save();
    ctx.fillStyle = 'rgba(255, 252, 242, 0.42)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((drift + i * 165) % (WORLD_W + 160)) - 80;
      const cy = 150 + i * 155;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 68, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy - 8, 42, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const farOffset = (-cameraY * 0.06) % 240;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = zone.mountainColor;
  ctx.beginPath();
  ctx.moveTo(0, worldH);
  ctx.lineTo(0, worldH - 220 + farOffset * 0.2);
  ctx.quadraticCurveTo(
    WORLD_W * 0.36,
    worldH - 315 + farOffset * 0.2,
    WORLD_W * 0.68,
    worldH - 210 + farOffset * 0.2,
  );
  ctx.quadraticCurveTo(
    WORLD_W * 0.88,
    worldH - 275 + farOffset * 0.2,
    WORLD_W,
    worldH - 195 + farOffset * 0.2,
  );
  ctx.lineTo(WORLD_W, worldH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const offset = (-cameraY * 0.14) % 240;
  ctx.save();
  ctx.fillStyle = zone.mountainColor;
  ctx.beginPath();
  ctx.moveTo(0, worldH);
  ctx.lineTo(0, worldH - 180 + offset * 0.25);
  ctx.quadraticCurveTo(
    WORLD_W * 0.28,
    worldH - 270 + offset * 0.25,
    WORLD_W * 0.55,
    worldH - 170 + offset * 0.25,
  );
  ctx.quadraticCurveTo(
    WORLD_W * 0.82,
    worldH - 250 + offset * 0.25,
    WORLD_W,
    worldH - 150 + offset * 0.25,
  );
  ctx.lineTo(WORLD_W, worldH);
  ctx.closePath();
  ctx.fill();

  if (zone.id === 'moonlit_shrine') {
    const tx = WORLD_W * 0.26;
    const ty = worldH - 222 + offset * 0.25;
    ctx.fillRect(tx - 16, ty - 26, 32, 4);
    ctx.fillRect(tx - 13, ty - 18, 26, 3);
    ctx.fillRect(tx - 10, ty - 24, 3.5, 26);
    ctx.fillRect(tx + 6.5, ty - 24, 3.5, 26);
  } else if (zone.id === 'blood_citadel') {
    const cx = WORLD_W * 0.78;
    const cy = worldH - 208 + offset * 0.25;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx - 18, cy - 16);
    ctx.lineTo(cx - 24, cy - 16);
    ctx.lineTo(cx, cy - 30);
    ctx.lineTo(cx + 24, cy - 16);
    ctx.lineTo(cx + 18, cy - 16);
    ctx.lineTo(cx + 24, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawTaperedSlashTrail(ctx: CanvasRenderingContext2D, trail: SlashTrail): void {
  const ratio = Math.max(0, trail.life / Math.max(0.001, trail.maxLife));
  const dx = trail.x2 - trail.x1;
  const dy = trail.y2 - trail.y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

  const angle = Math.atan2(dy, dx);
  const halfW = trail.width * 0.78 * ratio;

  ctx.save();
  ctx.translate(trail.x1, trail.y1);
  ctx.rotate(angle);

  // 넓은 발광 아우라 (블룸 레이어)
  ctx.globalAlpha = ratio * 0.28;
  ctx.fillStyle = trail.color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.56, -halfW * 2.9, len, 0);
  ctx.quadraticCurveTo(len * 0.56, halfW * 2.9, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = ratio * 0.58;
  ctx.fillStyle = trail.glow;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.58, -halfW * 2.0, len, 0);
  ctx.quadraticCurveTo(len * 0.58, halfW * 2.0, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = ratio * 0.96;
  ctx.fillStyle = trail.color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.62, -halfW * 1.18, len, 0);
  ctx.quadraticCurveTo(len * 0.62, halfW * 1.18, 0, 0);
  ctx.closePath();
  ctx.fill();

  // 날카로운 순백 중심 검기
  ctx.globalAlpha = ratio;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(len * 0.08, 0);
  ctx.quadraticCurveTo(len * 0.65, -halfW * 0.48, len, 0);
  ctx.quadraticCurveTo(len * 0.65, halfW * 0.48, len * 0.08, 0);
  ctx.closePath();
  ctx.fill();

  // 궤적 주변 수묵 비말(잉크 스플래터)
  ctx.fillStyle = 'rgba(28, 25, 23, 0.55)';
  ctx.globalAlpha = ratio * 0.55;
  for (let i = 1; i <= 4; i += 1) {
    const px = len * (0.18 + i * 0.17);
    const py = (i % 2 === 0 ? -1 : 1) * (halfW * 1.1 + (i % 3) * 5);
    const dr = (1.6 + (i % 2) * 1.3) * ratio;
    ctx.beginPath();
    ctx.arc(px, py, dr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 검끝 다이아몬드 섬광 글린트
  if (ratio > 0.25) {
    const tipSize = (10 + halfW * 0.55) * ratio;
    ctx.translate(len * 0.92, 0);
    ctx.globalAlpha = ratio;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -tipSize);
    ctx.lineTo(tipSize * 0.26, -tipSize * 0.26);
    ctx.lineTo(tipSize, 0);
    ctx.lineTo(tipSize * 0.26, tipSize * 0.26);
    ctx.lineTo(0, tipSize);
    ctx.lineTo(-tipSize * 0.26, tipSize * 0.26);
    ctx.lineTo(-tipSize, 0);
    ctx.lineTo(-tipSize * 0.26, -tipSize * 0.26);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function drawRadialSpeedLines(
  ctx: CanvasRenderingContext2D,
  worldH: number,
  timeSec: number,
  intensity: number,
  color: string = '#FFFFFF',
): void {
  if (intensity <= 0.02) return;
  const cx = WORLD_W / 2;
  const cy = worldH * 0.48;
  const count = 18;
  const outerR = Math.hypot(WORLD_W, worldH) * 0.58;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i += 1) {
    const baseAngle = (i * Math.PI * 2) / count;
    const jitter = Math.sin(timeSec * 22 + i * 7.3) * 0.06;
    const a = baseAngle + jitter;
    const innerR = 128 + ((i * 37 + Math.floor(timeSec * 140)) % 75) * (1 - intensity * 0.35);
    ctx.globalAlpha = intensity * (0.28 + (i % 3) * 0.14);
    ctx.lineWidth = (1.6 + (i % 2) * 1.4) * (0.7 + intensity * 0.5);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    ctx.stroke();
  }
  ctx.restore();
}

export interface CrossSlashBeam {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  color: string;
  cross: boolean;
  life: number;
  maxLife: number;
}

export function drawCrossSlashBeam(ctx: CanvasRenderingContext2D, beam: CrossSlashBeam): void {
  const ratio = Math.max(0, beam.life / Math.max(0.001, beam.maxLife));
  const angles = beam.cross ? [beam.angle, beam.angle + Math.PI / 2] : [beam.angle];
  const halfLen = beam.length * 0.5 * (1 + (1 - ratio) * 0.35);
  const w = beam.width * ratio;

  ctx.save();
  ctx.translate(beam.x, beam.y);
  for (const a of angles) {
    ctx.save();
    ctx.rotate(a);

    // 외곽 컬러 광채
    ctx.globalAlpha = ratio * 0.72;
    ctx.fillStyle = beam.color;
    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.quadraticCurveTo(0, -w * 1.9, halfLen, 0);
    ctx.quadraticCurveTo(0, w * 1.9, -halfLen, 0);
    ctx.closePath();
    ctx.fill();

    // 순백 일섬 코어
    ctx.globalAlpha = ratio;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.92, 0);
    ctx.quadraticCurveTo(0, -w * 0.72, halfLen * 0.92, 0);
    ctx.quadraticCurveTo(0, w * 0.72, -halfLen * 0.92, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawDetailedTarget(
  ctx: CanvasRenderingContext2D,
  t: TargetEntity,
  timeSec: number,
  playerX: number,
  playerY: number,
): void {
  const bob = Math.sin(timeSec * 3.0 + t.phase) * 3.0;
  const x = t.x;
  const y = t.y + bob;
  const r = t.radius;

  ctx.save();
  ctx.translate(x, y);

  if (t.kind !== 'phantom' || !t.isPhasedOut) {
    ctx.fillStyle = 'rgba(28, 25, 23, 0.1)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.98, r * 0.72, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStylizedYokaiTarget(ctx, t, timeSec, playerX, playerY);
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

function drawHeroDashPips(
  ctx: CanvasRenderingContext2D,
  dashesLeft: number,
  maxDashes: number,
  accentColor: string,
  timeSec: number,
  dotY: number,
): void {
  const spacing = 11;
  const startOffset = -((maxDashes - 1) * spacing) / 2;
  for (let i = 0; i < maxDashes; i += 1) {
    const px = startOffset + i * spacing;
    const ready = i < dashesLeft;
    const isLast = dashesLeft === 1 && i === 0;
    const size = ready ? 4.2 : 3.4;

    ctx.save();
    ctx.translate(px, dotY);
    if (isLast) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 10);
      ctx.strokeStyle = `rgba(234, 88, 12, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 1.4;
      const r = 6.2 + pulse * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.85, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.85, 0);
    ctx.closePath();

    if (ready) {
      ctx.fillStyle = isLast ? '#EA580C' : accentColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(38, 34, 30, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawSamuraiCatHero(ctx: CanvasRenderingContext2D, opts: SamuraiCatHeroOptions): void {
  const {
    x,
    y,
    vx = 0,
    vy = 0,
    facing,
    dashesLeft,
    maxDashes,
    blade,
    skinId = 'classic',
    shieldActive,
    isRush,
    animState = 'idle',
    slashAnimProgress = 0,
    slashAngle = -Math.PI / 2,
    slashSwingDir = 1,
    aimAngle = -Math.PI / 2,
    combo = 0,
    timeSec,
    afterimages,
  } = opts;

  for (const img of afterimages) {
    if (img.alpha <= 0.02) continue;
    ctx.save();
    ctx.translate(img.x, img.y);
    ctx.globalAlpha = img.alpha * 0.28;
    ctx.fillStyle = blade.trailPrimary;
    ctx.beginPath();
    ctx.arc(0, 2, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = img.alpha * 0.36;
    if (img.facing < 0) ctx.scale(-1, 1);
    drawStylizedSamuraiCat(ctx, {
      skinId,
      blade,
      animState: 'slash',
      timeSec,
      slashProgress: 0.65,
      slashSwingDir,
    });
    ctx.restore();
  }

  ctx.save();

  const hoverOffsetY = animState === 'idle' ? Math.sin(timeSec * 4.2) * 3.8 : 0;
  ctx.translate(x, y + hoverOffsetY);

  if (animState === 'idle') {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.8);
    ctx.strokeStyle = `rgba(214, 83, 124, ${0.16 + pulse * 0.16})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 25, 17 + pulse * 4, 4.5 + pulse * 1.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (animState === 'aim') {
    const charge = (timeSec * 2.4) % 1;
    const ringR = 45 - charge * 20;
    ctx.strokeStyle = blade.trailPrimary;
    ctx.globalAlpha = 0.22 + charge * 0.42;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (let i = 0; i < 4; i += 1) {
      const a = timeSec * 4.5 + (i * Math.PI) / 2;
      const dist = 35 - ((timeSec * 38 + i * 9) % 23);
      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : blade.trailPrimary;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (animState === 'ascend') {
    ctx.save();
    ctx.strokeStyle = isRush ? 'rgba(244, 114, 182, 0.55)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * (17 + (i >= 2 ? 8 : 0));
      const sy = -14 + ((timeSec * 180 + i * 21) % 36);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + 15);
      ctx.stroke();
    }
    ctx.restore();
  } else if (animState === 'fall') {
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i += 2) {
      const fy = -22 - ((timeSec * 90 + (i > 0 ? 12 : 0)) % 18);
      ctx.beginPath();
      ctx.moveTo(i * 15, fy);
      ctx.lineTo(i * 15, fy - 10);
      ctx.stroke();
    }
    ctx.restore();
  } else if (animState === 'hurt') {
    // 피격 방사형 충격 스파크 & 붉은 경고 링
    const flash = 0.55 + 0.45 * Math.sin(timeSec * 36);
    ctx.save();
    ctx.strokeStyle = `rgba(225, 29, 72, ${0.45 + flash * 0.4})`;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3 + 0.25;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a) * 29, Math.sin(a) * 29);
      ctx.stroke();
    }
    ctx.restore();
  }

  let tilt = Math.max(-0.26, Math.min(0.26, vx * 0.0011));
  let scaleX = 1;
  let scaleY = 1;

  if (animState === 'hurt') {
    const shudder = Math.sin(timeSec * 44) * 0.08;
    tilt = -facing * 0.36 + shudder;
    scaleX = 1.08;
    scaleY = 0.91;
  } else if (animState === 'idle') {
    const breath = Math.sin(timeSec * 4.2);
    tilt = Math.sin(timeSec * 2.1) * 0.025;
    scaleX = 1 + breath * 0.025;
    scaleY = 1 - breath * 0.025;
  } else if (animState === 'aim') {
    const crouchPulse = Math.sin(timeSec * 14) * 0.02;
    tilt = Math.max(-0.25, Math.min(0.25, Math.cos(aimAngle) * 0.2));
    scaleX = 1.09 + crouchPulse;
    scaleY = 0.89 - crouchPulse;
  } else if (animState === 'slash') {
    const swingEase = 1 - (1 - slashAnimProgress) * (1 - slashAnimProgress);
    const whip = Math.sin(slashAnimProgress * Math.PI);
    tilt = slashSwingDir * (-0.28 + swingEase * 0.56);
    scaleX = 1 + whip * 0.16;
    scaleY = 1 - whip * 0.11;
  } else if (animState === 'ascend') {
    const liftRatio = Math.min(1, Math.abs(vy) / 540);
    scaleX = 1 - liftRatio * 0.08;
    scaleY = 1 + liftRatio * 0.12;
  } else if (animState === 'fall') {
    tilt += Math.sin(timeSec * 9) * 0.045;
    scaleX = 1.05;
    scaleY = 0.95;
  }

  ctx.save();
  ctx.rotate(tilt);
  ctx.scale(scaleX, scaleY);

  if (isRush) {
    const pulse = Math.sin(timeSec * 22) * 5;
    ctx.fillStyle = 'rgba(255, 126, 165, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 2, 38 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -timeSec * 90;
    ctx.beginPath();
    ctx.arc(0, 2, 35 + pulse * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (combo >= 8) {
    const pulse = Math.sin(timeSec * 16) * 3;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 2, 32 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = -timeSec * 65;
    ctx.beginPath();
    ctx.arc(0, 2, 29 + pulse * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (combo >= 5) {
    ctx.strokeStyle = 'rgba(230, 75, 60, 0.54)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 2, 27 + Math.sin(timeSec * 12) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (skinId === 'moon_fox') {
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 24 + Math.sin(timeSec * 5) * 1.8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (skinId === 'emperor') {
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, 25 + Math.sin(timeSec * 7) * 1.8, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (shieldActive) {
    ctx.strokeStyle = INK_PALETTE.shieldJade;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 2, 29 + Math.sin(timeSec * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  if (facing < 0) {
    ctx.scale(-1, 1);
  }
  drawStylizedSamuraiCat(ctx, {
    skinId,
    blade,
    animState,
    timeSec,
    slashProgress: slashAnimProgress,
    slashSwingDir,
    isRush,
    combo,
  });
  ctx.restore();

  ctx.restore(); // tilt/scale 해제

  if (animState === 'slash') {
    const fade = Math.max(0, 1 - slashAnimProgress);
    const sweepStart = slashAngle - slashSwingDir * 1.45;
    const sweepEnd = slashAngle + slashSwingDir * (0.2 + slashAnimProgress * 1.35);
    const ccw = slashSwingDir < 0;
    const arcR = 36 + slashAnimProgress * 10;

    ctx.save();
    ctx.lineCap = 'round';

    ctx.globalAlpha = fade * 0.45;
    ctx.strokeStyle = blade.trailSecondary;
    ctx.lineWidth = 14 * fade + 3;
    ctx.beginPath();
    ctx.arc(0, 0, arcR, sweepStart, sweepEnd, ccw);
    ctx.stroke();

    ctx.globalAlpha = fade * 0.92;
    ctx.strokeStyle = blade.trailPrimary;
    ctx.lineWidth = 8 * fade + 2;
    ctx.beginPath();
    ctx.arc(0, 0, arcR, sweepStart, sweepEnd, ccw);
    ctx.stroke();

    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3 * fade + 1;
    ctx.beginPath();
    ctx.arc(0, 0, arcR + 1.5, sweepStart, sweepEnd, ccw);
    ctx.stroke();

    for (let i = 0; i < 4; i += 1) {
      const sa = sweepEnd - slashSwingDir * (i * 0.28);
      const sr = arcR + 4 + slashAnimProgress * (10 + i * 3);
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, 2.2 * fade + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawHeroDashPips(ctx, dashesLeft, maxDashes, blade.trailPrimary, timeSec, 35);

  ctx.restore();
}

export function drawBestHeightHorizon(
  ctx: CanvasRenderingContext2D,
  y: number,
  bestHeightMeters: number,
  surpassed: boolean,
): void {
  ctx.save();

  const lineAlpha = surpassed ? 0.32 : 0.62;
  ctx.strokeStyle = `rgba(180, 130, 24, ${lineAlpha})`;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(16, y);
  ctx.lineTo(WORLD_W - 16, y);
  ctx.stroke();
  ctx.setLineDash([]);

  const label = `BEST ${bestHeightMeters}M`;
  ctx.font = "800 10px 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
  const textW = ctx.measureText(label).width;
  const tagW = textW + 14;
  const tagH = 18;
  const tagX = WORLD_W - tagW - 16;
  const tagY = y - tagH - 4;

  ctx.fillStyle = surpassed ? 'rgba(38, 34, 30, 0.55)' : 'rgba(38, 34, 30, 0.84)';
  ctx.beginPath();
  ctx.roundRect(tagX, tagY, tagW, tagH, 4);
  ctx.fill();

  ctx.fillStyle = '#FDE68A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tagX + tagW / 2, tagY + tagH / 2 + 0.5);

  ctx.restore();
}

export function drawInkMistWave(
  ctx: CanvasRenderingContext2D,
  mistY: number,
  timeSec: number,
): void {
  ctx.save();

  ctx.fillStyle = 'rgba(127, 29, 29, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, mistY + 300);
  ctx.lineTo(0, mistY - 12);
  for (let x = 0; x <= WORLD_W; x += 22) {
    const wave = Math.sin(x * 0.038 - timeSec * 3.1) * 9;
    ctx.lineTo(x, mistY - 12 + wave);
  }
  ctx.lineTo(WORLD_W, mistY + 300);
  ctx.closePath();
  ctx.fill();

  const grad = ctx.createLinearGradient(0, mistY - 8, 0, mistY + 180);
  grad.addColorStop(0, 'rgba(225, 29, 72, 0.82)');
  grad.addColorStop(0.45, 'rgba(159, 18, 57, 0.92)');
  grad.addColorStop(1, 'rgba(28, 25, 23, 0.98)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, mistY + 300);
  ctx.lineTo(0, mistY);
  for (let x = 0; x <= WORLD_W; x += 20) {
    const wave = Math.sin(x * 0.052 + timeSec * 4.4) * 7;
    ctx.lineTo(x, mistY + wave);
  }
  ctx.lineTo(WORLD_W, mistY + 300);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 8; i += 1) {
    const sx = ((i * 53 + timeSec * (18 + (i % 3) * 9)) % (WORLD_W - 24)) + 12;
    const rise = (timeSec * (28 + (i % 4) * 8) + i * 19) % 44;
    const alpha = Math.max(0, 1 - rise / 44);
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(253, 224, 71, ${alpha * 0.75})`
        : `rgba(251, 113, 133, ${alpha * 0.85})`;
    ctx.beginPath();
    ctx.arc(sx, mistY - rise, 1.8 + (i % 2) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawSlicedSpriteHalf(ctx: CanvasRenderingContext2D, h: SlicedHalf): void {
  const ratio = Math.max(0, h.life / Math.max(0.001, h.maxLife));
  const r = h.radius;
  const s = h.side;

  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(h.angle);
  ctx.globalAlpha = ratio;

  const clipExtent = r * 2.2;
  ctx.save();
  ctx.beginPath();
  if (s === -1) {
    ctx.rect(-clipExtent, -clipExtent, clipExtent * 2, clipExtent);
  } else {
    ctx.rect(-clipExtent, 0, clipExtent * 2, clipExtent);
  }
  ctx.clip();
  ctx.rotate(-h.angle * 0.4);
  const previewEntity = makePreviewTargetEntity(h.kind, r);
  drawStylizedYokaiTarget(ctx, previewEntity, 0, 0, 80);
  ctx.restore();

  const seamSpan = r * 1.08;
  ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
  ctx.beginPath();
  ctx.moveTo(-seamSpan, 0);
  ctx.quadraticCurveTo(0, -2.4, seamSpan, 0);
  ctx.quadraticCurveTo(0, 2.4, -seamSpan, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-seamSpan * 0.82, 0);
  ctx.quadraticCurveTo(0, -1.1, seamSpan * 0.82, 0);
  ctx.quadraticCurveTo(0, 1.1, -seamSpan * 0.82, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawFirstRunAimGuide(
  ctx: CanvasRenderingContext2D,
  heroX: number,
  heroY: number,
  targetX: number,
  targetY: number,
  timeSec: number,
  accentColor: string,
): void {
  const cycle = (timeSec * 0.85) % 1;
  const ease = 1 - (1 - cycle) * (1 - cycle);
  const fade = cycle < 0.15 ? cycle / 0.15 : cycle > 0.82 ? (1 - cycle) / 0.18 : 1;

  const midX = (heroX + targetX) * 0.5 + 24;
  const midY = (heroY + targetY) * 0.5;

  const inv = 1 - ease;
  const px = inv * inv * heroX + 2 * inv * ease * midX + ease * ease * targetX;
  const py = inv * inv * heroY + 2 * inv * ease * midY + ease * ease * targetY;

  ctx.save();

  const pulse = 1 + Math.sin(timeSec * 5) * 0.1;
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.42 + Math.sin(timeSec * 5) * 0.18;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(targetX, targetY, 27 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.34;
  ctx.strokeStyle = INK_PALETTE.inkDark;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(heroX, heroY - 18);
  ctx.quadraticCurveTo(midX, midY, targetX, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalAlpha = 0.82 * fade;
  ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
  ctx.strokeStyle = INK_PALETTE.inkDark;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(px, py, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
