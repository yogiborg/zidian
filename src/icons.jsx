// Line icons (24px grid, 1.8 stroke), used instead of emoji so the UI looks consistent.
const icon = (paths) => function Icon({ size = 18, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ display: "inline-block", verticalAlign: "-0.2em", flexShrink: 0, ...style }}>
      {paths}
    </svg>
  );
};

export const Speaker = icon(<><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>);
export const Refresh = icon(<><path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" /><path d="M3 21v-5h5" /></>);
export const Plus = icon(<path d="M12 5v14M5 12h14" />);
export const ChevronDown = icon(<path d="m6 9 6 6 6-6" />);
export const ChevronLeft = icon(<path d="m15 6-6 6 6 6" />);
export const ChevronRight = icon(<path d="m9 6 6 6-6 6" />);
export const ChevronUp = icon(<path d="m6 15 6-6 6 6" />);
export const Sun = icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
export const Moon = icon(<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" />);
export const Close = icon(<path d="M18 6 6 18M6 6l12 12" />);
export const Pen = icon(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>);
export const Book = icon(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" /><path d="M20 17v4H6.5A2.5 2.5 0 0 1 4 18.5" /></>);
export const ArrowLeft = icon(<path d="M19 12H5M12 19l-7-7 7-7" />);
export const Check = icon(<path d="M20 6 9 17l-5-5" />);
export const Clock = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
