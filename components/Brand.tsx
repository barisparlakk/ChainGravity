/** Three steps of presence, the same scale every page uses. */
export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <rect x="0" y="16" width="7" height="10" fill="#c6ccd3" />
      <rect x="9.5" y="9" width="7" height="17" fill="#7fd8b6" />
      <rect x="19" y="0" width="7" height="26" fill="#16b981" />
    </svg>
  );
}
