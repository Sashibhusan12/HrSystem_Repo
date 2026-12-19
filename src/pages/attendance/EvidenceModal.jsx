import React from "react";
import { Modal, Spinner, Badge, useApi, formatTime } from "../../components/hrms";
import { formatDistance, mapsLink } from "../../components/hrms/face/geo";
import { attendanceApi } from "../../services/hrmsApi";
import "../../components/hrms/face/face.css";

const Photo = ({ src, caption }) => (
  <figure>
    {src ? <img src={src} alt={caption} style={{ transform: "scaleX(-1)" }} /> : <div className="hx-evidence-empty">No photo</div>}
    <figcaption>{caption}</figcaption>
  </figure>
);

const Punch = ({ label, time, lat, lng, accuracy, distance, face, threshold }) => {
  if (!time) return null;
  const matched = face !== null && face !== undefined && face <= threshold;
  return (
    <dl className="hx-kv">
      <dt>{label}</dt>
      <dd><b>{formatTime(time)}</b></dd>
      <dt>Location</dt>
      <dd>
        {lat ? (
          <>
            <a href={mapsLink(lat, lng)} target="_blank" rel="noreferrer" style={{ color: "var(--gold-primary)" }}>
              {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)} ↗
            </a>
            <span className="hx-sub">
              {distance !== null && distance !== undefined ? `${formatDistance(distance)} from office` : "No office location set"}
              {accuracy ? ` · GPS accuracy ±${accuracy} m` : ""}
            </span>
          </>
        ) : "—"}
      </dd>
      <dt>Face match</dt>
      <dd>
        {face !== null && face !== undefined ? (
          <>
            <Badge color={matched ? "green" : "red"}>{matched ? "Matched" : "Not matched"}</Badge>
            <span className="hx-sub">Difference {Number(face).toFixed(3)} (limit {threshold}; lower is closer)</span>
          </>
        ) : "—"}
      </dd>
    </dl>
  );
};

/** Selfies, enrolled photo, coordinates and face scores for one attendance record. */
export default function EvidenceModal({ row, onClose }) {
  const { data: ev, loading } = useApi(() => attendanceApi.evidence(row.attendanceId), [row.attendanceId]);
  return (
    <Modal open size="lg" title={`Check-in evidence — ${row.fullName}`} onClose={onClose}>
      {loading || !ev ? (
        <Spinner />
      ) : (
        <>
          <div className="hx-evidence-grid">
            <Photo src={ev.enrolledPhoto} caption="Enrolled face (reference)" />
            <Photo src={ev.checkInPhoto} caption={`Check-in selfie · ${formatTime(ev.checkIn)}`} />
            <Photo src={ev.checkOutPhoto} caption={ev.checkOut ? `Check-out selfie · ${formatTime(ev.checkOut)}` : "Not checked out"} />
          </div>
          <Punch label="Check-in" time={ev.checkIn} lat={ev.checkInLatitude} lng={ev.checkInLongitude} accuracy={ev.checkInAccuracy}
                 distance={ev.checkInDistanceMeters} face={ev.checkInFaceDistance} threshold={ev.faceThreshold} />
          <Punch label="Check-out" time={ev.checkOut} lat={ev.checkOutLatitude} lng={ev.checkOutLongitude} accuracy={ev.checkOutAccuracy}
                 distance={ev.checkOutDistanceMeters} face={ev.checkOutFaceDistance} threshold={ev.faceThreshold} />
        </>
      )}
    </Modal>
  );
}
