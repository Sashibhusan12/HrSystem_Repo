import { useId } from "react";

/** The product name, in one place. */
export const BRAND_NAME = "Staffique";

/**
 * The Staffique mark: one gold "S" stroke whose top end carries a dot, so it also reads as a person.
 * Same drawing as the mobile app icon.
 */
export default function BrandMark({ size = 20, title }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="320 240 440 530" role={title ? "img" : undefined}
      aria-hidden={title ? undefined : "true"} aria-label={title}>
      <defs>
        <linearGradient id={`sq-gold-${id}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#f6e2ae" />
          <stop offset="0.45" stopColor="#d4b06a" />
          <stop offset="1" stopColor="#a27d34" />
        </linearGradient>
      </defs>
      <path
        d="M 655 372 C 640 300, 520 280, 452 312 C 372 350, 372 452, 470 488 L 560 520 C 660 556, 662 668, 580 710 C 500 750, 392 724, 362 652"
        fill="none" stroke={`url(#sq-gold-${id})`} strokeWidth="78" strokeLinecap="round" strokeLinejoin="round"
      />
      <circle cx="700" cy="300" r="46" fill={`url(#sq-gold-${id})`} />
    </svg>
  );
}
