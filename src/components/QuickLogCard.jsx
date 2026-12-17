import { useRef, useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card, Spinner } from "./Atoms.jsx";
import { fileToResizedBase64 } from "../lib/claudeApi.js";

// כרטיס הלוגינג המהיר — תמונה ו/או מלל חופשי, בלי שדות ריקים להקליד ידנית.
// ה-AI עושה את כל העבודה; המתאמן רק מצלם/כותב ומאשר.
export function QuickLogCard({ onParse, busy }) {
  const [images, setImages] = useState([]);
  const [text, setText] = useState("");
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);

  const addFiles = async (files) => {
    const arr = [];
    for (const f of files) {
      try {
        const base64 = await fileToResizedBase64(f);
        arr.push({ id: Math.random().toString(36).slice(2), base64 });
      } catch { /* ignore single-file failure */ }
    }
    setImages((prev) => [...prev, ...arr]);
  };

  const removeImg = (id) => setImages((prev) => prev.filter((i) => i.id !== id));

  const disabled = busy || (images.length === 0 && !text.trim());

  const submit = () => {
    if (disabled) return;
    onParse({ images, textInput: text });
  };

  return (
    <Card accent={C.red}>
      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>מה אימנת היום?</div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='אפשר לכתוב חופשי, למשל: "21-15-9 Thrusters 40kg + Pull-ups, גמרתי 8:42, הרגשתי חזק"'
        rows={3}
        style={{
          width: "100%", fontFamily: "inherit", fontSize: 15, padding: "10px 12px",
          borderRadius: 8, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink,
          resize: "vertical", boxSizing: "border-box", marginBottom: 10,
        }}
      />

      {images.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {images.map((img) => (
            <div key={img.id} style={{ position: "relative" }}>
              <img src={`data:image/jpeg;base64,${img.base64}`} alt="" style={{ width: 70, height: 70, objectFit: "cover", borderRadius: 8, border: `1.5px solid ${C.line}` }} />
              <button onClick={() => removeImg(img.id)} style={{
                position: "absolute", top: -6, insetInlineEnd: -6, width: 20, height: 20, borderRadius: "50%",
                border: `1.5px solid ${C.ink}`, background: C.card, color: C.ink, fontSize: 12, lineHeight: 1,
                cursor: "pointer", fontFamily: "inherit",
              }}>×</button>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden
          onChange={(e) => { addFiles([...e.target.files]); e.target.value = ""; }} />
        <input ref={galleryRef} type="file" accept="image/*" multiple hidden
          onChange={(e) => { addFiles([...e.target.files]); e.target.value = ""; }} />
        <Btn onClick={() => cameraRef.current?.click()} disabled={busy}>📷 צלם</Btn>
        <Btn onClick={() => galleryRef.current?.click()} disabled={busy}>🖼️ העלה תמונות</Btn>
        <Btn primary onClick={submit} disabled={disabled}>
          {busy ? <Spinner label="מנתח…" /> : "נתח ושמור"}
        </Btn>
      </div>
    </Card>
  );
}
