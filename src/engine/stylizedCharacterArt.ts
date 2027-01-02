import type { BladeDef, CatSkinId, TargetEntity, TargetKind } from '@/types';
import { getHeroSprite, getTargetSprite } from '@/engine/spriteAtlas';
import type { HeroAnimState } from '@/engine/inkArtRenderer';

const INK_LINE = '#1C1917';

interface SkinPalette {
  fur: string;
  furShadow: string;
  innerEar: string;
  haori: string;
  haoriShadow: string;
  lapel: string;
  headband: string;
  scarf: string;
  eye: string;
  pupil: string;
}

export function getCatSkinPalette(skinId: CatSkinId, blade: BladeDef): SkinPalette {
  switch (skinId) {
    case 'calico':
      return {
        fur: '#FFFDF7',
        furShadow: '#EDE4D3',
        innerEar: '#F4A29E',
        haori: '#2B303A',
        haoriShadow: '#1B1E26',
        lapel: '#EA580C',
        headband: '#C83E31',
        scarf: blade.scarfColor,
        eye: '#3B2818',
        pupil: '#140E0A',
      };
    case 'shadow':
      return {
        fur: '#26262B',
        furShadow: '#16161A',
        innerEar: '#4A3B47',
        haori: '#18181D',
        haoriShadow: '#0D0D10',
        lapel: '#DC2626',
        headband: '#B91C1C',
        scarf: '#DC2626',
        eye: '#FACC15',
        pupil: '#78350F',
      };
    case 'sakura_lord':
      return {
        fur: '#FFF8FA',
        furShadow: '#F3DFE6',
        innerEar: '#F472B6',
        haori: '#4A1D35',
        haoriShadow: '#2E1020',
        lapel: '#F472B6',
        headband: '#DB2777',
        scarf: '#E11D48',
        eye: '#881337',
        pupil: '#3B0616',
      };
    case 'moon_fox':
      return {
        fur: '#F4F8FB',
        furShadow: '#DAE6F0',
        innerEar: '#5EEAD4',
        haori: '#133B40',
        haoriShadow: '#0A2327',
        lapel: '#2DD4BF',
        headband: '#0D9488',
        scarf: '#14B8A6',
        eye: '#14B8A6',
        pupil: '#042F2E',
      };
    case 'emperor':
      return {
        fur: '#FFFBEB',
        furShadow: '#F3E3B2',
        innerEar: '#F59E0B',
        haori: '#5C161E',
        haoriShadow: '#3A0C12',
        lapel: '#F59E0B',
        headband: '#D97706',
        scarf: '#B91C1C',
        eye: '#B45309',
        pupil: '#451A03',
      };
    default:
      return {
        fur: '#FFFFFF',
        furShadow: '#EAE3D7',
        innerEar: '#F9A8B8',
        haori: '#272422',
        haoriShadow: '#171513',
        lapel: blade.scarfColor,
        headband: blade.scarfColor,
        scarf: blade.scarfColor,
        eye: '#26221E',
        pupil: '#0C0A09',
      };
  }
}

export interface StylizedCatDrawParams {
  skinId: CatSkinId;
  blade: BladeDef;
  animState: HeroAnimState;
  timeSec: number;
  slashProgress?: number;
  slashSwingDir?: 1 | -1;
  isRush?: boolean;
  combo?: number;
}

/**
 * AI 클립아트가 아닌 수제 네오-수묵 셀 애니메이션 스타일의 5포즈 사무라이 냥이 캐릭터 렌더러.
 * (대기 발도준비 / 조준 웅크림 / 일섬 참격 / 상승 도약 / 하강 활공 자세가 실제로 다르게 작동)
 */
