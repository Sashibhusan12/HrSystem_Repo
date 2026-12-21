import React, { useEffect, useReducer, useRef, useState } from "react";
import { CalendarCheck, RotateCcw, SendHorizontal } from "lucide-react";
import { Button, Page, Spinner, formatDate, notifyError, useApi } from "../../components/hrms";
import { aiApi, essApi, lookupsApi } from "../../services/hrmsApi";
import { errorMessage } from "../../services/http";
import { LoadError } from "../settings/communication/shared";
import { ApplyLeaveModal, typesForGender } from "../ess/LeaveModals";
import { NotReady } from "./shared";

const IDEAS = ["How many leaves do I have left?", "Why did my salary change last month?", "I need leave next Monday", "When is the next holiday?"];

/**
 * Kept only in this browser tab, so going to another page and back doesn't lose the chat or an answer still on its way.
 * Reloading clears it. A chat belongs to the sign-in that started it: a late answer never reaches the next person.
 */
let chat = { who: null, messages: [], busy: false, failed: "" };
let redraw = null;
const currentChat = () => {
  const who = localStorage.getItem("token");
  if (chat.who !== who) chat = { who, messages: [], busy: false, failed: "" };
  return chat;
};
const update = (c, change) => { Object.assign(c, change); if (c === chat) redraw?.(); };

const bold = (line) => line.split(/(\*\*[^*]+\*\*)/).map((p, i) => (/^\*\*[^*]+\*\*$/.test(p) ? <strong key={i}>{p.slice(2, -2)}</strong> : p));

/** Plain text with bold and simple lists. Links and images are never made from the AI's text. */
function Answer({ text }) {
  const blocks = [];
  text.split("\n").forEach((raw) => {
    const line = raw.trim();
    if (!line) return;
    const item = line.match(/^[-•*]\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (item && last?.list) last.list.push(item[1]);
    else if (item) blocks.push({ list: [item[1]] });
    else blocks.push({ line });
  });
  return blocks.map((b, i) => (b.list ? <ul key={i}>{b.list.map((x, n) => <li key={n}>{bold(x)}</li>)}</ul> : <p key={i}>{bold(b.line)}</p>));
}

function LeaveCard({ draft, sent, onOpen }) {
  const dates = draft.fromDate === draft.toDate ? formatDate(draft.fromDate) : `${formatDate(draft.fromDate)} to ${formatDate(draft.toDate)}`;
  return (
    <div className="ai-leave">
      <CalendarCheck size={20} aria-hidden="true" />
      <div>
        <strong>{draft.leaveTypeName}</strong>
        <span>{dates}{draft.isHalfDay ? ", half day" : ""} ({draft.days} {Number(draft.days) === 1 ? "day" : "days"})</span>
        {draft.reason && <span>Reason: {draft.reason}</span>}
      </div>
      {sent ? <span className="ai-leave-sent">Request sent</span> : <Button size="sm" onClick={onOpen}>Check and submit</Button>}
    </div>
  );
}

export default function Assistant() {
  const { data: status, loading, error, reload } = useApi(() => aiApi.status(), [], { silent: true });
  const [, draw] = useReducer((n) => n + 1, 0);
  const { messages, busy, failed } = currentChat();
  const [text, setText] = useState("");
  const [form, setForm] = useState(null); // { index, draft, leaveTypes }
  const end = useRef(null);
  const box = useRef(null);

  useEffect(() => { redraw = draw; return () => { if (redraw === draw) redraw = null; }; }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages, busy, failed]);

  const ask = async (list) => {
    const c = currentChat();
    update(c, { messages: list, busy: true, failed: "" });
    try {
      const r = await aiApi.chat(list.slice(-20).map((m) => ({ role: m.role, text: m.text })));
      update(c, { messages: [...list, { role: "assistant", text: r.text, leaveDraft: r.leaveDraft }], busy: false });
    } catch (err) {
      update(c, { busy: false, failed: errorMessage(err, "The assistant couldn't answer. Please try again.") });
    }
    box.current?.focus();
  };
  const send = (q = text) => {
    if (!q.trim() || busy) return;
    setText("");
    ask([...messages, { role: "user", text: q.trim() }]);
  };
  const clear = () => { update(currentChat(), { messages: [], failed: "" }); box.current?.focus(); };

  const openForm = async (index, draft) => {
    try {
      const [masters, me] = await Promise.all([lookupsApi.masters(), essApi.me()]);
      setForm({
        index, leaveTypes: typesForGender(masters.leaveTypes || [], me?.gender),
        initial: { leaveTypeId: draft.leaveTypeId, fromDate: draft.fromDate, toDate: draft.toDate, isHalfDay: draft.isHalfDay, reason: draft.reason || "" },
      });
    } catch (err) { notifyError(err, "Couldn't open the leave form."); }
  };
  const submitted = () => update(currentChat(), { messages: [
    ...messages.map((m, i) => (i === form.index ? { ...m, sent: true } : m)),
    { role: "assistant", text: "Your leave request is sent. You can follow it under My Leave." },
  ] });

  const head = { eyebrow: "Workspace", title: "HR Assistant", subtitle: "Ask about your own leave, attendance, pay, holidays and company policies." };
  if (loading && !status) return <Page {...head}><Spinner /></Page>;
  if (error && !status) return <Page {...head}><LoadError error={error} onRetry={reload} /></Page>;
  if (!status.assistant) return <Page {...head}><NotReady status={status} onChange={reload} /></Page>;

  return (
    <div className="ai-chat">
      <header className="ai-chat-head">
        <div><h1>{head.title}</h1><p>{head.subtitle}</p></div>
        {messages.length > 0 && <Button variant="ghost" size="sm" icon={RotateCcw} disabled={busy} onClick={clear}>New chat</Button>}
      </header>

      <div className="ai-log" role="log" aria-live="polite" aria-label="Chat with the HR Assistant" tabIndex={0}>
        {messages.length === 0 && (
          <div className="ai-start">
            <h2>What do you want to know?</h2>
            <div className="ai-ideas">{IDEAS.map((q) => <button type="button" key={q} onClick={() => send(q)}>{q}</button>)}</div>
            <p>You can write in English, Hindi or Odia. This chat isn't saved, and it is cleared when you reload the page.</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`ai-msg ${m.role === "user" ? "mine" : ""}`}>
            <span className="ai-sr">{m.role === "user" ? "You:" : "Assistant:"}</span>
            {m.role === "user" ? <p>{m.text}</p> : <Answer text={m.text} />}
            {m.leaveDraft && <LeaveCard draft={m.leaveDraft} sent={m.sent} onOpen={() => openForm(i, m.leaveDraft)} />}
          </div>
        ))}
        {busy && <div className="ai-msg ai-wait"><Spinner label="Looking it up…" /></div>}
        {failed && !busy && (
          <div className="ai-fail" role="alert"><span>{failed}</span><Button size="sm" variant="ghost" onClick={() => ask(messages)}>Try again</Button></div>
        )}
        <div ref={end} />
      </div>

      <form className="ai-ask" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea
          ref={box} rows={1} value={text} maxLength={2000} aria-label="Your question" placeholder="Ask a question"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
        />
        <Button type="submit" icon={SendHorizontal} disabled={busy || !text.trim()}>Ask</Button>
      </form>
      <p className="ai-note">{status.demo ? "Demo mode: answers come from simple rules in the HRMS, not from AI. English only." : "AI can make mistakes. Check important answers with HR."}</p>

      <ApplyLeaveModal open={!!form} initial={form?.initial} leaveTypes={form?.leaveTypes || []} onClose={() => setForm(null)} onSaved={submitted} />
    </div>
  );
}
