/** Copy of energo-sys-ui/src/components/icons.ts, so the panel previews the real icons. */
export const icons = {
  chevron: '<path d="M9 5l7 7-7 7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  plan: '<path d="M4 4h16v16H4zM4 10h7V4M11 14v6M15 10h5M11 10v1"/>',
  panel: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M13 6l-4 6h6l-4 6"/>',
  home: '<path d="M3 11l9-8 9 8M5 9.5V21h14V9.5M9 15a4.2 4.2 0 0 1 6 0M12 18h.01"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 7.7-8 9-4.6-1.3-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5"/>',
  tools: '<path d="M14.5 6.5a4 4 0 0 1 5-3.8l-2.6 2.6 1.8 1.8 2.6-2.6a4 4 0 0 1-5.4 5L8 17.4A2.3 2.3 0 1 1 4.7 14l8-8"/><path d="M4 4l5 5"/>',
  eye: '<path d="M2 12c2.5-4.5 6-7 10-7s7.500 2.500 10 7c-2.500 4.500-6 7-10 7s-7.500-2.500-10-7z"/><circle cx="12" cy="12" r="3"/>',
  building: '<path d="M5 21V3h10v18M15 9h4v12M3 21h18M8 7h1M11 7h1M8 11h1M11 11h1M8 15h1M11 15h1"/>',
  shop: '<path d="M4 10v11h16V10M3 10l2-6h14l2 6zM9 21v-6h6v6"/>',
  factory: '<path d="M3 21V11l6 4v-4l6 4V4h5v17zM7 18h1M11 18h1M15 18h1"/>',
  certificate: '<circle cx="12" cy="9" r="6"/><path d="M9.500 9l2 2 3.500-4M8.500 14.500L7 22l5-2.500L17 22l-1.500-7.500"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  pin: '<path d="M12 21c4.500-4.700 7-8 7-11a7 7 0 1 0-14 0c0 3 2.500 6.300 7 11z"/><circle cx="12" cy="10" r="2.500"/>',
  phone: '<path d="M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  facebook: '<path d="M14 21v-8h3l.5-3.500H14V7.300c0-1 .4-1.800 1.900-1.800h1.700V2.600C17 2.500 16 2.400 15 2.400c-2.600 0-4.400 1.600-4.400 4.500v2.600H7.500V13h3.100v8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.200 3.800-6.500 8-6.500s7.400 2.300 8 6.500"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
} as const;

export type IconName = keyof typeof icons;
