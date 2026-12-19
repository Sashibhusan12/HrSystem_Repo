import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Modal, Button } from "../index";
import { loadFaceApi, detectFace, snapshot, cameraErrorMessage } from "./faceEngine";
import "./face.css";

/**
 * Camera dialog that finds exactly one face and hands back
 * { descriptor: number[128], photo: dataURL } to onCapture.
 * onCapture may return a promise; if it throws, the error is shown and the
 * user can try again without closing the dialog.
 */
export default function CameraCapture({ open, title, hint, confirmLabel = "Capture", onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const apiRef = useRef(null);
  const loopRef = useRef(null);
  const [phase, setPhase] = useState("starting"); // starting | ready | busy | error
  const [faceOk, setFaceOk] = useState(false);
  const [message, setMessage] = useState("Starting camera…");
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    clearTimeout(loopRef.current);
    loopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Live "is there one face?" hint while the dialog is open.
  const watch = useCallback(() => {
    const tick = async () => {
      if (!apiRef.current || !videoRef.current || !streamRef.current) return;
      try {
        const r = await detectFace(apiRef.current, videoRef.current);
        setFaceOk(!r.error);
        setMessage(r.error || "Face found — hold still and press the button.");
      } catch {
        /* transient frame errors are fine */
      }
      if (streamRef.current) loopRef.current = setTimeout(tick, 500);
    };
    tick();
  }, []);

  const start = useCallback(async () => {
    setPhase("starting");
    setError("");
    setFaceOk(false);
    setMessage("Starting camera…");
    try {
      const [stream, api] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }),
        loadFaceApi().catch((e) => {
          throw new Error("Face recognition could not load: " + (e?.message || e));
        }),
      ]);
      streamRef.current = stream;
      apiRef.current = api;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      setPhase("ready");
      setMessage("Look straight at the camera.");
      watch();
    } catch (err) {
      stop();
      setPhase("error");
      setError(err?.name ? cameraErrorMessage(err) : err?.message || String(err));
    }
  }, [stop, watch]);

  useEffect(() => {
    if (open) start();
    return stop;
  }, [open, start, stop]);

  const capture = async () => {
    setPhase("busy");
    setError("");
    try {
      const r = await detectFace(apiRef.current, videoRef.current);
      if (r.error) {
        setError(r.error);
        setPhase("ready");
        return;
      }
      const photo = snapshot(videoRef.current);
      await onCapture({ descriptor: r.descriptor, photo });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Something went wrong.");
      setPhase("ready");
    }
  };

  const close = () => {
    stop();
    onClose?.();
  };

  return (
    <Modal
      open={open}
      title={title}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          {phase === "error" ? (
            <Button icon={RefreshCw} onClick={start}>Try again</Button>
          ) : (
            <Button icon={Camera} onClick={capture} loading={phase === "busy"} disabled={phase !== "ready" || !faceOk}>
              {confirmLabel}
            </Button>
          )}
        </>
      }
    >
      {hint && <div className="hx-face-hint">{hint}</div>}
      <div className={`hx-face-frame ${faceOk ? "ok" : ""}`}>
        <video ref={videoRef} playsInline muted className="hx-face-video" />
        {phase === "starting" && (
          <div className="hx-face-overlay"><Loader2 size={22} className="hx-spin" /> Starting camera and face model…</div>
        )}
        {phase === "error" && (
          <div className="hx-face-overlay error"><AlertTriangle size={22} /> {error}</div>
        )}
        <div className="hx-face-guide" />
      </div>
      {phase !== "error" && (
        <div className={`hx-face-status ${faceOk ? "ok" : ""}`}>
          {faceOk ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />} {message}
        </div>
      )}
      {phase !== "error" && error && <div className="hx-error" style={{ fontSize: ".85rem" }}>{error}</div>}
    </Modal>
  );
}