export function drawStylizedSamuraiCat(
  ctx: CanvasRenderingContext2D,
  params: StylizedCatDrawParams,
): void {
  const {
    skinId,
    blade,
    animState,
    timeSec,
    slashProgress = 0,
    slashSwingDir = 1,
    isRush = false,
    combo = 0,
  } = params;

  const pal = getCatSkinPalette(skinId, blade);

  // 상태별 신체 오프셋 (머리/몸통/귀/망토 반응)
  const isCrouched = animState === 'aim';
  const isSlashing = animState === 'slash';
  const isAscending = animState === 'ascend';
  const isFalling = animState === 'fall';
  const isHurt = animState === 'hurt';

  const breath = animState === 'idle' ? Math.sin(timeSec * 3.8) * 0.9 : 0;
  const headY = isHurt ? -1.5 : isCrouched ? 2.5 : isAscending ? -1.5 : -2 + breath * 0.5;
  const headX = isHurt ? -3.0 : isCrouched ? 2.2 : isSlashing ? 3.2 : 0.5;
  const earBackTilt = isHurt
    ? -0.34
    : isAscending
      ? -0.18
      : isSlashing
        ? -0.12
        : isFalling
          ? 0.08
          : 0;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const heroSprite = getHeroSprite(skinId);
  if (heroSprite) {
    const spriteSize = 58;
    ctx.drawImage(heroSprite, -spriteSize / 2, -spriteSize / 2 + 1, spriteSize, spriteSize);

    // 일섬 발도 참격 시 장착 명검 도신 + 부채꼴 검풍 오버레이
    if (isSlashing) {
      const swingEase = 1 - Math.pow(1 - slashProgress, 2.2);
      const startSwing = slashSwingDir * -1.35;
      const swingAngle = slashSwingDir * (-1.35 + swingEase * 2.85);
      const trailLagAngle =
        slashSwingDir * (-1.35 + Math.max(0, swingEase - 0.42) * 2.85);

      ctx.save();
      ctx.translate(6, 9);

      const smearFade = Math.max(0, 1 - slashProgress * 0.85);
      if (smearFade > 0.04) {
        ctx.save();
        ctx.globalAlpha = smearFade * 0.36;
        ctx.fillStyle = blade.trailPrimary;
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.arc(0, 0, 38, trailLagAngle, swingAngle, slashSwingDir < 0);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = smearFade * 0.58;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          37.5,
          startSwing * 0.35 + trailLagAngle * 0.65,
          swingAngle,
          slashSwingDir < 0,
        );
        ctx.stroke();
        ctx.restore();
      }

      ctx.rotate(swingAngle);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -2.2);
      ctx.quadraticCurveTo(23, -3.9, 38, -0.5);
      ctx.quadraticCurveTo(23, 1.5, 4, 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = blade.trailPrimary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6, -0.4);
      ctx.quadraticCurveTo(22, -1.7, 35, -0.4);
      ctx.stroke();
      ctx.restore();
    } else if (isCrouched) {
      // 발도 조준 시 검자루 섬광
      const glint = 0.55 + 0.45 * Math.sin(timeSec * 18);
      ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, 12);
      ctx.lineTo(10, 12);
      ctx.moveTo(4, 6);
      ctx.lineTo(4, 18);
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  // 1. 꼬리 (상태별 역동적 S자 파동)
  const tailWave = Math.sin(timeSec * (isSlashing || isRush ? 16 : 6.5));
  const tailLift = isFalling ? -14 : isAscending ? 10 : 0;
  ctx.save();
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.moveTo(-8, 14);
  ctx.bezierCurveTo(
    -20,
    16 + tailWave * 4,
    -26,
    4 + tailLift * 0.6,
    -22 + tailWave * 3,
    -4 + tailLift,
  );
  ctx.stroke();

  ctx.strokeStyle = skinId === 'calico' ? '#292524' : pal.fur;
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.restore();

  // 2. 후면 휘날리는 머플러 & 머리띠 리본 2갈래 (속도·방향 반응형 천 시뮬레이션)
  const windY = isAscending ? 13 : isFalling ? -13 : isSlashing ? -3 : 3;
  const wave1 = Math.sin(timeSec * 12) * 3.8;
  const wave2 = Math.cos(timeSec * 11 + 0.9) * 3.4;

  // 머리띠 리본 두 갈래
  ctx.fillStyle = pal.headband;
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-12, headY - 8);
  ctx.quadraticCurveTo(-23, headY - 12 + windY * 0.35 + wave1, -31, headY - 7 + windY * 0.55);
  ctx.quadraticCurveTo(-23, headY - 5 + windY * 0.35 + wave1, -12, headY - 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 목도리 긴 꼬리 자락
  ctx.fillStyle = pal.scarf;
  ctx.beginPath();
  ctx.moveTo(-6, 7);
  ctx.bezierCurveTo(
    -18,
    7 + windY * 0.4 + wave2,
    -26,
    11 + windY * 0.8 - wave1 * 0.6,
    -33,
    14 + windY + wave2 * 0.5,
  );
  ctx.lineTo(-30, 19 + windY + wave2 * 0.5);
  ctx.bezierCurveTo(
    -22,
    16 + windY * 0.7 - wave1 * 0.4,
    -15,
    12 + windY * 0.3 + wave2,
    -4,
    11,
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. 대기/조준/이동 시 허리에 찬 검집(사야) — 일섬 참격 중엔 빈 검집만 남음!
  ctx.save();
  ctx.translate(-3, 12);
  ctx.rotate(isCrouched ? -0.22 : isAscending ? -0.45 : -0.32);
  // 옻칠 검집
  ctx.fillStyle = '#18181B';
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-21, -2.2, 26, 4.4, 2);
  ctx.fill();
  ctx.stroke();
  // 검집 끝 금장(코지리)
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(-20.5, -1.5, 3.5, 3);

  if (!isSlashing) {
    // 발도 전: 코등이(츠바)와 검자루(츠카)가 검집에 꽂혀 있음
    const drawOffset = isCrouched ? 3.5 : 0; // 조준 중엔 살짝 발도되어 은빛 칼날 노출!
    if (drawOffset > 0) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(4, -1.3, drawOffset + 1, 2.6);
    }
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(4 + drawOffset, -4.5, 3, 9, 1.2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = blade.trailPrimary;
    ctx.beginPath();
    ctx.roundRect(7 + drawOffset, -2, 10, 4, 1.5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 4. 치비 사무라이 하오리 & 하카마 몸통 (2등신 밸런스)
  const bodyTop = headY + 8;
  const bodySpread = isFalling ? 3.2 : isCrouched ? 2.4 : isAscending ? -1.8 : 0;
  const bodyBottom = isCrouched ? 22.5 : isAscending ? 25.5 : 24;

  // 뒷발 (작고 민첩한 고양이 발)
  ctx.fillStyle = pal.fur;
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 1.8;
  const leftFootY = isHurt
    ? bodyBottom - 1.5
    : isAscending
      ? bodyBottom + 3
      : isCrouched
        ? bodyBottom + 0.5
        : bodyBottom + 1.8;
  const rightFootY = isHurt
    ? bodyBottom + 2.2
    : isAscending
      ? bodyBottom + 1
      : isSlashing
        ? bodyBottom - 1
        : bodyBottom + 1.8;
  ctx.beginPath();
  ctx.ellipse(-6.5 - bodySpread * 0.3 - (isHurt ? 2.5 : 0), leftFootY, 3.6, 2.5, isHurt ? -0.45 : -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(6.5 + bodySpread * 0.3 + (isHurt ? 2.2 : 0), rightFootY, 3.6, 2.5, isHurt ? 0.45 : 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 하오리 외투 실루엣
  ctx.fillStyle = pal.haori;
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-10, bodyTop);
  ctx.quadraticCurveTo(-14 - bodySpread, (bodyTop + bodyBottom) * 0.52, -12.5 - bodySpread, bodyBottom);
  ctx.quadraticCurveTo(0, bodyBottom + 2.2, 12.5 + bodySpread, bodyBottom);
  ctx.quadraticCurveTo(14 + bodySpread, (bodyTop + bodyBottom) * 0.52, 10, bodyTop);
  ctx.closePath();
  ctx.fill();

  // 하오리 좌측 셀 셰이딩 음영
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pal.haoriShadow;
  ctx.beginPath();
  ctx.moveTo(-16, bodyTop);
  ctx.lineTo(-2, bodyTop);
  ctx.lineTo(-5, bodyBottom + 4);
  ctx.lineTo(-16, bodyBottom + 4);
  ctx.closePath();
  ctx.fill();

  // 안쪽 브이넥 깃(라펠) & 허리 오비 띠
  ctx.strokeStyle = pal.lapel;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-5.5, bodyTop + 1);
  ctx.lineTo(0.5, bodyTop + 8.5);
  ctx.lineTo(6, bodyTop + 1);
  ctx.stroke();

  ctx.fillStyle = pal.headband;
  ctx.fillRect(-13, bodyBottom - 7.5, 26, 3.4);
  ctx.restore();

  // 하오리 외곽선 재마감
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-10, bodyTop);
  ctx.quadraticCurveTo(-14 - bodySpread, (bodyTop + bodyBottom) * 0.52, -12.5 - bodySpread, bodyBottom);
  ctx.quadraticCurveTo(0, bodyBottom + 2.2, 12.5 + bodySpread, bodyBottom);
  ctx.quadraticCurveTo(14 + bodySpread, (bodyTop + bodyBottom) * 0.52, 10, bodyTop);
  ctx.closePath();
  ctx.stroke();

  // 천황 스킨 전용 어깨 황금 갑주(소데)
  if (skinId === 'emperor') {
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-14.5, bodyTop + 1, 5.5, 7, 2);
    ctx.roundRect(9, bodyTop + 1, 5.5, 7, 2);
    ctx.fill();
    ctx.stroke();
  }

  // 목도리 매듭 (턱 아래 볼륨감)
  ctx.fillStyle = pal.scarf;
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-8.5, headY + 7.5, 17, 5.2, 2.6);
  ctx.fill();
  ctx.stroke();

  // 삼색냥 황금 방울
  if (skinId === 'calico') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1, headY + 11.2, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK_LINE;
    ctx.beginPath();
    ctx.arc(1, headY + 11.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. 조형된 고양이 머리 & 볼털 실루엣 (단순 원형이 아닌 유기적 베지어 곡선!)
  ctx.save();
  ctx.translate(headX, headY);

  // 양쪽 귀 (살짝 휘어진 날렵한 고양이 귀)
  const drawEar = (side: -1 | 1) => {
    ctx.save();
    ctx.rotate(side === -1 ? earBackTilt : earBackTilt * 0.5);
    ctx.fillStyle =
      skinId === 'calico' ? (side === -1 ? '#EA580C' : '#292524') : pal.fur;
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(side * 5.5, -10.5);
    ctx.quadraticCurveTo(side * 13.5, -22, side * 15.8, -21.5);
    ctx.quadraticCurveTo(side * 17.2, -13, side * 13.8, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 안쪽 귀
    ctx.fillStyle = pal.innerEar;
    ctx.beginPath();
    ctx.moveTo(side * 8.2, -10.2);
    ctx.quadraticCurveTo(side * 13, -17.8, side * 14.2, -17.4);
    ctx.quadraticCurveTo(side * 14.8, -12, side * 12.4, -7.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawEar(-1);
  drawEar(1);

  // 얼굴 윤곽 패스 (양옆 뾰족 복슬 볼털 + 둥근 이마 + 갸름한 턱선)
  const traceHeadPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, -13.2);
    ctx.bezierCurveTo(10.5, -13.2, 15.2, -7.5, 15.4, -1.2);
    // 오른쪽 볼털 돌기
    ctx.lineTo(18.2, 1.2);
    ctx.lineTo(15.2, 4.0);
    ctx.lineTo(16.8, 6.0);
    ctx.bezierCurveTo(13.2, 10.6, 6.5, 12.0, 0, 12.0);
    ctx.bezierCurveTo(-6.5, 12.0, -13.2, 10.6, -16.8, 6.0);
    // 왼쪽 볼털 돌기
    ctx.lineTo(-15.2, 4.0);
    ctx.lineTo(-18.2, 1.2);
    ctx.lineTo(-15.4, -1.2);
    ctx.bezierCurveTo(-15.2, -7.5, -10.5, -13.2, 0, -13.2);
    ctx.closePath();
  };

  traceHeadPath();
  ctx.fillStyle = pal.fur;
  ctx.fill();

  // 얼굴 내부 셀 셰이딩 & 스킨 무늬 클리핑
  ctx.save();
  traceHeadPath();
  ctx.clip();

  // 좌하단 부드러운 셀 음영
  ctx.fillStyle = pal.furShadow;
  ctx.beginPath();
  ctx.moveTo(-19, -14);
  ctx.quadraticCurveTo(-12, 6, 16, 10);
  ctx.lineTo(16, 15);
  ctx.lineTo(-19, 15);
  ctx.closePath();
  ctx.fill();

  if (skinId === 'calico') {
    // 삼색냥 비대칭 이마·볼 얼룩
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.ellipse(-11.5, -4, 7.5, 6.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(11.8, -5.5, 6.8, 5.5, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (skinId === 'moon_fox') {
    // 백호냥 청옥 볼 줄무늬
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-15, 1.5);
    ctx.lineTo(-10.5, 2.2);
    ctx.moveTo(-14.5, 4.5);
    ctx.lineTo(-10.8, 4.6);
    ctx.moveTo(15, 1.5);
    ctx.lineTo(10.5, 2.2);
    ctx.moveTo(14.5, 4.5);
    ctx.lineTo(10.8, 4.6);
    ctx.stroke();
  } else if (skinId === 'shadow') {
    // 흑영 닌자냥 하관 복면 마스크!
    ctx.fillStyle = '#111115';
    ctx.beginPath();
    ctx.moveTo(-18, 2.6);
    ctx.quadraticCurveTo(0, 0.4, 18, 2.6);
    ctx.lineTo(18, 14);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3F3F46';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-16, 2.7);
    ctx.quadraticCurveTo(0, 0.6, 16, 2.7);
    ctx.stroke();
  }

  // 이마 하치마키 머리띠 (곡선형)
  ctx.fillStyle = pal.headband;
  ctx.beginPath();
  ctx.moveTo(-16, -10.5);
  ctx.quadraticCurveTo(0, -8.5, 16, -10.5);
  ctx.lineTo(16, -5.6);
  ctx.quadraticCurveTo(0, -3.6, -16, -5.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (skinId === 'shadow') {
    // 닌자 강철 서클릿 플레이트
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-6.5, -9.2, 13, 4.2, 1.2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 얼굴 외곽 먹선
  traceHeadPath();
  ctx.strokeStyle = INK_LINE;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 스킨별 특수 투구/관 장식 (이마 위)
  if (skinId === 'emperor') {
    // 쇼군 초승달 황금 뿔(쿠와가타)
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -7.2);
    ctx.quadraticCurveTo(-9, -9, -12.5, -19.5);
    ctx.quadraticCurveTo(-6.5, -13, -2.5, -10.2);
    ctx.lineTo(0, -13.5);
    ctx.lineTo(2.5, -10.2);
    ctx.quadraticCurveTo(6.5, -13, 12.5, -19.5);
    ctx.quadraticCurveTo(9, -9, 0, -7.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skinId === 'sakura_lord') {
    // 벚꽃 금장 문양
    ctx.save();
    ctx.translate(0, -7.2);
    ctx.fillStyle = '#FB7185';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (skinId === 'moon_fox') {
    // 초승달 청옥 인장
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -7.2, 2.6, 0.2 * Math.PI, 1.3 * Math.PI);
    ctx.stroke();
  }

  // 6. 표정 & 눈빛 애니메이션 (깜빡임 / 조준 세눈 / 참격 안광!)
  const blinkCycle = timeSec % 3.6;
  const isBlinking = animState === 'idle' && blinkCycle > 3.44;

  const drawStylizedEye = (cx: number, side: -1 | 1) => {
    if (isHurt) {
      // 피격·튕겨남 경직: 질끈 감은 '> <' 피격 눈매!
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (side < 0) {
        ctx.moveTo(cx - 3.6, -2.0);
        ctx.lineTo(cx + 2.8, 0.6);
        ctx.lineTo(cx - 3.6, 3.0);
      } else {
        ctx.moveTo(cx + 3.6, -2.0);
        ctx.lineTo(cx - 2.8, 0.6);
        ctx.lineTo(cx + 3.6, 3.0);
      }
      ctx.stroke();
      return;
    }

    if (isBlinking) {
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 3.4, 0.5);
      ctx.quadraticCurveTo(cx, 2.0, cx + 3.4, 0.5);
      ctx.stroke();
      return;
    }

    if (isCrouched) {
      // 발도 조준: 날카롭게 가늘어진 집중 안광
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - 3.8, -0.8 - side * 0.5);
      ctx.lineTo(cx + 3.8, -0.2 + side * 0.5);
      ctx.stroke();

      ctx.fillStyle = skinId === 'shadow' ? '#FACC15' : blade.trailPrimary;
      ctx.beginPath();
      ctx.ellipse(cx + 0.4, 0.5, 2.8, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx - 0.6, 0.2, 0.85, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // 기본 / 일섬 / 상승: 아몬드형 동양 수묵 아이라인 + 고양이 세로 동공
    const eyeH = isSlashing || isRush || combo >= 5 ? 3.5 : 3.1;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx, 0.4, 3.5, eyeH, side * -0.08, 0, Math.PI * 2);
    ctx.fill();

    // 홍채
    ctx.fillStyle = pal.eye;
    ctx.beginPath();
    ctx.ellipse(cx + 0.35, 0.5, 2.5, eyeH * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // 세로 슬릿 동공
    ctx.fillStyle = pal.pupil;
    ctx.beginPath();
    ctx.ellipse(cx + 0.45, 0.5, 1.05, eyeH * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // 선명한 하이라이트
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx - 0.8, -0.6, 1.05, 0, Math.PI * 2);
    ctx.fill();

    // 윗꺼풀 굵은 붓터치 아이라인 (카리스마 포인트!)
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(cx - 4.0, 0.4 + side * 0.3);
    ctx.quadraticCurveTo(cx, -eyeH - 0.8, cx + 3.8, -0.2 - side * 0.4);
    ctx.stroke();
  };

  drawStylizedEye(-5.8, -1);
  drawStylizedEye(6.2, 1);

  // 복면이 아닌 스킨만 코·입 렌더링
  if (skinId !== 'shadow') {
    ctx.fillStyle = '#E15B64';
    ctx.beginPath();
    ctx.moveTo(-1.5, 3.2);
    ctx.lineTo(1.5, 3.2);
    ctx.lineTo(0, 4.7);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.45;
    if (isHurt) {
      // 피격 충격으로 벌어진 입 / 이 악문 표정
      ctx.fillStyle = '#9F1239';
      ctx.beginPath();
      ctx.ellipse(0, 6.6, 2.8, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      if (isSlashing || isRush) {
        // 기합 다문 입
        ctx.moveTo(-2.2, 6.4);
        ctx.quadraticCurveTo(0.4, 5.4, 2.8, 6.2);
      } else {
        // 단호하면서도 귀여운 고양이 입매
        ctx.moveTo(-2.8, 6.1);
        ctx.quadraticCurveTo(-1.2, 7.2, 0, 5.8);
        ctx.quadraticCurveTo(1.2, 7.2, 2.8, 6.1);
      }
      ctx.stroke();
    }
  }

  ctx.restore(); // headX, headY 해제

  // 7. 앞발 & 카타나 무기 액션 (상태별로 손 위치와 발도·피격 모션이 완전히 달라짐!)
  if (isSlashing) {
    // 일섬 발도 참격: 카타나를 완전히 뽑아 175도 부채꼴 검풍 잔상과 함께 크게 휘두름!
    const swingEase = 1 - Math.pow(1 - slashProgress, 2.2);
    const startSwing = slashSwingDir * -1.35;
    const swingAngle = slashSwingDir * (-1.35 + swingEase * 2.85);
    const trailLagAngle =
      slashSwingDir * (-1.35 + Math.max(0, swingEase - 0.42) * 2.85);

    ctx.save();
    ctx.translate(6, 11);

    // 도신을 따라붙는 부채꼴 검풍(Blade Smear Wedge) — 휘두르는 궤적이 한눈에 읽힘!
    const smearFade = Math.max(0, 1 - slashProgress * 0.85);
    if (smearFade > 0.04) {
      ctx.save();
      ctx.globalAlpha = smearFade * 0.34;
      ctx.fillStyle = blade.trailPrimary;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.arc(0, 0, 37, trailLagAngle, swingAngle, slashSwingDir < 0);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = smearFade * 0.55;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 36.5, startSwing * 0.35 + trailLagAngle * 0.65, swingAngle, slashSwingDir < 0);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(swingAngle);

    // 은빛 휘어진 카타나 도신 + 검기 등날
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -2.2);
    ctx.quadraticCurveTo(23, -3.9, 38, -0.5);
    ctx.quadraticCurveTo(23, 1.5, 4, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 도신 위 장착 명검 컬러 광택선
    ctx.strokeStyle = blade.trailPrimary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -0.4);
    ctx.quadraticCurveTo(22, -1.7, 35, -0.4);
    ctx.stroke();

    // 황금 코등이
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(2, -4.5, 2.8, 9, 1);
    ctx.fill();
    ctx.stroke();

    // 검자루를 쥔 앞발
    ctx.fillStyle = pal.fur;
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (isHurt) {
    // 피격·방패 반동 경직: 양 앞발을 위로 뻗어 충격에 밀려나는 자세
    ctx.fillStyle = pal.fur;
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-13.5, 8.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12.5, 7.2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isCrouched) {
    // 발도 조준: 앞발이 검자루를 꽉 쥐고 코등이에서 발도 섬광이 번뜩임!
    ctx.fillStyle = pal.fur;
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(5.5, 13.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const glint = 0.55 + 0.45 * Math.sin(timeSec * 18);
    ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(1, 13.5);
    ctx.lineTo(13, 13.5);
    ctx.moveTo(7, 8.5);
    ctx.lineTo(7, 18.5);
    ctx.stroke();
  } else {
    // 대기 / 상승 / 하강: 자연스러운 앞발 포즈
    const pawY = isFalling ? 11.5 : 14.5;
    const pawSpread = isFalling ? 12.5 : 8.5;
    ctx.fillStyle = pal.fur;
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-pawSpread, pawY, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(isFalling ? pawSpread : 5.5, isFalling ? pawY : 13.8, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 모든 오브젝트와 적 요괴를 주인공과 100% 동일한 2등신 네오-수묵 셀 아트로 렌더링.
 * (AI 이미지 특유의 이질적인 실사 근육·번진 텍스처·크로마키 잔상 완전 제거!)
 */
export function drawStylizedYokaiTarget(
  ctx: CanvasRenderingContext2D,
  t: TargetEntity,
  timeSec: number,
  playerX: number,
  playerY: number,
): void {
  const r = t.radius;
  const sprite = getTargetSprite(t.kind);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (sprite) {
    drawSpriteYokaiTarget(ctx, t, sprite, timeSec, playerX, playerY);
    ctx.restore();
    return;
  }

  if (t.kind === 'lantern') {
    const w = r * 1.36;
    const h = r * 1.76;
    const glow = 0.14 + Math.sin(timeSec * 4 + t.phase) * 0.04;

    ctx.fillStyle = `rgba(239, 98, 74, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // 상단 고리
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -h / 2 - 4.5, 3, 0, Math.PI * 2);
    ctx.stroke();

    // 종이 등불 본체 (단정한 2톤 셀 셰이딩)
    ctx.fillStyle = '#E04D3E';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.46);
    ctx.fill();

    ctx.save();
    ctx.clip();
    // 좌측 음영 + 중앙 촛불 코어
    ctx.fillStyle = '#C4382B';
    ctx.fillRect(-w / 2, -h / 2, w * 0.34, h);
    ctx.fillStyle = 'rgba(254, 240, 180, 0.38)';
    ctx.beginPath();
    ctx.ellipse(1, 0, w * 0.3, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // 대나무 가로 살
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.22)';
    ctx.lineWidth = 1.3;
    for (const ry of [-h * 0.22, h * 0.22]) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, ry);
      ctx.quadraticCurveTo(0, ry + 2.8, w * 0.5, ry);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.46);
    ctx.stroke();

    // 상·하단 옻칠 캡
    ctx.fillStyle = '#272422';
    ctx.beginPath();
    ctx.roundRect(-w * 0.32, -h / 2 - 2.5, w * 0.64, 4.8, 2);
    ctx.roundRect(-w * 0.26, h / 2 - 2, w * 0.52, 4.5, 2);
    ctx.fill();
    ctx.stroke();

    // 수묵 외눈/붓터치 요괴 표정 (스타일리시한 여우눈 미소)
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -1);
    ctx.quadraticCurveTo(-4.5, -3.5, -2, -1);
    ctx.moveTo(2, -1);
    ctx.quadraticCurveTo(4.5, -3.5, 7, -1);
    ctx.stroke();

    ctx.fillStyle = '#FFF3C4';
    ctx.beginPath();
    ctx.arc(0, 3.5, 2, 0, Math.PI * 2);
    ctx.fill();

    // 하단 흔들리는 술
    const sway = Math.sin(timeSec * 4.5 + t.phase) * 2.6;
    ctx.strokeStyle = '#C83E31';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, h / 2 + 2.5);
    ctx.lineTo(sway, h / 2 + 10.5);
    ctx.stroke();
  } else if (t.kind === 'gold') {
    // 복고양이 황금 코반(엽전) 메달: 깔끔한 메탈릭 2톤 셀 아트
    ctx.save();
    ctx.rotate(Math.sin(timeSec * 2.4 + t.phase) * 0.08);

    // 고양이 귀 돌기
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.lineTo(-14, -19);
    ctx.lineTo(-4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, -9);
    ctx.lineTo(14, -19);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 금화 본체
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // 대각선 셀 광택 밴드
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.3);
    ctx.lineTo(r * 0.3, -r);
    ctx.lineTo(r * 0.85, -r);
    ctx.lineTo(-r, r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.stroke();

    // 내곽 각인 링 + 중앙 사각 구멍
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FAF6EE';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(-4.5, -4.5, 9, 9, 1.8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (t.kind === 'sakura') {
    // 5잎 벚꽃 문장 결정
    ctx.save();
    ctx.rotate(timeSec * 0.85);
    for (let i = 0; i < 5; i += 1) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.fillStyle = '#F472B6';
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -1.5);
      ctx.bezierCurveTo(-r * 0.44, -r * 0.36, -r * 0.38, -r * 0.96, -r * 0.09, -r * 1.02);
      ctx.lineTo(0, -r * 0.84);
      ctx.lineTo(r * 0.09, -r * 1.02);
      ctx.bezierCurveTo(r * 0.38, -r * 0.96, r * 0.44, -r * 0.36, 0, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.48, r * 0.14, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (t.kind === 'bomb') {
    // 흑철 화약 달마 폭탄
    const pulse = Math.sin(timeSec * 8 + t.phase) * 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#272523';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 1, r * 0.94, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 셀 반사광
    ctx.fillStyle = '#57534E';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.3, r * 0.2, r * 0.11, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // 상단 심지 캡 + 불꽃
    ctx.fillStyle = '#57534E';
    ctx.beginPath();
    ctx.roundRect(-5.5, -r - 1.5, 11, 5, 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#D6D3D1';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -r - 1.5);
    ctx.quadraticCurveTo(6, -r - 9, 12, -r - 5);
    ctx.stroke();

    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(12.5, -r - 5, 4.8 + pulse * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(12.5, -r - 5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // 매서운 화약 달마 눈매 + 중앙 화문(火紋)
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(-5.2, 1, 3.2, 2.4, 0.2, 0, Math.PI * 2);
    ctx.ellipse(5.2, 1, 3.2, 2.4, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-4.8, 0.8, 1.2, 0, Math.PI * 2);
    ctx.arc(4.8, 0.8, 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.kind === 'archer') {
    // 청옥 삿갓 닌자 궁수 (크로마키 잔상 0% · 정교한 2등신 치비 요괴!)
    const aimAngle = Math.atan2(playerY - t.y, playerX - t.x);
    if (t.fireTimer !== undefined && t.fireTimer < 0.75) {
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(aimAngle) * 195, Math.sin(aimAngle) * 195);
      ctx.stroke();
      ctx.restore();
    }

    // 도복 망토
    ctx.fillStyle = '#134E4A';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(-14, r * 0.96);
    ctx.quadraticCurveTo(0, r * 1.08, 14, r * 0.96);
    ctx.lineTo(11, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 삿갓 아래 칠흑 그림자 얼굴 + 황금 안광
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 1, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-8, -0.5);
    ctx.quadraticCurveTo(-4.5, -2.5, -2, 0.5);
    ctx.quadraticCurveTo(-5, 2.2, -8, -0.5);
    ctx.moveTo(8, -0.5);
    ctx.quadraticCurveTo(4.5, -2.5, 2, 0.5);
    ctx.quadraticCurveTo(5, 2.2, 8, -0.5);
    ctx.fill();

    // 넓은 대나무 청옥 삿갓 (카사)
    ctx.fillStyle = '#0D9488';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.08);
    ctx.lineTo(r * 1.18, -2);
    ctx.quadraticCurveTo(0, 3.5, -r * 1.18, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 삿갓 대나무 결
    ctx.strokeStyle = 'rgba(19, 78, 74, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.04);
    ctx.lineTo(-r * 0.55, -0.5);
    ctx.moveTo(0, -r * 1.04);
    ctx.lineTo(r * 0.55, -0.5);
    ctx.stroke();

    // 조준 방향으로 회전하는 일본 화궁(유미)
    ctx.save();
    ctx.rotate(aimAngle);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(5, 0, r * 0.96, -0.85, 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(r * 1.24, 0);
    ctx.stroke();
    ctx.restore();
  } else if (t.kind === 'shielded') {
    // 철갑 투구 방패 무사 (2등신 치비 사무라이 + 직관적 방향 방패 아크)
    const shieldAngle = t.shieldAngle ?? Math.PI / 2;

    // 갑주 몸통
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-r * 0.72, -r * 0.55, r * 1.44, r * 1.38, 8);
    ctx.fill();
    ctx.stroke();

    // 투구 챙 & 초승달 황금 뿔
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -3);
    ctx.quadraticCurveTo(0, -r * 1.15, r * 0.92, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-10, -r * 1.15);
    ctx.lineTo(-3, -r * 0.72);
    ctx.lineTo(3, -r * 0.72);
    ctx.lineTo(10, -r * 1.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 푸른 안광 슬릿
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-9, -2, 18, 6);
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(-4.5, 1, 1.9, 0, Math.PI * 2);
    ctx.arc(4.5, 1, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // 정면 강철 방패 아크
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, shieldAngle - 1.05, shieldAngle + 1.05);
    ctx.stroke();

    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, shieldAngle - 1.0, shieldAngle + 1.0);
    ctx.stroke();

    // 후면 분홍 약점 핵
    const weakAngle = shieldAngle + Math.PI;
    const wx = Math.cos(weakAngle) * r * 1.04;
    const wy = Math.sin(weakAngle) * r * 1.04;
    ctx.fillStyle = '#FB7185';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(wx, wy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (t.kind === 'phantom') {
    // 키츠네(여우 가면) 유령 요괴 (실사 수인이 아닌 정통 일본 여우 가면 + 푸른 귀화!)
    const phased = Boolean(t.isPhasedOut);
    ctx.save();
    if (phased) ctx.globalAlpha = 0.28;

    const wag = Math.sin(timeSec * 6.5 + t.phase) * 4.5;
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-5, r * 0.55);
    ctx.quadraticCurveTo(-16, r + 3 + wag, -11, r + 13);
    ctx.moveTo(5, r * 0.55);
    ctx.quadraticCurveTo(16, r + 3 - wag, 11, r + 13);
    ctx.stroke();

    // 귀
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = phased ? '#818CF8' : INK_LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -6);
    ctx.lineTo(-15, -r - 6);
    ctx.lineTo(-3, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, -6);
    ctx.lineTo(15, -r - 6);
    ctx.lineTo(3, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 여우 가면 얼굴
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.quadraticCurveTo(r * 0.98, -r * 0.4, r * 0.85, 2);
    ctx.quadraticCurveTo(0, r * 1.08, 0, r * 1.08);
    ctx.quadraticCurveTo(0, r * 1.08, -r * 0.85, 2);
    ctx.quadraticCurveTo(-r * 0.98, -r * 0.4, 0, -r * 0.9);
    ctx.closePath();
    ctx.fill();
    if (phased) ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 주홍 여우 화장 문양 + 시안 세눈
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, -r * 0.18);
    ctx.stroke();

    ctx.fillStyle = '#06B6D4';
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.quadraticCurveTo(-5, -3.5, -2.5, 0);
    ctx.quadraticCurveTo(-6, 1.5, -9, -1);
    ctx.moveTo(9, -1);
    ctx.quadraticCurveTo(5, -3.5, 2.5, 0);
    ctx.quadraticCurveTo(6, 1.5, 9, -1);
    ctx.fill();
    ctx.restore();
  } else if (t.kind === 'charger') {
    // 화염 오니 가면 요괴 (근육 인간형을 제거하고 수묵 가면 + 타오르는 갈기로 통일!)
    const angle = t.chargeAngle ?? Math.atan2(playerY - t.y, playerX - t.x);
    if (t.chargeState === 'telegraph') {
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * 205, Math.sin(angle) * 205);
      ctx.stroke();
      ctx.restore();
    }

    // 타오르는 불꽃 갈기 코로나
    const flick = Math.sin(timeSec * 20 + t.phase) * 2.5;
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI * 2) / 10 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.24 + flick * 0.4 : r * 0.88;
      const fx = Math.cos(a) * rad;
      const fy = Math.sin(a) * rad - 2;
      if (i === 0) ctx.moveTo(fx, fy);
      else ctx.lineTo(fx, fy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 상아 쌍뿔
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(-11, -8);
    ctx.lineTo(-15, -r - 6);
    ctx.lineTo(-4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, -8);
    ctx.lineTo(15, -r - 6);
    ctx.lineTo(4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 진홍 오니 얼굴
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(0, 1, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 황금 분노 눈 + 송곳니
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-9, -2);
    ctx.lineTo(-2.5, 0.5);
    ctx.lineTo(-7, 3);
    ctx.closePath();
    ctx.moveTo(9, -2);
    ctx.lineTo(2.5, 0.5);
    ctx.lineTo(7, 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-2, 8);
    ctx.moveTo(6, 8);
    ctx.lineTo(4, 4);
    ctx.lineTo(2, 8);
    ctx.fill();
  } else if (t.kind === 'boss') {
    // 3종 보스 시각 차별화 (0 KB 프로시저럴 오버레이: 달마 / 철갑 수호장군 / 구미호 영주)
    if (t.bossArchetype === 'kitsune' && t.isPhasedOut) {
      ctx.globalAlpha = 0.38;
    }

    // 광폭화 (HP 50% 이하) 진홍 화염 오라 링
    if (t.bossEnraged) {
      const pulse = Math.sin(timeSec * 14) * 4;
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 14 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 거대 쇼군 요괴 달마 (보스)
    if (t.fireTimer !== undefined && t.fireTimer < 0.75) {
      const aimAngle = Math.atan2(playerY - t.y, playerX - t.x);
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      for (const spread of [-0.26, 0, 0.26]) {
        const a = aimAngle + spread;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 195, Math.sin(a) * 195);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 회전 귀화 / 구미호 영혼구 3개
    const orbColor =
      t.bossArchetype === 'kitsune'
        ? '#A855F7'
        : t.bossArchetype === 'shogun'
          ? '#94A3B8'
          : '#FACC15';
    for (let i = 0; i < 3; i += 1) {
      const oa = timeSec * (t.bossEnraged ? 3.8 : 2.2) + (i * Math.PI * 2) / 3;
      ctx.fillStyle = orbColor;
      ctx.beginPath();
      ctx.arc(Math.cos(oa) * (r + 12), Math.sin(oa) * (r + 12), t.bossArchetype === 'kitsune' ? 5 : 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 철갑 수호장군 회전 철방패 아크
    if (t.bossArchetype === 'shogun') {
      const sa = t.shieldAngle ?? Math.PI / 2;
      ctx.save();
      ctx.rotate(sa);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, -0.92, 0.92);
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, -0.82, 0.82);
      ctx.stroke();
      ctx.restore();
    }

    // 쇼군 황금 쿠와가타 쌍뿔
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-16, -r * 0.65);
    ctx.quadraticCurveTo(-29, -r - 3, -23, -r - 17);
    ctx.quadraticCurveTo(-13, -r - 6, -6, -r * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, -r * 0.65);
    ctx.quadraticCurveTo(29, -r - 3, 23, -r - 17);
    ctx.quadraticCurveTo(13, -r - 6, 6, -r * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 달마 본체 (단정한 2톤 옻칠 보라 셀 아트)
    ctx.fillStyle = t.hitFlash > 0.2 ? '#FEF08A' : '#5B21B6';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = t.hitFlash > 0.2 ? '#FDE047' : '#3B0764';
    ctx.beginPath();
    ctx.arc(-6, 6, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 황금 내곽 테두리
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2);
    ctx.stroke();

    // 눈 & 입
    if (t.hitFlash > 0.25) {
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-15, -7);
      ctx.lineTo(-7, -3);
      ctx.lineTo(-15, 1);
      ctx.moveTo(15, -7);
      ctx.lineTo(7, -3);
      ctx.lineTo(15, 1);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = INK_LINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.lineTo(-5, -3);
      ctx.lineTo(-14, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18, -8);
      ctx.lineTo(5, -3);
      ctx.lineTo(14, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = INK_LINE;
    ctx.beginPath();
    ctx.roundRect(-13, 8, 26, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-9, 17);
    ctx.lineTo(-6.5, 10);
    ctx.lineTo(-4, 17);
    ctx.moveTo(9, 17);
    ctx.lineTo(6.5, 10);
    ctx.lineTo(4, 17);
    ctx.fill();

    // 상단 세그먼트 HP 바
    const segW = 13;
    const segGap = 3.5;
    const totalW = t.maxHp * segW + (t.maxHp - 1) * segGap;
    const startX = -totalW / 2;
    const barY = -r - 26;
    ctx.fillStyle = 'rgba(24, 21, 19, 0.85)';
    ctx.beginPath();
    ctx.roundRect(startX - 4, barY - 3, totalW + 8, 11, 5);
    ctx.fill();
    for (let i = 0; i < t.maxHp; i += 1) {
      ctx.fillStyle = i < t.hp ? '#FACC15' : 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.roundRect(startX + i * (segW + segGap), barY, segW, 5, 2.5);
      ctx.fill();
    }
  } else {
    // 가시 수리검 (고대비 2톤 흑철·진홍 회전 수리검)
    const dangerPulse = Math.sin(timeSec * 8 + t.phase) * 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 10 + dangerPulse * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(timeSec * 2.5);
    const spikes = 8;
    for (let i = 0; i < spikes; i += 1) {
      const a0 = (i * Math.PI * 2) / spikes;
      const aLeft = a0 - Math.PI / spikes;
      const aRight = a0 + Math.PI / spikes;
      const tipR = r + 8.5;
      const baseR = r * 0.56;

      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(aLeft) * baseR, Math.sin(aLeft) * baseR);
      ctx.lineTo(Math.cos(a0) * tipR, Math.sin(a0) * tipR);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#881337';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a0) * tipR, Math.sin(a0) * tipR);
      ctx.lineTo(Math.cos(aRight) * baseR, Math.sin(aRight) * baseR);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const rad = i % 2 === 0 ? r + 8.5 : r * 0.56;
      const a = (i * Math.PI) / spikes;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = INK_LINE;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-3.8, -3.8);
    ctx.lineTo(3.8, 3.8);
    ctx.moveTo(3.8, -3.8);
    ctx.lineTo(-3.8, 3.8);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSpriteYokaiTarget(
  ctx: CanvasRenderingContext2D,
  t: TargetEntity,
  sprite: HTMLImageElement,
  timeSec: number,
  playerX: number,
  playerY: number,
): void {
  const r = t.radius;

  if (t.kind === 'lantern') {
    const glow = 0.2 + Math.sin(timeSec * 4 + t.phase) * 0.05;
    ctx.fillStyle = `rgba(245, 158, 11, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
    ctx.fill();

    const size = r * 2.55;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    return;
  }

  if (t.kind === 'gold') {
    ctx.save();
    ctx.rotate(Math.sin(timeSec * 2.4 + t.phase) * 0.08);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
    ctx.fill();
    const size = r * 2.42;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (t.kind === 'sakura') {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(timeSec * 0.75);
    const size = r * 2.45;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (t.kind === 'bomb') {
    // 이로운 연쇄 폭발 보너스임을 직관적으로 보여주는 따뜻한 황금빛 점선 폭발 반경
    const pulse = Math.sin(timeSec * 7 + t.phase) * 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.62)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.34 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const size = r * 2.58;
    ctx.drawImage(sprite, -size / 2, -size / 2 - 2, size, size);
    return;
  }

  if (t.kind === 'spike') {
    // 즉사 위험물: 고대비 진홍 펄스 경고 링 + 회전하는 가시 수리검
    const dangerPulse = Math.sin(timeSec * 8 + t.phase) * 2.2;
    ctx.save();
    ctx.fillStyle = `rgba(225, 29, 72, ${0.14 + Math.sin(timeSec * 8 + t.phase) * 0.06})`;
    ctx.beginPath();
    ctx.arc(0, 0, r + 11 + dangerPulse * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(225, 29, 72, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 10 + dangerPulse * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(timeSec * 2.2);
    const size = r * 2.85;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (t.kind === 'archer') {
    const aimAngle = Math.atan2(playerY - t.y, playerX - t.x);
    if (t.fireTimer !== undefined && t.fireTimer < 0.75) {
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(aimAngle) * 195, Math.sin(aimAngle) * 195);
      ctx.stroke();
      ctx.restore();
    }

    const size = r * 2.55;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);

    // 조준 방향으로 회전하는 일본 화궁(유미) 인디케이터
    ctx.save();
    ctx.rotate(aimAngle);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(5, 0, r * 0.96, -0.85, 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(r * 1.24, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (t.kind === 'shielded') {
    const shieldAngle = t.shieldAngle ?? Math.PI / 2;
    const size = r * 2.5;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);

    // 정면 강철 방패 아크 (막힘 방향)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, shieldAngle - 1.05, shieldAngle + 1.05);
    ctx.stroke();

    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, shieldAngle - 1.0, shieldAngle + 1.0);
    ctx.stroke();

    // 후면 분홍 약점 핵 (공략 방향)
    const weakAngle = shieldAngle + Math.PI;
    const wx = Math.cos(weakAngle) * r * 1.12;
    const wy = Math.sin(weakAngle) * r * 1.12;
    ctx.fillStyle = '#FB7185';
    ctx.strokeStyle = INK_LINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(wx, wy, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (t.kind === 'phantom') {
    const phased = Boolean(t.isPhasedOut);
    ctx.save();
    if (phased) {
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#818CF8';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const size = r * 2.55;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
    return;
  }

  if (t.kind === 'charger') {
    const angle = t.chargeAngle ?? Math.atan2(playerY - t.y, playerX - t.x);
    if (t.chargeState === 'telegraph') {
      ctx.save();
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * 205, Math.sin(angle) * 205);
      ctx.stroke();
      ctx.restore();
    }
    const size = r * 2.6;
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    return;
  }

  // boss
  if (t.fireTimer !== undefined && t.fireTimer < 0.75) {
    const aimAngle = Math.atan2(playerY - t.y, playerX - t.x);
    ctx.save();
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.68)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    for (const spread of [-0.26, 0, 0.26]) {
      const a = aimAngle + spread;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 195, Math.sin(a) * 195);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 회전 귀화 3개
  for (let i = 0; i < 3; i += 1) {
    const oa = timeSec * 2.2 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(Math.cos(oa) * (r + 12), Math.sin(oa) * (r + 12), 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const size = r * 2.65;
  ctx.drawImage(sprite, -size / 2, -size / 2 - 4, size, size);

  if (t.hitFlash > 0.2) {
    ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(0.65, t.hitFlash * 0.6)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // 상단 세그먼트 HP 바
  const segW = 13;
  const segGap = 3.5;
  const totalW = t.maxHp * segW + (t.maxHp - 1) * segGap;
  const startX = -totalW / 2;
  const barY = -r - 28;
  ctx.fillStyle = 'rgba(24, 21, 19, 0.85)';
  ctx.beginPath();
  ctx.roundRect(startX - 4, barY - 3, totalW + 8, 11, 5);
  ctx.fill();
  for (let i = 0; i < t.maxHp; i += 1) {
    ctx.fillStyle = i < t.hp ? '#FACC15' : 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.roundRect(startX + i * (segW + segGap), barY, segW, 5, 2.5);
    ctx.fill();
  }
}

export function makePreviewTargetEntity(kind: TargetKind, radius: number = 20): TargetEntity {
  return {
    id: 0,
    kind,
    x: 0,
    y: 0,
    radius,
    vx: 0,
    phase: 0,
    hp: kind === 'boss' ? 3 : 1,
    maxHp: kind === 'boss' ? 3 : 1,
    hitFlash: 0,
    shieldAngle: Math.PI / 2,
    alive: true,
  };
}
