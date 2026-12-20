import React, { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, Select, monthName, notifyError } from "../../components/hrms";
import { aiApi } from "../../services/hrmsApi";

/** Kept for this sign-in, so opening the dashboard again doesn't use the AI again. */
const kept = { who: null, byMonth: {} };
const saved = () => {
  const who = localStorage.getItem("token");
  if (kept.who !== who) { kept.who = who; kept.byMonth = {}; }
  return kept.byMonth;
};

const lastMonths = () => {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return { value: `${d.getFullYear()}-${d.getMonth() + 1}`, label: `${monthName(d.getMonth() + 1)} ${d.getFullYear()}` };
  });
};

export default function MonthlySummary() {
  const months = useMemo(lastMonths, []);
  // In the first days of a month there is little to say about it yet.
  const [month, setMonth] = useState(months[new Date().getDate() <= 5 ? 1 : 0].value);
  const [, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const data = saved()[month];

  const write = async () => {
    setBusy(true);
    const [y, m] = month.split("-");
    try {
      const result = await aiApi.summary(y, m);
      saved()[month] = result;
      refresh((n) => n + 1);
    } catch (err) { notifyError(err, "Couldn't make the summary."); } finally { setBusy(false); }
  };

  return (
    <div className="ai-stack">
      <div className="hx-row ai-sum-bar">
        <Select aria-label="Month" value={month} disabled={busy} onChange={(e) => setMonth(e.target.value)} options={months} />
        <Button variant={data ? "ghost" : "primary"} icon={Sparkles} loading={busy} onClick={write}>{data ? "Make again" : "Make summary"}</Button>
      </div>
      {data ? (
        <>
          {data.headline && <p className="ai-headline">{data.headline}</p>}
          <dl className="ai-figures">
            {data.figures.map((f) => (
              <div key={f.label}><dt>{f.label}</dt><dd>{f.value}{f.before != null && <span>{f.before} before</span>}</dd></div>
            ))}
          </dl>
          {data.points.length > 0 && <ul className="ai-points">{data.points.map((p) => <li key={p}>{p}</li>)}</ul>}
          <p className="cs-hint">{data.period}, compared with {data.comparedWith}. The figures come from your HR data. The sentences are written by AI.</p>
        </>
      ) : <p className="cs-lead">Attendance, leave, joiners and payroll for the month, compared with the month before.</p>}
    </div>
  );
}
