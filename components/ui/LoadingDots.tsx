type LoadingDotsProps = {
  /** Screen-reader text. */
  label?: string;
};

/** Three hopping dots (coral, yellow, sky) shown while the story is being written. */
export function LoadingDots({ label = "כותבים…" }: LoadingDotsProps) {
  return (
    <span className="dots" role="status" aria-live="polite">
      <span className="dot d1" aria-hidden="true" />
      <span className="dot d2" aria-hidden="true" />
      <span className="dot d3" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </span>
  );
}
