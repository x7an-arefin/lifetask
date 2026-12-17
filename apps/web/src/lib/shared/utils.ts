import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
- @author arefin
- @description Combines conditional class names and merges conflicting Tailwind utilities
*/
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
