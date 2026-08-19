import type { ShapeKind } from "../game/data";

type P = { className?: string };

export const IconCoin = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#b8860b" strokeWidth="2" />
    <circle cx="12" cy="12" r="6.2" fill="#ffbe0b" stroke="#b8860b" strokeWidth="1.4" />
    <path d="M12 8.4v7.2M9.6 10.2h4.8M9.6 13.8h4.8" stroke="#8a5a00" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconGear = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 0 0 12 8.5zm9 3.5c0-.6-.05-1.2-.16-1.77l2.03-1.58-2-3.46-2.4.97a9.06 9.06 0 0 0-3.05-1.77L15 2h-4l-.42 2.39a9.06 9.06 0 0 0-3.05 1.77l-2.4-.97-2 3.46 2.03 1.58A9.13 9.13 0 0 0 5 12c0 .6.05 1.2.16 1.77l-2.03 1.58 2 3.46 2.4-.97a9.06 9.06 0 0 0 3.05 1.77L11 22h4l.42-2.39a9.06 9.06 0 0 0 3.05-1.77l2.4.97 2-3.46-2.03-1.58c.11-.57.16-1.17.16-1.77z" />
  </svg>
);

export const IconPeople = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M2.5 19c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5z" />
    <circle cx="17" cy="9.5" r="2.5" />
    <path d="M14.6 19c.4-2.6 2-4.3 4.4-4.6 1.9.3 3.2 1.8 3.5 4.6z" />
  </svg>
);

export const IconTap = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M9.5 11.2V6.5a1.8 1.8 0 0 1 3.6 0v4.2l4.6 1.2c1 .25 1.7 1.1 1.7 2.1v3.2c0 2.6-2.1 4.8-4.8 4.8h-2.9c-1.3 0-2.5-.6-3.3-1.7l-3.6-5c-.6-.8-.4-1.9.4-2.5.7-.5 1.7-.4 2.3.2l2 2z" />
    <path d="M7.2 5.4a4.6 4.6 0 0 1 8.2 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
  </svg>
);

export const IconBolt = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5z" />
  </svg>
);

export const IconTrophy = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M6 3h12v2h3v3c0 2.5-2 4.5-4.4 4.9A6 6 0 0 1 13 16.9V19h3v2H8v-2h3v-2.1a6 6 0 0 1-3.6-3A5 5 0 0 1 3 8V5h3zm-1 4v1a3 3 0 0 0 1.6 2.7A9.6 9.6 0 0 1 6 7zm14 0h-1a9.6 9.6 0 0 1-.6 3.7A3 3 0 0 0 20 8z" />
  </svg>
);

export const IconSound = ({ className, off }: P & { off?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M4 9v6h4l5 4V5L8 9z" />
    {off ? (
      <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
    ) : (
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
    )}
  </svg>
);

export const IconClose = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconChevron = ({ className, up }: P & { up?: boolean }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    {up ? <path d="M5 15l7-7 7 7" /> : <path d="M5 9l7 7 7-7" />}
  </svg>
);

export const IconRestart = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <path d="M20 12a8 8 0 1 1-2.3-5.6" />
    <path d="M20 3v4h-4" strokeLinejoin="round" />
  </svg>
);

export const IconClock = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </svg>
);

