import React, { useEffect, useId, useRef, useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { chatApi } from "../../services/hrmsApi";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import { useRealtime } from "../../context/RealtimeContext";

/**
 * Searchable colleague picker backed by chatApi.directory (which already leaves out "me").
 * value: [{ userId, name, designationName, hasPhoto }]; onChange(nextArray).
 */
export default function PeoplePicker({ value, onChange, invalid, labelId, describedBy }) {
  const { isOnline } = useRealtime();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const seq = useRef(0);

  const chosen = new Set(value.map((p) => String(p.userId).toLowerCase()));
  const options = results.filter((p) => !chosen.has(String(p.userId).toLowerCase()));

  // Debounced search while the list is open.
  useEffect(() => {
    if (!open) return undefined;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await chatApi.directory(query.trim() || undefined);
        if (id === seq.current) setResults(Array.isArray(res) ? res : res?.items || []);
      } catch {
        if (id === seq.current) setResults([]);
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [query, open]);

  useEffect(() => { setActive(0); }, [query, results.length]);

  // Close when focus or clicks leave the picker.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const add = (p) => {
    onChange([...value, { userId: p.userId, name: p.name, designationName: p.designationName, hasPhoto: p.hasPhoto }]);
    setQuery("");
    inputRef.current?.focus();
  };
  const remove = (userId) => {
    onChange(value.filter((p) => p.userId !== userId));
    inputRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(options.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && options[active]) { e.preventDefault(); add(options[active]); }
    } else if (e.key === "Escape") {
      if (open) { e.stopPropagation(); e.nativeEvent?.stopImmediatePropagation?.(); setOpen(false); }
    } else if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const activeId = open && options[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="mt-picker" ref={wrapRef}>
      <div className={`mt-picker-box ${invalid ? "invalid" : ""}`} onClick={() => inputRef.current?.focus()}>
        <Search size={15} className="mt-picker-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          className="mt-picker-input"
          value={query}
          placeholder={value.length ? "Add more people" : "Search colleagues by name or email"}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          autoComplete="off"
        />
        {loading && open && <Loader2 size={15} className="hx-spin mt-picker-icon" aria-hidden="true" />}
      </div>

      {open && (
        <ul className="mt-picker-list" id={listId} role="listbox" aria-label="Colleagues">
          {options.length === 0 ? (
            <li className="mt-picker-none" role="presentation">
              {loading ? "Searching…" : query.trim() ? "No one matches that search." : "Everyone available is already invited."}
            </li>
          ) : (
            options.slice(0, 30).map((p, i) => (
              <li
                key={p.userId}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`mt-picker-option ${i === active ? "active" : ""}`}
                onMouseDown={(e) => { e.preventDefault(); add(p); }}
                onMouseEnter={() => setActive(i)}
              >
                <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={30} online={isOnline(p.userId) || !!p.isOnline} />
                <span className="mt-picker-who">
                  <span className="mt-picker-name">{p.name}</span>
                  <span className="mt-picker-sub">
                    {[p.designationName, p.departmentName].filter(Boolean).join(" · ") || p.email}
                  </span>
                </span>
              </li>
            ))
          )}
        </ul>
      )}

      {value.length > 0 && (
        <ul className="mt-chips" aria-label="Invited people">
          {value.map((p) => (
            <li key={p.userId} className="mt-chip">
              <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={22} />
              <span className="mt-chip-name">{p.name}</span>
              <button type="button" className="mt-chip-remove" onClick={() => remove(p.userId)} aria-label={`Remove ${p.name}`}>
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
