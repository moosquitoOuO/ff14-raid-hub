import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export type LightboxImage = {
  src: string;
  alt: string;
};

type LightboxProps = {
  image: LightboxImage | null;
  onClose: () => void;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

export function Lightbox({ image, onClose }: LightboxProps) {
  return image ? <ImageDialog key={image.src} image={image} onClose={onClose} /> : null;
}

function ImageDialog({ image, onClose }: { image: LightboxImage; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [base, setBase] = useState<{ width: number; height: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const anchor = useRef<{ x: number; y: number } | null>(null);

  function fit() {
    const viewport = viewportRef.current;
    const img = imageRef.current;
    if (!viewport || !img?.naturalWidth || !viewport.clientHeight) return;
    const fitRatio = Math.min(1, viewport.clientWidth / img.naturalWidth, viewport.clientHeight / img.naturalHeight);
    const width = Math.floor(img.naturalWidth * fitRatio);
    const height = Math.floor(img.naturalHeight * fitRatio);
    setBase((current) => current?.width === width && current.height === height ? current : { width, height });
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const viewport = viewportRef.current;
    if (!dialog || !viewport) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previous = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    return () => {
      observer.disconnect();
      dialog.close();
      document.body.style.overflow = previous;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !anchor.current) return;
    const { x, y } = anchor.current;
    viewport.scrollLeft = x * viewport.scrollWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * viewport.scrollHeight - viewport.clientHeight / 2;
    anchor.current = null;
  }, [zoom]);

  function changeZoom(value: number) {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    const viewport = viewportRef.current;
    if (next === zoom || !viewport || !base) return;
    anchor.current = {
      x: (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth,
      y: (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight,
    };
    setZoom(next);
  }

  function handleKey(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || !["+", "=", "-", "_", "0"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "0") changeZoom(MIN_ZOOM);
    else changeZoom(zoom + (event.key === "+" || event.key === "=" ? .25 : -.25));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    const viewport = event.currentTarget;
    // Touch users use the platform's native two-axis scrolling.
    if (event.pointerType !== "mouse" || event.button !== 0 ||
      (viewport.scrollWidth <= viewport.clientWidth && viewport.scrollHeight <= viewport.clientHeight)) return;
    const rect = viewport.getBoundingClientRect();
    if (event.clientX >= rect.left + viewport.clientWidth || event.clientY >= rect.top + viewport.clientHeight) return;
    viewport.focus({ preventScroll: true });
    viewport.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
    setDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    event.currentTarget.scrollLeft = start.left + start.x - event.clientX;
    event.currentTarget.scrollTop = start.top + start.y - event.clientY;
  }

  function stopDrag() {
    drag.current = null;
    setDragging(false);
  }

  return (
    <dialog ref={dialogRef} className="lightbox" aria-label="放大檢視站位圖"
      onKeyDown={handleKey} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div className="lightbox-toolbar">
        <button type="button" className="ghost-btn" onClick={() => changeZoom(zoom - .25)} disabled={!base || zoom <= MIN_ZOOM}>縮小</button>
        <button type="button" className="ghost-btn" onClick={() => changeZoom(MIN_ZOOM)} disabled={!base || zoom === MIN_ZOOM}>適合視窗</button>
        <button type="button" className="ghost-btn" onClick={() => changeZoom(zoom + .25)} disabled={!base || zoom >= MAX_ZOOM}>放大</button>
        <output className="lightbox-zoom" aria-label="放大倍率">{Math.round(zoom * 100)}%</output>
        <button ref={closeRef} type="button" className="solid-btn lightbox-close" onClick={onClose}>關閉</button>
      </div>
      <div className="lightbox-viewport" ref={viewportRef} role="region"
        aria-label="站位圖檢視區，可用方向鍵或拖曳捲動" tabIndex={0}
        data-pannable={zoom > MIN_ZOOM} data-dragging={dragging}
        onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag}
        onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
        <div className="lightbox-stage">
          <img ref={imageRef} src={image.src} alt={image.alt} onLoad={fit} draggable={false}
            style={base ? { width: Math.round(base.width * zoom), height: Math.round(base.height * zoom) } : { visibility: "hidden" }} />
        </div>
      </div>
      <p className="lightbox-caption">{image.alt}</p>
    </dialog>
  );
}
