'use client';

export default function PocModal({ url, onClose }: { url: string | null; onClose: () => void }) {
  if (!url) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="btn btn-outline" onClick={onClose}>Kapat ✕</button>
        <img src={url} alt="PoC Kanıt Görseli" />
      </div>
    </div>
  );
}
