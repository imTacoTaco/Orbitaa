import { GameSkin } from '../game/skins';

/**
 * Computes WCAG-compliant foreground ink (#07111B or #FFFFFF) for any hex accent fill
 * so primary launch buttons stay crisp across all unlockable orb skins.
 */
export function getContrastInk(hexColor: string): string {
  const clean = hexColor.replace('#', '').trim();
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return '#FFFFFF';
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  return lum > 0.34 ? '#07111B' : '#FFFFFF';
}

export interface UiChromeTokens {
  panelBg: string;
  panelBgOpaque: string;
  insetBg: string;
  subtleBg: string;
  backdropScrim: string;
  border: string;
  accentBorder: string;
  gold: string;
  mint: string;
  ctaBg: string;
  ctaInk: string;
  panelShadow: string;
  barShadow: string;
  hoverClass: string;
}

/**
 * Derives precision-machined Obsidian Celestia / Light Gallery UI tokens
 * directly from the active resolved world + orb skin.
 */
export function getUiChrome(skin: GameSkin): UiChromeTokens {
  const isDark = skin.isDark;
  const p = skin.palette;

  const gold = isDark ? '#FFCA3A' : '#B45309';
  const mint = isDark ? '#2EE6B8' : '#0D9488';

  return {
    panelBg: isDark ? 'rgba(9, 20, 31, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    panelBgOpaque: p.surface,
    insetBg: isDark ? 'rgba(18, 37, 54, 0.88)' : 'rgba(241, 245, 249, 0.92)',
    subtleBg: isDark ? 'rgba(142, 224, 232, 0.07)' : 'rgba(15, 23, 42, 0.045)',
    backdropScrim: isDark ? 'rgba(4, 10, 17, 0.82)' : 'rgba(15, 23, 42, 0.42)',
    border: p.surfaceBorder,
    accentBorder: isDark ? 'rgba(46, 230, 184, 0.32)' : 'rgba(13, 148, 136, 0.30)',
    gold,
    mint,
    ctaBg: p.orbCore,
    ctaInk: getContrastInk(p.orbCore),
    panelShadow: isDark
      ? '0 22px 54px rgba(2, 8, 15, 0.72), inset 0 1px 0 rgba(190, 242, 245, 0.14)'
      : '0 16px 40px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
    barShadow: isDark
      ? '0 10px 26px rgba(2, 8, 15, 0.56), inset 0 1px 0 rgba(190, 242, 245, 0.12)'
      : '0 8px 20px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.94)',
    hoverClass: isDark ? 'hover:bg-white/[0.07]' : 'hover:bg-slate-900/[0.05]',
  };
}
