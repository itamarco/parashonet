/** Fixed illustration at the top of the story card (hills, sun, clouds, sheep). From the mockup. */
export function StoryScene() {
  const ink = "#2B2160";
  return (
    <svg width="100%" height="100%" viewBox="0 0 360 124" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="300" cy="38" r="20" fill="var(--accent)" stroke={ink} strokeWidth="2.5" />
      <path d="M40 40c0-12 20-12 20 0 9 0 9 12 0 12H34c-9 0-9-12 6-12z" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
      <path d="M150 28c0-10 17-10 17 0 8 0 8 10 0 10h-22c-8 0-8-10 5-10z" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
      <path d="M-10 124c40-50 100-50 150-20s110 20 140-10 70-20 90 0v30z" fill="#7ED37A" stroke={ink} strokeWidth="2.5" />
      <path d="M120 124c30-30 80-34 120-14s60 10 130-6v20z" fill="#5CBF5A" stroke={ink} strokeWidth="2.5" />
      <g stroke={ink} strokeWidth="2">
        <ellipse cx="88" cy="92" rx="13" ry="9" fill="#FFFFFF" />
        <circle cx="77" cy="88" r="5.5" fill="#FFFFFF" />
        <path d="M82 100v6M94 100v6" />
        <ellipse cx="200" cy="104" rx="11" ry="8" fill="#FFFFFF" />
        <circle cx="210" cy="100" r="5" fill="#FFFFFF" />
        <path d="M195 111v5M205 111v5" />
      </g>
    </svg>
  );
}
