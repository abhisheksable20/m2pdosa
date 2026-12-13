// Small stroke icons that take the surrounding text colour.
const Svg = ({size = 16, width = 2, children}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
    strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Clock = (p) => (
  <Svg {...p}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M10 2h4" /></Svg>
);
export const Arrow = (p) => <Svg width={2.5} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const Plus = (p) => <Svg size={20} width={2.5} {...p}><path d="M12 5v14M5 12h14" /></Svg>;

// Drawn plate with a dosa: stands in until a dish has a photo.
export const Plate = ({size = 62}) => (
  <svg viewBox="0 0 120 90" width={size} height={size * 0.75} aria-hidden="true">
    <ellipse cx="60" cy="58" rx="54" ry="26" fill="#fff" stroke="#E6DCEA" strokeWidth="2" />
    <path d="M14 52 104 38q8 7 0 16L18 63q-9-4-4-11z" fill="#E9A23B" stroke="#B8721A"
      strokeWidth="2" />
  </svg>
);

export const Star = ({size = 12}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
  </svg>
);
export const Leaf = (p) => (
  <Svg {...p}><path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l8-8" /></Svg>
);
export const Close = (p) => <Svg size={18} width={2.5} {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const Trash = (p) => (
  <Svg size={18} {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></Svg>
);
export const Repeat = (p) => (
  <Svg width={2.5} {...p}><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" />
    <path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></Svg>
);
export const Sparkle = (p) => (
  <Svg size={22} {...p}><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></Svg>
);
export const People = (p) => (
  <Svg size={20} {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></Svg>
);
export const Icon = ({d, ...p}) => <Svg size={20} {...p}><path d={d} /></Svg>;
// Paths for the admin navigation.
export const NAV_ICONS = {
  orders: "M4 5h16v14H4zM4 10h16M9 5v14",
  menu: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6",
  home: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6",
  payments: "M3 6h18v12H3zM3 10h18M7 15h3",
  customers: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
  reports: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  take: "M12 5v14M5 12h14",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
};
