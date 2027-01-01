import type { TargetKind } from '@/types';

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

const spriteCache = new Map<TargetKind, HTMLImageElement>();
let preloaded = false;

const getSpriteUrl = (kind: TargetKind): string => {
  const base = import.meta.env.BASE_URL ?? '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}sprites/${kind}.png`;
};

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

export function preloadTargetSprites(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const kind of TARGET_SPRITE_KINDS) {
    ensureSprite(kind);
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
