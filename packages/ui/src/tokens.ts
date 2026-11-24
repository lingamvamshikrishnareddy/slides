import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const tokens = {
  colors: {
    primary: '#3b82f6',
    primaryHover: '#2563eb',
    selection: '#3b82f6',
    selectionFill: 'rgba(59, 130, 246, 0.1)',
    handleBorder: '#2563eb',
    handleFill: '#ffffff',
    guideColor: '#ef4444'
  },
  stage: {
    defaultWidth: 960,
    defaultHeight: 540,
    aspectRatio: 16 / 9
  }
} as const;
