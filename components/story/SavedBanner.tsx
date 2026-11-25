/** Green bar after a Google Docs export: "יש! נשמר ב-Google Docs" with an open link. */
export function SavedBanner({ url, className }: { url: string; className?: string }) {
  return (
    <div className={["saved-banner", className].filter(Boolean).join(" ")} role="status">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2B2160" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12l5 5 9-10" />
      </svg>
      <span className="saved-banner__text">יש! נשמר ב-Google Docs</span>
      <a href={url} target="_blank" rel="noopener noreferrer" className="saved-banner__link">
        פתיחה
      </a>
    </div>
  );
}
