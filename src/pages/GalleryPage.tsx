import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { galleryPhotos, galleryAsset } from "../data/gallery";
import { assetUrl } from "../lib/assetUrl";

function GalleryDialog({ index, onChange, onClose }: { index: number; onChange: (index: number) => void; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const photo = galleryPhotos[index];
  const count = galleryPhotos.length;
  const advance = (direction: number) => onChange((index + count + direction) % count);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  function handleKey(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      advance(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  return (
    <dialog className="gallery-dialog" ref={dialogRef} aria-label="固定團照片檢視" onKeyDown={handleKey}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div className="gallery-dialog-toolbar">
        <button type="button" className="ghost-btn" onClick={() => advance(-1)} disabled={count <= 1} aria-label="上一張照片">‹ 上一張</button>
        <output aria-live="polite" aria-atomic="true">照片 {index + 1} / {count}</output>
        <button type="button" className="ghost-btn" onClick={() => advance(1)} disabled={count <= 1} aria-label="下一張照片">下一張 ›</button>
        <button ref={closeRef} type="button" className="solid-btn gallery-dialog-close" onClick={onClose}>關閉</button>
      </div>
      <div className="gallery-dialog-image">
        <img key={photo.id} src={assetUrl(galleryAsset(photo, "full"))}
          width={photo.width} height={photo.height} alt={`固定團留影 ${index + 1}`} decoding="async" />
      </div>
      <div className="gallery-dialog-caption"><span>固定團留影</span><a className="ghost-btn" href={assetUrl(galleryAsset(photo, "full"))} target="_blank" rel="noopener noreferrer">開啟原尺寸圖片 ↗</a></div>
    </dialog>
  );
}

export function GalleryPage() {
  const [selected, setSelected] = useState<number | null>(null);
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "auto" }); }, []);

  return <main className="page gallery-page">
    <Link className="back-link" to="/">返回副本總覽</Link>
    <header className="gallery-heading">
      <div>
        <h1>固定團留影</h1>
        <p className="lede">除了攻略與練習，也留下每一次並肩作戰的瞬間。</p>
      </div>
      <p className="gallery-total">共 {galleryPhotos.length} 張照片</p>
    </header>
    <div className="gallery-grid">
      {galleryPhotos.reduce<Array<Array<{ photo: typeof galleryPhotos[number]; index: number }>>>((rows, photo, index) => {
        const row = rows.at(-1);
        if (!row || row.length >= (rows.length % 2 === 1 ? 2 : 3)) rows.push([]);
        rows.at(-1)!.push({ photo, index });
        return rows;
      }, []).map(row => <div className="gallery-spread" key={row[0].photo.id}>
        {row.map(({ photo, index: i }) => <button className="gallery-item" type="button" key={photo.id}
          style={{ "--gallery-ratio": photo.width / photo.height, "--gallery-tint": photo.color.join(",") } as CSSProperties}
          onClick={() => setSelected(i)} aria-label={`放大檢視固定團留影 ${i + 1}`}>
          <img src={assetUrl(galleryAsset(photo, "thumb"))}
            srcSet={`${assetUrl(galleryAsset(photo, "thumb"))} 480w, ${assetUrl(galleryAsset(photo, "display"))} 1120w`}
            sizes={row.length === 2 ? "(max-width: 620px) 95vw, 46vw" : "(max-width: 620px) 95vw, 30vw"}
            width={photo.width} height={photo.height} alt={`固定團留影 ${i + 1}`} loading="lazy" decoding="async" />
          <span className="gallery-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        </button>)}
      </div>)}
    </div>
    {selected !== null && <GalleryDialog index={selected} onChange={setSelected} onClose={() => setSelected(null)} />}
  </main>;
}
