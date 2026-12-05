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

// Scroll-in animations: elements with class "reveal" fade and rise into view
// as they enter the viewport. With reduced motion (or no IntersectionObserver)
// everything is simply visible. Returns a cleanup function.
export function observeReveals(root: ParentNode): () => void {
  const els = root.querySelectorAll('.reveal');
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return () => {};
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );
  els.forEach((el) => io.observe(el));
  return () => io.disconnect();
}
