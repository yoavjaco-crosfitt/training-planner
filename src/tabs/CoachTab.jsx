import { CoachChat } from "../components/CoachChat.jsx";

export function CoachTab({ messages, onSend, busy }) {
  return <CoachChat messages={messages} onSend={onSend} busy={busy} />;
}
