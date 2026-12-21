import type { Variants } from '@humanspeak/svelte-motion';

export const SPRINGS = {
  snappy: { type: 'spring' as const, visualDuration: 0.22, bounce: 0.16 },
  gentle: { type: 'spring' as const, visualDuration: 0.3, bounce: 0.12 },
  pop: { type: 'spring' as const, stiffness: 460, damping: 24 },
  drawer: { type: 'spring' as const, visualDuration: 0.28, bounce: 0.08 }
};

export const EASE = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: [0.4, 0, 0.2, 1] as const
};

export const LIST_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: (index: unknown = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: Math.min(typeof index === 'number' ? index : 0, 8) * 0.03,
      duration: 0.2,
      ease: EASE.out
    }
  })
};

/**
- @author arefin
- @description Builds staggered initial and animate motion props capped to stay under the Doherty Threshold
*/
export function staggerTransition(index: number) {
  return {
    delay: Math.min(index, 8) * 0.028,
    duration: 0.2,
    ease: EASE.out
  };
}
