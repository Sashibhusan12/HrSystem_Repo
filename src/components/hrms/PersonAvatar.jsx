import React, { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { chatApi } from "../../services/hrmsApi";
import "./personAvatar.css";

// userId → Promise<objectURL | null>. Photos are fetched once per session (they need the auth header).
const cache = new Map();

const loadPhoto = (userId) => {
  if (!cache.has(userId)) {
    cache.set(userId, chatApi.photoBlob(userId).then((blob) => URL.createObjectURL(blob)).catch(() => null));
  }
  return cache.get(userId);
};

export const initialsOf = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";

/** Stable tint per person so the same colleague always gets the same colour. */
const TONES = ["jade", "sky", "plum", "saffron", "rose", "orange"];
const toneOf = (key = "") => TONES[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];

/**
 * Round avatar: photo when the person has one, else initials. Optional green online dot.
 * Groups: pass group to show a group icon.
 */
export default function PersonAvatar({ userId, name, hasPhoto, size = 36, online, group = false, className = "" }) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let alive = true;
    setSrc(null);
    if (userId && hasPhoto && !group) loadPhoto(userId).then((url) => alive && setSrc(url));
    return () => { alive = false; };
  }, [userId, hasPhoto, group]);

  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };
  return (
    <span className={`pa ${className}`} style={{ width: size, height: size }}>
      <span className={`pa-face pa-${group ? "group" : toneOf(userId || name)}`} style={style} aria-hidden="true">
        {group ? <Users size={Math.round(size * 0.46)} /> : src ? <img src={src} alt="" /> : initialsOf(name)}
      </span>
      {online !== undefined && !group && (
        <span className={`pa-dot ${online ? "on" : ""}`} title={online ? "Online" : "Offline"} />
      )}
    </span>
  );
}
