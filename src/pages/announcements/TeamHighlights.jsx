import React from "react";
import { Link } from "react-router-dom";
import { Megaphone } from "lucide-react";
import { announcementsApi } from "../../services/hrmsApi";
import { Card, Spinner, useApi } from "../../components/hrms";
import { CardLink } from "../ess/essShared";
import "./announcements.css";

const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";

const whenLabel = (days) => (days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`);

const whatLabel = (c) =>
  c.kind === "birthday" ? "Birthday" : `${c.years} year${c.years === 1 ? "" : "s"} with us`;

/** Dashboard card: celebrations in the next 7 days plus the latest announcements. */
export default function TeamHighlights() {
  const { data, loading } = useApi(() => announcementsApi.highlights(), [], { silent: true });
  const celebrations = data?.celebrations || [];
  const news = data?.announcements || [];

  return (
    <Card
      title="Team highlights"
      actions={<CardLink to="/app/announcements">All announcements</CardLink>}
    >
      {loading && !data ? (
        <Spinner />
      ) : (
        <>
          <section className="th-section">
            <div className="th-label">Celebrations this week</div>
            {celebrations.length === 0 ? (
              <div className="hx-muted" style={{ fontSize: ".85rem" }}>No birthdays or work anniversaries in the next 7 days.</div>
            ) : (
              <ul className="th-people">
                {celebrations.map((c) => (
                  <li key={`${c.kind}-${c.employeeId}`} className="th-person">
                    <span className={`th-avatar ${c.kind}`}>
                      {c.photoPath && /^(data:|https?:|\/)/i.test(c.photoPath) ? <img src={c.photoPath} alt="" /> : initials(c.name)}
                    </span>
                    <span className="th-who">
                      <span className="th-name">{c.name}</span>
                      <span className="th-what">{whatLabel(c)}{c.departmentName ? `, ${c.departmentName}` : ""}</span>
                    </span>
                    <span className={`th-when ${c.daysAway === 0 ? "today" : ""}`}>{whenLabel(c.daysAway)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="th-section">
            <div className="th-label">Latest announcements</div>
            {news.length === 0 ? (
              <div className="hx-muted" style={{ fontSize: ".85rem" }}>Nothing new from the company.</div>
            ) : (
              <ul className="th-news">
                {news.map((a) => (
                  <li key={a.announcementId}>
                    <Link to="/app/announcements">
                      <div className="th-news-title"><Megaphone size={14} /> {a.title}</div>
                      <div className="th-news-body">{a.body}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Card>
  );
}
