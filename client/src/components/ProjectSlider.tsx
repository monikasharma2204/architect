import { useEffect, useRef, useState } from 'react';
import Photo from './Photo';

export interface SlidePhoto {
  src: string;
  alt: string;
}

// Manual photo slider: large main image, thumbnail strip, previous/next,
// count, keyboard arrows and swipe. No autoplay.
export default function ProjectSlider({ photos, label }: { photos: SlidePhoto[]; label: string }) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const startX = useRef<number | null>(null);
  const count = photos.length;

  const step = (d: number) => setIndex((i) => (i + d + count) % count);

  useEffect(() => {
    setIndex(0);
  }, [photos]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Keep the active thumbnail visible by scrolling the strip itself, not the page.
  useEffect(() => {
    const el = strip.current?.children[index] as HTMLElement | undefined;
    const box = strip.current;
    if (!el || !box) return;
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });
  }, [index]);

  if (!count) return null;
  const current = photos[index];

  return (
    <section className="slider" aria-roledescription="carousel" aria-label={`${label} photos`}>
      <div
        className="slider-stage"
        onPointerDown={(e) => {
          startX.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (startX.current === null) return;
          const dx = e.clientX - startX.current;
          startX.current = null;
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          startX.current = null;
        }}
      >
        <Photo key={current.src} src={current.src} alt={current.alt} className="slider-image" loading="eager" draggable={false} />
        {count > 1 && (
          <>
            <button className="slider-btn slider-prev" onClick={() => step(-1)} aria-label="Previous photo">
              &#8592;
            </button>
            <button className="slider-btn slider-next" onClick={() => step(1)} aria-label="Next photo">
              &#8594;
            </button>
          </>
        )}
        <p className="slider-count" aria-live="polite">
          {index + 1} / {count}
        </p>
      </div>
      {count > 1 && (
        <div className="slider-thumbs" ref={strip}>
          {photos.map((p, i) => (
            <button
              key={p.src}
              className={`slider-thumb ${i === index ? 'is-current' : ''}`}
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1} of ${count}`}
              aria-current={i === index ? 'true' : undefined}
            >
              <Photo src={p.src} alt="" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
