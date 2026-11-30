import { useEffect } from "react";

export function Lightbox({ src, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "rgba(0,0,0,0.88)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 20,
    }}>
      <button onClick={onClose} style={{
        position: "absolute", top: 14, insetInlineEnd: 18,
        background: "none", border: "none", color: "#fff",
        fontSize: 34, cursor: "pointer", lineHeight: 1, opacity: 0.8,
      }}>✕</button>
      <img
        src={src} alt=""
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "100%", maxHeight: "90vh", objectFit: "contain", borderRadius: 8, boxShadow: "0 8px 48px rgba(0,0,0,0.6)" }}
      />
    </div>
  );
}
