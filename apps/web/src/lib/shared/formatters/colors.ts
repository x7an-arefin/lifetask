export type SwatchColor =
  | 'blue'
  | 'cyan'
  | 'green'
  | 'lime'
  | 'yellow'
  | 'amber'
  | 'orange'
  | 'red'
  | 'pink'
  | 'purple'
  | 'violet';

export const SWATCH_COLORS: Array<{ id: SwatchColor; label: string; bgClass: string; textClass: string; borderClass: string; dotClass: string }> = [
  { id: 'blue', label: 'Blue', bgClass: 'bg-blue-500/15', textClass: 'text-blue-400', borderClass: 'border-blue-500/35', dotClass: 'bg-blue-500' },
  { id: 'cyan', label: 'Cyan', bgClass: 'bg-cyan-500/15', textClass: 'text-cyan-400', borderClass: 'border-cyan-500/35', dotClass: 'bg-cyan-500' },
  { id: 'green', label: 'Green', bgClass: 'bg-emerald-500/15', textClass: 'text-emerald-400', borderClass: 'border-emerald-500/35', dotClass: 'bg-emerald-500' },
  { id: 'lime', label: 'Lime', bgClass: 'bg-lime-500/15', textClass: 'text-lime-400', borderClass: 'border-lime-500/35', dotClass: 'bg-lime-500' },
  { id: 'yellow', label: 'Yellow', bgClass: 'bg-yellow-500/15', textClass: 'text-yellow-400', borderClass: 'border-yellow-500/35', dotClass: 'bg-yellow-500' },
  { id: 'amber', label: 'Amber', bgClass: 'bg-amber-500/15', textClass: 'text-amber-400', borderClass: 'border-amber-500/35', dotClass: 'bg-amber-500' },
  { id: 'orange', label: 'Orange', bgClass: 'bg-orange-500/15', textClass: 'text-orange-400', borderClass: 'border-orange-500/35', dotClass: 'bg-orange-500' },
  { id: 'red', label: 'Coral', bgClass: 'bg-rose-500/15', textClass: 'text-rose-400', borderClass: 'border-rose-500/35', dotClass: 'bg-rose-500' },
  { id: 'pink', label: 'Pink', bgClass: 'bg-pink-500/15', textClass: 'text-pink-400', borderClass: 'border-pink-500/35', dotClass: 'bg-pink-500' },
  { id: 'purple', label: 'Purple', bgClass: 'bg-violet-500/15', textClass: 'text-violet-400', borderClass: 'border-violet-500/35', dotClass: 'bg-violet-500' }
];

/**
- @author arefin
- @description Resolves semantic Tailwind utility classes for a LifeTask 10-swatch color key
*/
export function getSwatchClasses(color: string | null | undefined) {
  const normalized = color === 'violet' ? 'purple' : color;
  return SWATCH_COLORS.find((item) => item.id === normalized) ?? SWATCH_COLORS[0];
}

/**
- @author arefin
- @description Returns the solid dot utility class for a LifeTask color swatch key
*/
export function dotColor(color: string | null | undefined): string {
  return getSwatchClasses(color).dotClass;
}
