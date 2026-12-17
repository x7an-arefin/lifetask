declare module '@lucide/svelte' {
  import type { Component } from 'svelte';
  export type LucideIcon = Component<{ class?: string; size?: number | string; strokeWidth?: number | string }>;
  export const Icon: LucideIcon;
}

declare module '@lucide/svelte/icons/*' {
  import type { Component } from 'svelte';
  const IconComponent: Component<{ class?: string; size?: number | string; strokeWidth?: number | string }>;
  export default IconComponent;
}

declare module '@lucide/svelte/context' {
  export function setLucideProps(props: Record<string, unknown>): void;
}
