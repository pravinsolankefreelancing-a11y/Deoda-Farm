export interface StandardPlotColor {
  id: string;
  labelEn: string;
  labelMr: string;
  hex: string;
}

/**
 * Standard 10-color coding palette for individual plot categorization
 * (e.g. facing, phase, premium corner, investor hold, or reserved blocks).
 */
export const STANDARD_PLOT_COLORS: readonly StandardPlotColor[] = [
  { id: 'emerald', labelEn: 'Emerald', labelMr: 'पाचू हिरवा', hex: '#10b981' },
  { id: 'amber', labelEn: 'Amber', labelMr: 'पिवळा अंबर', hex: '#f59e0b' },
  { id: 'rose', labelEn: 'Rose', labelMr: 'लाल गुलाबी', hex: '#f43f5e' },
  { id: 'blue', labelEn: 'Blue', labelMr: 'निळा', hex: '#3b82f6' },
  { id: 'cyan', labelEn: 'Cyan', labelMr: 'फिरोजी', hex: '#06b6d4' },
  { id: 'violet', labelEn: 'Violet', labelMr: 'जांभळा', hex: '#8b5cf6' },
  { id: 'orange', labelEn: 'Orange', labelMr: 'नारिंगी', hex: '#f97316' },
  { id: 'lime', labelEn: 'Lime', labelMr: 'लिंबू हिरवा', hex: '#84cc16' },
  { id: 'pink', labelEn: 'Pink', labelMr: 'गुलाबी', hex: '#ec4899' },
  { id: 'slate', labelEn: 'Slate', labelMr: 'करडा', hex: '#64748b' },
] as const;

export const ALLOWED_PLOT_COLOR_HEX: ReadonlySet<string> = new Set(
  STANDARD_PLOT_COLORS.map((c) => c.hex.toLowerCase())
);

export function isValidPlotColorHex(value?: string | null): value is string {
  if (!value || typeof value !== 'string') return false;
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function getPlotColorName(hex: string, lang: 'en' | 'mr'): string {
  const match = STANDARD_PLOT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
  if (!match) return hex;
  return lang === 'mr' ? match.labelMr : match.labelEn;
}
