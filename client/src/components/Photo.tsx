import { useEffect, useState } from "react";

interface Props {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  draggable?: boolean;
}

// If a photo was saved with another extension (.jpeg, .png, .webp), try those too.
function candidates(src: string): string[] {
  if (!src) return [];
  const m = src.match(/^(.*)\.(jpg|jpeg|png|webp|jfif)$/i);
  if (!m) return [src];
  const base = m[1];
  return [
    src,
    ...["jpg", "jpeg", "png", "webp", "jfif"]
      .map((e) => `${base}.${e}`)
      .filter((s) => s !== src),
  ];
}

// Shows the real photo. If no file loads, shows a clearly labeled
// illustrative placeholder so it cannot be mistaken for a project photo.
export default function Photo({
  src,
  alt,
  className,
  loading = "lazy",
  draggable,
}: Props) {
  const list = candidates(src);
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [src]);
  if (i >= list.length) {
    return (
      <div
        className={`photo-missing ${className ?? ""}`}
        role="img"
        aria-label={`Illustrative image, not an actual project photo. ${alt}`}
      >
        <span className="photo-missing-tag">Illustrative image</span>
        <span className="photo-missing-note">Not an actual project photo</span>
      </div>
    );
  }
  return (
    <img
      src={list[i]}
      alt={alt}
      className={className}
      loading={loading}
      draggable={draggable}
      onError={() => setI((n) => n + 1)}
    />
  );
}
