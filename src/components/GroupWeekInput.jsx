import { useRef, useState } from "react";
import { C } from "../lib/theme.js";
import { Btn, Card } from "./Atoms.jsx";
import { fileToResizedBase64 } from "../lib/claudeApi.js";

// קלט לוח האימונים הקבוצתיים של החדר לשבוע הקרוב — תמונות (לוח/אפליקציית
// החדר) ו/או טקסט מודבק. זה מה שמאפשר למאמן להמליץ אילו קבוצות ללכת אליהן.
export function GroupWeekInput({ value, onChange }) {
  const [images, setImages] = useState(value.images || []);
  const [text, setText] = useState(value.text || "");
  const fileRef = useRef(null);

  const update = (nextImages, nextText) => {
    setImages(nextImages);
    setText(nextText);
    onChange({ images: nextImages, text: nextText });
  };

  const addFiles = async (files) => {
    const arr = [];
    for (const f of files) {
      try {
        const base64 = await fileToResizedBase64(f);
        arr.push({ id: Math.random().toString(36).slice(2), base64 });
      } catch { /* ignore */ }
    }
    update([...images, ...arr], text);
  };

  const removeImg = (id) => update(images.filter((i) => i.id !== id), text);

  return (
    <Card accent={C.amber}>
      <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 6 }}>אימוני הקבוצה של השבוע הבא (אופציונלי)</div>
      <div style={{ fontSize: 12, color: C.sub, marginBottom: 10 }}>
        תמונות של לוח האימונים / אפליקציית החדר, או הדבקת הטקסט — כדי שהמאמן ימליץ לאילו קבוצות ללכת ואילו לדלג
      </div>
      <textarea
        value={text}
        onChange={(e) => update(images, e.target.value)}
        placeholder="לדוגמה: ראשון - Fran, שני - Back Squat 5x5 + מטקון, שלישי - מנוחה..."
        rows={3}
        style={{
          width: "100%", fontFamily: "inherit", fontSize: 14, padding: "9px 11px",
          borderRadius: 8, border: `1.5px solid ${C.line}`, background: C.bg, color: C.ink,
          resize: "vertical", boxSizing: "border-box", marginBottom: 10,
        }}
      />
      {images.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          {images.map((img) => (
            <div key={img.id} style={{ position: "relative" }}>
              <img src={`data:image/jpeg;base64,${img.base64}`} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: `1.5px solid ${C.line}` }} />
              <button onClick={() => removeImg(img.id)} style={{
                position: "absolute", top: -6, insetInlineEnd: -6, width: 18, height: 18, borderRadius: "50%",
                border: `1.5px solid ${C.ink}`, background: C.card, color: C.ink, fontSize: 11, lineHeight: 1,
                cursor: "pointer", fontFamily: "inherit",
              }}>×</button>
            </div>
          ))}
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={(e) => { addFiles([...e.target.files]); e.target.value = ""; }} />
      <Btn small onClick={() => fileRef.current?.click()}>🖼️ הוסף תמונות לוח</Btn>
    </Card>
  );
}
