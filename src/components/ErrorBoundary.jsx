import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" style={{ fontFamily: "'Heebo','Segoe UI',system-ui,sans-serif", minHeight: "100vh", background: "#F2F0EB", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ textAlign: "center", maxWidth: 400 }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ fontWeight: 900, marginBottom: 8, fontSize: 22 }}>משהו השתבש</h2>
            <p style={{ color: "#6B675E", marginBottom: 24, lineHeight: 1.7 }}>אירעה שגיאה בלתי צפויה באפליקציה. ניתן לנסות לטעון מחדש את הדף — הנתונים שמורים ב-localStorage ולא יאבדו.</p>
            <button onClick={() => window.location.reload()} style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 15, padding: "11px 26px", borderRadius: 8, border: "2px solid #1C1B18", background: "#1C1B18", color: "#F2F0EB", cursor: "pointer", boxShadow: "3px 3px 0 #B93227" }}>
              טעינה מחדש
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
