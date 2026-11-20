// Íconos de línea propios, viewBox 0 0 16 16, pensados para `stroke` (clase .icon).
export const icons = {
  star: '<path d="M8 1.8l1.9 4 4.3.5-3.2 2.9.9 4.3L8 11.3l-3.9 2.2.9-4.3-3.2-2.9 4.3-.5z"/>',
  commit: '<circle cx="8" cy="8" r="2.6"/><path d="M1.5 8h3.9M10.6 8h3.9"/>',
  pr: '<circle cx="4" cy="3.5" r="1.7"/><circle cx="4" cy="12.5" r="1.7"/><circle cx="12" cy="12.5" r="1.7"/><path d="M4 5.2v5.6M12 10.8V6.5a2 2 0 0 0-2-2H7.5M9 3L7.5 4.5 9 6"/>',
  issue: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r=".9"/>',
  repo: '<path d="M3.5 12.5V3A1.5 1.5 0 0 1 5 1.5h7.5v10H5a1.5 1.5 0 0 0 0 3h7.5"/>',
} as const;

export type IconName = keyof typeof icons;
