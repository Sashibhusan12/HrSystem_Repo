import React from "react";
import "../leave/leave.css";

/** Standard holiday types. Older free-text types are still shown as they are. */
export const HOLIDAY_TYPES = ["National", "Festival", "Optional"];

/** The standard type name for a value ("national" → "National"), or null for old free text. */
export const knownHolidayType = (type) =>
  HOLIDAY_TYPES.find((x) => x.toLowerCase() === String(type || "").trim().toLowerCase()) || null;

/** Chip with the holiday type colour (National blue, Festival amber, Optional purple, other grey). */
export const HolidayTypeChip = ({ type }) => {
  const t = String(type || "").trim();
  const known = knownHolidayType(t);
  return <span className={`hol-type ${known ? known.toLowerCase() : ""}`}>{t || "Holiday"}</span>;
};
