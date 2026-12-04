"use client";
import { useEffect, useRef } from "react";

export function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (src && !d.open) d.showModal();
    if (!src && d.open) d.close();
  }, [src]);
  return (
    <dialog ref={ref} className="lb" aria-label="Enlarged figure" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="lb-wrap">
        <button type="button" className="lb-close" aria-label="Close image" onClick={onClose}>✕</button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="Enlarged question figure" onClick={onClose} />}
      </div>
    </dialog>
  );
}