/** Silhueta de prédio conforme o formato do tipo */
export const BuildingIcon = ({ shape, cor, cor2, className }: P & { shape: ShapeKind; cor: string; cor2: string }) => {
  const common = { className };
  switch (shape) {
    case "kiosk":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="4" y="10" width="16" height="11" rx="1" fill={cor} />
          <path d="M3 10l2-4h14l2 4z" fill={cor2} />
          <path d="M5.5 10v-3M10 10V6M14 10V6M18.5 10V7" stroke={cor} strokeWidth="1.6" />
          <rect x="7" y="13" width="10" height="4" rx="0.8" fill="#0b1533" opacity="0.35" />
        </svg>
      );
    case "house":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="5" y="11" width="14" height="10" rx="1" fill={cor} />
          <path d="M3.5 11.5 12 4l8.5 7.5z" fill={cor2} />
          <rect x="10" y="15" width="4" height="6" fill="#0b1533" opacity="0.4" />
          <rect x="16" y="5" width="2" height="4" fill={cor2} />
        </svg>
      );
    case "shop":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="4" y="8" width="16" height="13" rx="1" fill={cor} />
          <rect x="3" y="6" width="18" height="4" rx="1" fill={cor2} />
          <rect x="6.5" y="13" width="11" height="5" rx="0.8" fill="#0b1533" opacity="0.35" />
          <path d="M3 10h18" stroke={cor} strokeWidth="1.2" />
        </svg>
      );
    case "mid":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="5" y="7" width="14" height="14" rx="1" fill={cor} />
          <rect x="7" y="4" width="4" height="3" fill={cor2} />
          <rect x="15" y="2" width="1.6" height="5" fill={cor2} />
          {[10, 14, 18].map((y) => (
            <rect key={y} x="7.5" y={y - 1.6} width="9" height="2" rx="0.6" fill="#0b1533" opacity="0.32" />
          ))}
        </svg>
      );
    case "tower":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="6" y="5" width="12" height="16" rx="1" fill={cor} />
          <rect x="8" y="2.5" width="8" height="2.5" fill={cor2} />
          <rect x="11.4" y="0.5" width="1.2" height="2.5" fill={cor2} />
          {[8, 11.5, 15, 18.5].map((y) => (
            <rect key={y} x="8" y={y - 1.2} width="8" height="1.6" rx="0.5" fill="#0b1533" opacity="0.32" />
          ))}
        </svg>
      );
    case "dome":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="3.5" y="13" width="17" height="8" rx="1.5" fill={cor} />
          <path d="M4 13a8 8 0 0 1 16 0z" fill={cor2} />
          <rect x="11" y="3" width="2" height="3" fill={cor} />
          <rect x="6.5" y="16" width="11" height="2.4" rx="1" fill="#0b1533" opacity="0.3" />
        </svg>
      );
    case "mega":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <path d="M8 21V8l4-6 4 6v13z" fill={cor} />
          <rect x="11.3" y="0" width="1.4" height="3" fill={cor2} />
          <circle cx="12" cy="10" r="1.6" fill={cor2} />
          {[13, 16, 19].map((y) => (
            <rect key={y} x="9.5" y={y - 1} width="5" height="1.6" rx="0.5" fill="#0b1533" opacity="0.32" />
          ))}
        </svg>
      );
  }
};

export const IconLock = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z" />
    <circle cx="12" cy="15" r="1.6" fill="#0b1533" />
  </svg>
);

export const IconStar = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" />
  </svg>
);

export const IconFace = ({ className, mood }: P & { mood: "happy" | "ok" | "sad" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#b8860b" strokeWidth="1.6" />
    <circle cx="8.6" cy="10" r="1.4" fill="#5a3c00" />
    <circle cx="15.4" cy="10" r="1.4" fill="#5a3c00" />
    {mood === "happy" && <path d="M7.5 14c1 2.4 2.6 3.6 4.5 3.6S15.5 16.4 16.5 14" stroke="#5a3c00" strokeWidth="1.8" strokeLinecap="round" />}
    {mood === "ok" && <path d="M8 15.4h8" stroke="#5a3c00" strokeWidth="1.8" strokeLinecap="round" />}
    {mood === "sad" && <path d="M7.5 17c1-2.4 2.6-3.6 4.5-3.6s3.5 1.2 4.5 3.6" stroke="#5a3c00" strokeWidth="1.8" strokeLinecap="round" />}
  </svg>
);

export const IconCheck = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 12.5l5 5L19.5 7" />
  </svg>
);

export const IconArrowUp = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
  </svg>
);

export const IconMap = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M9 3 3.5 5.2a1 1 0 0 0-.5.9v13.4a1 1 0 0 0 1.4.9L9 18.5l6 2.5 5.5-2.2a1 1 0 0 0 .5-.9V4.5a1 1 0 0 0-1.4-.9L15 5.5zm0 2.2v11.6l6 2.4V6.9z" />
  </svg>
);

export const IconTarget = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" fillRule="evenodd" />
  </svg>
);

export const IconBuild = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M3 21V10l5-3v14zm7 0V4l6 3v14zm8 0v-9l3 1.5V21z" />
  </svg>
);
