type IconProps = { className?: string };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconClose({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

export function IconArrowUp({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M10 16V4M5 9l5-5 5 5" />
    </svg>
  );
}

export function IconChat({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z" />
    </svg>
  );
}

export function IconSun({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <circle cx="10" cy="10" r="3.25" />
      <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1.06 1.06M14.24 14.24l1.06 1.06M4.7 15.3l1.06-1.06M14.24 5.76l1.06-1.06" />
    </svg>
  );
}

export function IconMoon({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M16.5 12.2A6.75 6.75 0 0 1 7.8 3.5a6.75 6.75 0 1 0 8.7 8.7z" />
    </svg>
  );
}

export function IconUser({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <circle cx="10" cy="7" r="3.25" />
      <path d="M3.75 16.5a6.25 6.25 0 0 1 12.5 0" />
    </svg>
  );
}

export function IconSignOut({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M8 3.75H5.25a1.5 1.5 0 0 0-1.5 1.5v9.5a1.5 1.5 0 0 0 1.5 1.5H8" />
      <path d="M12.5 6.5 16 10l-3.5 3.5M16 10H8" />
    </svg>
  );
}

export function IconMore({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} fill="currentColor">
      <circle cx="4.5" cy="10" r="1.5" />
      <circle cx="10" cy="10" r="1.5" />
      <circle cx="15.5" cy="10" r="1.5" />
    </svg>
  );
}

export function IconBack({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M12.5 4.5L7 10l5.5 5.5" />
    </svg>
  );
}

export function IconClock({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="clock" viewBox="0 0 20 20" className={className} {...stroke}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v4l2.5 2" />
    </svg>
  );
}

export function IconBookAdd({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M4 15.5V4.5A1.5 1.5 0 0 1 5.5 3H15v10H5.5A1.5 1.5 0 0 0 4 14.5v1A1.5 1.5 0 0 0 5.5 17H15" />
      <path d="M9.5 5.5v5M7 8h5" />
    </svg>
  );
}

export function IconPlus({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="plus" viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  );
}

export function IconCheck({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="check" viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

export function IconChevronDown({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M6 8l4 4 4-4" />
    </svg>
  );
}

export function IconUndo({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="undo" viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M7.5 5 4 8.5 7.5 12" />
      <path d="M4 8.5h7.5a4.25 4.25 0 0 1 0 8.5H9" />
    </svg>
  );
}

export function IconVideo({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="video" viewBox="0 0 20 20" className={className} {...stroke}>
      <rect x="3" y="4.5" width="14" height="11" rx="2" />
      <path d="M8.75 7.75v4.5L12.5 10z" />
    </svg>
  );
}

export function IconBook({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="book" viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M10 5.5C8.5 4.25 6.25 4 3.5 4.25v11c2.75-.25 5 0 6.5 1.25 1.5-1.25 3.75-1.5 6.5-1.25v-11C13.75 4 11.5 4.25 10 5.5z" />
      <path d="M10 5.5v11" />
    </svg>
  );
}

export function IconAudio({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="audio" viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M3.75 12.5V10a6.25 6.25 0 0 1 12.5 0v2.5" />
      <rect x="3.75" y="11.5" width="3" height="4.5" rx="1" />
      <rect x="13.25" y="11.5" width="3" height="4.5" rx="1" />
    </svg>
  );
}

export function IconSpeaker({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M3.5 8v4h2.75L10 15.25V4.75L6.25 8z" />
      <path d="M12.75 7.5a3.5 3.5 0 0 1 0 5M14.75 5.25a6.75 6.75 0 0 1 0 9.5" />
    </svg>
  );
}

export function IconArticle({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="article" viewBox="0 0 20 20" className={className} {...stroke}>
      <rect x="4" y="3" width="12" height="14" rx="1.5" />
      <path d="M7 7h6M7 10h6M7 13h3.5" />
    </svg>
  );
}

export function IconExternal({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="external" viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M11.5 4H16v4.5M16 4l-7 7" />
      <path d="M14 11.5v3a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 4 14.5v-7A1.5 1.5 0 0 1 5.5 6h3" />
    </svg>
  );
}

export function IconTranslate({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className} {...stroke}>
      <path d="M3 5h8M7 3v2M9.5 5c-.6 3-2.800 5.300-6 6.500M4.800 7.500c1 2 2.800 3.400 5 4M10.500 17l3-7.500 3 7.500M11.500 14.500h4" />
    </svg>
  );
}

export function IconGlobe({ className }: IconProps) {
  return (
    <svg aria-hidden data-icon="globe" viewBox="0 0 20 20" className={className} {...stroke}>
      <circle cx="10" cy="10" r="7" />
      <path d="M3 10h14M10 3c-2 2.25-2.75 4.5-2.75 7s.75 4.75 2.75 7c2-2.25 2.75-4.5 2.75-7S12 5.25 10 3z" />
    </svg>
  );
}
