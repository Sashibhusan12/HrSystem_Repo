import React, { useMemo, useState } from "react";
import { PartyPopper } from "lucide-react";
import { Card, Spinner, Empty, useApi, parseDate, currentYear, MONTHS } from "../../../components/hrms";
import { errorMessage } from "../../../services/http";
import { holidayApi } from "../../../services/leaveHolidayApi";
import { HeroHeader, Segmented, Note } from "../leave/leaveShared";
import { HolidayTypeChip, knownHolidayType } from "./holidayShared";
import "./holidays.css";

const FILTERS = [
  { value: "", label: "All" },
  { value: "National", label: "National" },
  { value: "Festival", label: "Festival" },
  { value: "Optional", label: "Optional" },
];

const typeOf = (h) => knownHolidayType(h.holidayType) || (h.isOptional ? "Optional" : null);

const awayText = (n) => {
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return `In ${n} days`;
};

const DateTile = ({ date }) => {
  const d = parseDate(date);
  return (
    <div className="hol-tile" aria-hidden="true">
      <span className="hol-tile-m">{d ? MONTHS[d.getMonth()].slice(0, 3) : ""}</span>
      <span className="hol-tile-d">{d ? d.getDate() : "—"}</span>
    </div>
  );
};

const longDate = (v) => {
  const d = parseDate(v);
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
};

const NextHoliday = ({ next }) => (
  <section className="hol-next" aria-label="Next holiday">
    <DateTile date={next.holidayDate} />
    <div className="hol-next-text">
      <div className="hol-next-eyebrow">Next holiday</div>
      <div className="hol-next-name">{next.holidayName}</div>
      <div className="hol-next-meta">
        {next.weekday}, {longDate(next.holidayDate)} · <HolidayTypeChip type={typeOf(next) || next.holidayType} />
      </div>
    </div>
    <div className="hol-next-away">
      {next.daysAway > 1 ? (
        <><b>{next.daysAway}</b><span>days away</span></>
      ) : (
        <b style={{ fontSize: "1.3rem" }}>{awayText(next.daysAway)}</b>
      )}
    </div>
  </section>
);

export default function MyHolidays() {
  const thisYear = currentYear();
  const [year, setYear] = useState(thisYear);
  const [filter, setFilter] = useState("");
  const { data, loading, error } = useApi(() => holidayApi.my(year), [year], { silent: true });

  const items = useMemo(() => {
    const list = data?.items || [];
    return filter ? list.filter((h) => typeOf(h) === filter) : list;
  }, [data, filter]);

  const groups = useMemo(() => {
    const map = new Map();
    items.forEach((h) => {
      const d = parseDate(h.holidayDate);
      const m = d ? d.getMonth() : -1;
      if (!map.has(m)) map.set(m, []);
      map.get(m).push(h);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [items]);

  const years = [thisYear - 1, thisYear, thisYear + 1];
  const total = data?.items?.length || 0;

  return (
    <div className="hx-page">
      <HeroHeader
        eyebrow="My Workspace"
        title="Holidays"
        subtitle={`Holidays for your branch in ${year}.`}
        actions={
          <div className="hol-years" role="group" aria-label="Year">
            {years.map((y) => (
              <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>
            ))}
          </div>
        }
      />

      {data?.next && <NextHoliday next={data.next} />}

      <Card
        title={`${year} · ${total} holiday${total === 1 ? "" : "s"}`}
        actions={<Segmented label="Holiday type" options={FILTERS} value={filter} onChange={setFilter} />}
      >
        {loading && !data ? (
          <Spinner />
        ) : error ? (
          <Note tone="error">{errorMessage(error, "Could not load holidays.")}</Note>
        ) : groups.length === 0 ? (
          <Empty>{filter ? `No ${filter.toLowerCase()} holidays in ${year}.` : `No holidays in ${year} yet.`}</Empty>
        ) : (
          <div className="hol-months">
            {groups.map(([m, list]) => (
              <section key={m} aria-label={MONTHS[m] || "Other"}>
                <h3 className="hol-month-title">
                  {MONTHS[m] || "Other"} <span>{list.length} holiday{list.length === 1 ? "" : "s"}</span>
                </h3>
                <div className="hol-grid">
                  {list.map((h) => (
                    <div key={h.holidayId} className={`hol-card ${h.isPast ? "past" : ""} ${h.daysAway === 0 ? "today" : ""}`}>
                      <DateTile date={h.holidayDate} />
                      <div className="hol-card-body">
                        <div className="hol-card-name" title={h.holidayName}>{h.holidayName}</div>
                        <div className="hol-card-meta">
                          {h.weekday}
                          {h.daysAway === 0 ? " · Today" : !h.isPast && h.daysAway > 0 ? ` · ${awayText(h.daysAway).toLowerCase()}` : ""}
                        </div>
                      </div>
                      <HolidayTypeChip type={typeOf(h) || h.holidayType} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
        <p className="hol-foot" style={{ margin: "1rem 0 0" }}>
          <PartyPopper size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          Past holidays are faded. Optional holidays are not counted as days off.
        </p>
      </Card>
    </div>
  );
}
