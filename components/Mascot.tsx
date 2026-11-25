type MascotProps = {
  /** "book" is the header mascot; "avatar" is the round badge next to bot bubbles. */
  variant?: "book" | "avatar";
  size?: number;
  wiggle?: boolean;
  className?: string;
};

const INK = "#2B2160";

/** ספרון, the app mascot: an open book with a face. Ported from docs/mockup.html. */
export function Mascot({ variant = "book", size, wiggle = false, className }: MascotProps) {
  const classes = [wiggle ? "wiggle" : "", className ?? ""].filter(Boolean).join(" ") || undefined;

  if (variant === "avatar") {
    const s = size ?? 36;
    return (
      <svg
        width={s}
        height={s}
        viewBox="0 0 48 48"
        aria-hidden="true"
        className={classes}
        style={{ flexShrink: 0 }}
        data-testid="mascot-avatar"
      >
        <circle cx="24" cy="24" r="23" fill="var(--accent)" stroke={INK} strokeWidth="2" />
        <path d="M10 16c5-2 9-2 14 1v20c-5-3-9-3-14-1z" fill="#FFFFFF" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <path d="M38 16c-5-2-9-2-14 1v20c5-3 9-3 14-1z" fill="#FFFFFF" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="17" cy="24" r="2" fill={INK} />
        <circle cx="31" cy="24" r="2" fill={INK} />
        <path d="M21 29c2 2 4 2 6 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  const s = size ?? 48;
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 48 48"
      role="img"
      aria-label="ספרון, הדמות של האפליקציה"
      className={classes}
      style={{ flexShrink: 0 }}
    >
      <path d="M6 12c6-3 12-3 18 1v28c-6-4-12-4-18-1z" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M42 12c-6-3-12-3-18 1v28c6-4 12-4 18-1z" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="15" cy="23" r="2.6" fill={INK} />
      <circle cx="33" cy="23" r="2.6" fill={INK} />
      <circle cx="12" cy="29" r="2.4" fill="#FFB3A8" />
      <circle cx="36" cy="29" r="2.4" fill="#FFB3A8" />
      <path d="M20 30c2 3 6 3 8 0" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
