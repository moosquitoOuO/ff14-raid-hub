import { useEffect, useState } from "react";

export type LightboxImage = {
  src: string;
  alt: string;
};

type LightboxProps = {
  image: LightboxImage | null;
  onClose: () => void;
};

export function Lightbox({ image, onClose }: LightboxProps) {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
  }, [image]);

  useEffect(() => {
    if (!image) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "+" || event.key === "=") setZoom((value) => Math.min(3, value + 0.25));
      if (event.key === "-" || event.key === "_") setZoom((value) => Math.max(1, value - 0.25));
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="放大檢視"
      onClick={onClose}
    >
      <div className="lightbox-caption">放大檢視</div>
      <div className="lightbox-toolbar" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="ghost-btn" onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>
          縮小
        </button>
        <button type="button" className="ghost-btn" onClick={() => setZoom(1)}>
          原始大小
        </button>
        <button type="button" className="ghost-btn" onClick={() => setZoom((value) => Math.min(3, value + 0.25))}>
          放大
        </button>
        <button type="button" className="solid-btn" onClick={onClose}>
          關閉
        </button>
      </div>
      <img
        src={image.src}
        alt={image.alt}
        style={{ transform: `scale(${zoom})`, cursor: zoom > 1 ? "zoom-out" : "zoom-in" }}
        onClick={(event) => {
          event.stopPropagation();
          setZoom((value) => (value > 1 ? 1 : 1.75));
        }}
      />
      <div className="lightbox-caption">{image.alt || "站位圖"}</div>
    </div>
  );
}
