import React, { useEffect, useMemo, useState } from "react";
import { Search, X, UserMinus, UserPlus, LogOut, Loader2 } from "lucide-react";
import { chatApi } from "../../services/hrmsApi";
import { useRealtime } from "../../context/RealtimeContext";
import { Modal, Button, IconButton, Field, Input, Checkbox, Badge, notifySuccess, notifyError } from "../../components/hrms";
import PersonAvatar from "../../components/hrms/PersonAvatar";
import { useDirectory } from "./ConversationList";
import { sameId } from "./chatUtils";

const idKey = (v) => String(v || "").toLowerCase();

/** Search the directory and tick people. selected: person[]; exclude: userId[] already in the group. */
function PeoplePicker({ selected, onChange, exclude = [] }) {
  const { isOnline } = useRealtime();
  const [query, setQuery] = useState("");
  const { people, searching } = useDirectory(query, { allowEmpty: true });
  const excluded = useMemo(() => new Set(exclude.map(idKey)), [exclude]);
  const chosen = useMemo(() => new Set(selected.map((p) => idKey(p.userId))), [selected]);
  const results = people.filter((p) => !excluded.has(idKey(p.userId)));

  const toggle = (p) =>
    onChange(chosen.has(idKey(p.userId)) ? selected.filter((x) => !sameId(x.userId, p.userId)) : [...selected, p]);

  return (
    <div className="ch-picker">
      {selected.length > 0 && (
        <ul className="ch-chips" aria-label="Selected people">
          {selected.map((p) => (
            <li key={p.userId} className="ch-chip">
              <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={22} />
              <span>{p.name}</span>
              <button type="button" onClick={() => toggle(p)} aria-label={`Remove ${p.name}`}><X size={13} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="ch-search ch-search-boxed">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, code or department"
          aria-label="Search colleagues"
        />
        {searching && <Loader2 size={14} className="hx-spin" aria-label="Searching" />}
      </div>
      <ul className="ch-pick-list">
        {results.map((p) => (
          <li key={p.userId}>
            <Checkbox
              checked={chosen.has(idKey(p.userId))}
              onChange={() => toggle(p)}
              label={
                <span className="ch-pick-person">
                  <PersonAvatar userId={p.userId} name={p.name} hasPhoto={p.hasPhoto} size={30} online={isOnline(p.userId)} />
                  <span className="ch-pick-text">
                    <span className="ch-pick-name">{p.name}</span>
                    <span className="ch-pick-sub">{[p.designationName, p.departmentName].filter(Boolean).join(" · ") || p.employeeCode || ""}</span>
                  </span>
                </span>
              }
            />
          </li>
        ))}
        {!searching && results.length === 0 && (
          <li className="ch-muted-line">{query.trim() ? `No colleagues match “${query.trim()}”.` : "No colleagues to add."}</li>
        )}
      </ul>
    </div>
  );
}

/* ── New group ────────────────────────────────────────────────────────── */

export function NewGroupModal({ open, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [people, setPeople] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setName(""); setPeople([]); setErrors({}); }
  }, [open]);

  const create = async () => {
    const errs = {};
    if (!name.trim()) errs.name = "Give the group a name.";
    if (!people.length) errs.people = "Pick at least one person.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const c = await chatApi.createGroup({ name: name.trim(), memberUserIds: people.map((p) => p.userId) });
      notifySuccess(`Group “${name.trim()}” created.`);
      onCreated(c);
    } catch (err) {
      notifyError(err, "Couldn't create the group.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="New group"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={create} loading={saving}>Create group</Button>
        </>
      }
    >
      <Field label="Group name" required error={errors.name}>
        <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="For example, Payroll team" autoFocus />
      </Field>
      <div className="hx-field">
        <span className="hx-label">People<span className="hx-req">*</span></span>
        <PeoplePicker selected={people} onChange={setPeople} />
        {errors.people && <span className="hx-error">{errors.people}</span>}
      </div>
    </Modal>
  );
}

/* ── Conversation / group info ────────────────────────────────────────── */

export function ConversationInfoModal({ open, me, conv, onClose, onChanged, onLeft }) {
  const { isOnline } = useRealtime();
  const [name, setName] = useState(conv.title);
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const [toAdd, setToAdd] = useState([]);
  const [addBusy, setAddBusy] = useState(false);
  const [removeId, setRemoveId] = useState(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaveBusy, setLeaveBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(conv.title); setAdding(false); setToAdd([]); setRemoveId(null); setConfirmLeave(false);
  }, [open, conv.conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  const members = conv.members || [];
  const amAdmin = !!conv.amAdmin;
  const other = conv.isGroup ? null : members.find((m) => !sameId(m.userId, me));

  const rename = async () => {
    const n = name.trim();
    if (!n || n === conv.title) return;
    setRenaming(true);
    try {
      onChanged(await chatApi.renameGroup(conv.conversationId, n));
      notifySuccess("Group renamed.");
    } catch (err) {
      notifyError(err, "Couldn't rename the group.");
    } finally {
      setRenaming(false);
    }
  };

  const add = async () => {
    if (!toAdd.length) return;
    setAddBusy(true);
    try {
      onChanged(await chatApi.addMembers(conv.conversationId, toAdd.map((p) => p.userId)));
      notifySuccess(toAdd.length === 1 ? `${toAdd[0].name} added.` : `${toAdd.length} people added.`);
      setAdding(false);
      setToAdd([]);
    } catch (err) {
      notifyError(err, "Couldn't add people to the group.");
    } finally {
      setAddBusy(false);
    }
  };

  const remove = async (m) => {
    setRemoveBusy(true);
    try {
      await chatApi.removeMember(conv.conversationId, m.userId);
      notifySuccess(`${m.name} removed from the group.`);
      setRemoveId(null);
      onChanged(null);
    } catch (err) {
      notifyError(err, `Couldn't remove ${m.name}.`);
    } finally {
      setRemoveBusy(false);
    }
  };

  const leave = async () => {
    setLeaveBusy(true);
    try {
      await chatApi.removeMember(conv.conversationId, me);
      notifySuccess(`You left “${conv.title}”.`);
      onLeft();
    } catch (err) {
      notifyError(err, "Couldn't leave the group.");
      setLeaveBusy(false);
    }
  };

  if (!conv.isGroup) {
    const online = isOnline(conv.otherUserId);
    return (
      <Modal open={open} title="Contact info" onClose={onClose}>
        <div className="ch-info-hero">
          <PersonAvatar userId={conv.otherUserId} name={conv.title} hasPhoto={conv.hasPhoto} size={72} online={online} />
          <div className="ch-info-name">{conv.title}</div>
          {(other?.designationName || conv.subtitle) && <div className="ch-info-sub">{other?.designationName || conv.subtitle}</div>}
          <div className={`ch-info-status ${online ? "online" : ""}`}>{online ? "Online now" : "Offline"}</div>
        </div>
      </Modal>
    );
  }

  const footer = confirmLeave ? (
    <>
      <span className="ch-foot-note">Leave this group? You won't get its messages any more.</span>
      <Button variant="ghost" onClick={() => setConfirmLeave(false)}>Cancel</Button>
      <Button variant="danger" icon={LogOut} loading={leaveBusy} onClick={leave}>Leave group</Button>
    </>
  ) : (
    <>
      <Button variant="ghost" icon={LogOut} onClick={() => setConfirmLeave(true)}>Leave group</Button>
      <Button onClick={onClose}>Done</Button>
    </>
  );

  return (
    <Modal open={open} title="Group info" onClose={onClose} footer={footer}>
      <div className="ch-info-hero">
        <PersonAvatar name={conv.title} group size={64} />
        {amAdmin ? (
          <div className="ch-rename">
            <Field label="Group name">
              <Input
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && rename()}
              />
            </Field>
            <Button
              variant="ghost"
              loading={renaming}
              disabled={!name.trim() || name.trim() === conv.title}
              onClick={rename}
            >
              Rename group
            </Button>
          </div>
        ) : (
          <div className="ch-info-name">{conv.title}</div>
        )}
      </div>

      <div className="ch-members-head">
        <span>{members.length} members</span>
        {amAdmin && !adding && <Button size="sm" variant="ghost" icon={UserPlus} onClick={() => setAdding(true)}>Add people</Button>}
      </div>

      {adding && (
        <div className="ch-add-box">
          <PeoplePicker selected={toAdd} onChange={setToAdd} exclude={members.map((m) => m.userId)} />
          <div className="ch-add-actions">
            <Button variant="ghost" size="sm" onClick={() => { setAdding(false); setToAdd([]); }}>Cancel</Button>
            <Button size="sm" icon={UserPlus} loading={addBusy} disabled={!toAdd.length} onClick={add}>
              {toAdd.length > 1 ? `Add ${toAdd.length} people` : "Add people"}
            </Button>
          </div>
        </div>
      )}

      <ul className="ch-members">
        {members.map((m) => {
          const isMe = sameId(m.userId, me);
          const confirming = sameId(removeId, m.userId);
          return (
            <li key={m.userId} className="ch-member">
              <PersonAvatar userId={m.userId} name={m.name} hasPhoto={m.hasPhoto} size={36} online={isOnline(m.userId)} />
              <span className="ch-member-text">
                <span className="ch-member-name">{m.name}{isMe ? " (you)" : ""}</span>
                {m.designationName && <span className="ch-member-sub">{m.designationName}</span>}
              </span>
              {m.isAdmin && <Badge color="green">Admin</Badge>}
              {amAdmin && !isMe && (confirming ? (
                <span className="ch-member-confirm">
                  <Button size="sm" variant="danger" loading={removeBusy} onClick={() => remove(m)}>Remove</Button>
                  <Button size="sm" variant="ghost" onClick={() => setRemoveId(null)}>Cancel</Button>
                </span>
              ) : (
                <IconButton icon={UserMinus} title={`Remove ${m.name}`} onClick={() => setRemoveId(m.userId)} />
              ))}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
