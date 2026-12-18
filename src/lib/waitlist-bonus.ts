/** People needed on the waitlist before spocoi opens (decision 18 December 2026). */
export const WAITLIST_TARGET = 150;

/** Free months of PLUS at opening, by waitlist position: 1–50 → 3, 51–100 → 2, 101–150 → 1. */
export function bonusMonthsForPosition(position: number): 0 | 1 | 2 | 3 {
  if (position < 1) return 0;
  if (position <= 50) return 3;
  if (position <= 100) return 2;
  if (position <= WAITLIST_TARGET) return 1;
  return 0;
}
