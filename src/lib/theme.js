export const C = {
  bg: "#F2F0EB",
  card: "#FBFAF7",
  ink: "#1C1B18",
  sub: "#6B675E",
  red: "#B93227",
  redSoft: "#F6E3E1",
  blue: "#3E5C76",
  blueSoft: "#E4EAF0",
  line: "#D8D4CB",
  green: "#3E6B4F",
  greenSoft: "#E7EFE9",
  amber: "#C0622A",
  amberSoft: "#FDF0E8",
};

/* ---------- day type style ---------- */
export function dayTypeStyle(type) {
  if (type === "עצמאי") return { border: `1.5px solid ${C.red}`, bg: C.redSoft, textColor: C.red, bold: true };
  if (type === "מנוחה") return { border: `1.5px dashed ${C.line}`, bg: "transparent", textColor: C.sub, bold: false };
  return { border: `1.5px solid ${C.line}`, bg: C.card, textColor: C.sub, bold: false };
}
