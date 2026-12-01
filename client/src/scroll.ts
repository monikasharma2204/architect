// Smooth scrolling that respects the reduced-motion setting.
// The sticky header height is handled with CSS scroll-margin-top on each section.

export const SECTION_IDS = ['home', 'about', 'featured', 'contact'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  // Move keyboard focus to the section so screen readers announce the jump.
  el.focus({ preventScroll: true });
  return true;
}
