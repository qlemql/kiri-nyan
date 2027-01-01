import type { CatSkinId, TargetKind } from '@/types';

const TARGET_SPRITE_KINDS: readonly TargetKind[] = [
  'lantern',
  'gold',
  'sakura',
  'bomb',
  'spike',
  'archer',
  'shielded',
  'phantom',
  'charger',
  'boss',
];

const HERO_SKIN_IDS: readonly CatSkinId[] = [
  'classic',
  'calico',
  'shadow',
  'sakura_lord',
  'moon_fox',
  'emperor',
];

const spriteCache = new Map<TargetKind, HTMLImageElement>();
const heroSpriteCache = new Map<CatSkinId, HTMLImageElement>();
let preloaded = false;

const getNormalizedBase = (): string => {
  const base = import.meta.env.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
};

const getSpriteUrl = (kind: TargetKind): string => `${getNormalizedBase()}sprites/${kind}.png`;

const getHeroSpriteUrl = (skinId: CatSkinId): string =>
  `${getNormalizedBase()}sprites/cat_${skinId}.png`;

const ensureSprite = (kind: TargetKind): HTMLImageElement | null => {
  if (typeof Image === 'undefined') return null;

  let img = spriteCache.get(kind);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = getSpriteUrl(kind);
    spriteCache.set(kind, img);
  }
  return img;
};

const ensureHeroSprite = (skinId: CatSkinId): HTMLImageElement | null => {
  if (typeof Image === 'undefined') return null;

  let img = heroSpriteCache.get(skinId);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = getHeroSpriteUrl(skinId);
    heroSpriteCache.set(skinId, img);
  }
  return img;
};

export function preloadTargetSprites(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const kind of TARGET_SPRITE_KINDS) {
    ensureSprite(kind);
  }
  for (const skinId of HERO_SKIN_IDS) {
    ensureHeroSprite(skinId);
  }
}

export function getTargetSprite(kind: TargetKind): HTMLImageElement | null {
  const img = ensureSprite(kind);
  if (!img || !img.complete || img.naturalWidth <= 0) {
    return null;
  }
  return img;
}

export function onTargetSpriteReady(kind: TargetKind, cb: () => void): () => void {
  const img = ensureSprite(kind);
  if (!img) return () => {};
  if (img.complete && img.naturalWidth > 0) {
    return () => {};
  }
  const handler = () => cb();
  img.addEventListener('load', handler, { once: true });
  return () => img.removeEventListener('load', handler);
}

export function getHeroSprite(skinId: CatSkinId): HTMLImageElement | null {
  const img = ensureHeroSprite(skinId);
  if (!img || !img.complete || img.naturalWidth <= 0) {
    return null;
  }
  return img;
}

export function onHeroSpriteReady(skinId: CatSkinId, cb: () => void): () => void {
  const img = ensureHeroSprite(skinId);
  if (!img) return () => {};
  if (img.complete && img.naturalWidth > 0) {
    return () => {};
  }
  const handler = () => cb();
  img.addEventListener('load', handler, { once: true });
  return () => img.removeEventListener('load', handler);
}
