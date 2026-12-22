import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { Modal, Button } from "../../../components/hrms";

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const VIEW = 280;        // crop window in CSS px
const OUT_MAX = 800;     // largest side of the uploaded square
const OUT_MIN = 256;
const ZOOM_MAX = 4;

/** Quick checks before the crop step. Returns an error text, or null when the file is fine. */
export const checkPhotoFile = (file) => {
  if (!file) return "Choose a photo.";
  if (!/^image\/(jpeg|png)$/i.test(file.type) && !/\.(jpe?g|png)$/i.test(file.name || "")) return "Only JPG or PNG photos are allowed.";
  if (file.size > PHOTO_MAX_BYTES) return "The photo can be up to 2 MB.";
  return null;
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Square crop in the browser: drag to move, slider / mouse wheel / + − keys to zoom,
 * arrow keys to move. onDone(blob) gets a square JPEG; it may return a promise.
 */
export default function PhotoCropper({ file, open, onClose, onDone }) {
  const [img, setImg] = useState(null);        // HTMLImageElement
  const [url, setUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // image top-left inside the window
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const drag = useRef(null);

  // Load the picked file.
  useEffect(() => {
    if (!open || !file) return undefined;
    setError("");
    setImg(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      setZoom(1);
      const s = VIEW / Math.min(el.naturalWidth, el.naturalHeight);
      setPos({ x: (VIEW - el.naturalWidth * s) / 2, y: (VIEW - el.naturalHeight * s) / 2 });
    };
    el.onerror = () => setError("This file could not be opened as a photo. Choose a JPG or PNG photo.");
    el.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file, open]);

  const baseScale = img ? VIEW / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const scale = baseScale * zoom;
  const w = img ? img.naturalWidth * scale : VIEW;
  const h = img ? img.naturalHeight * scale : VIEW;

  const fit = useCallback((p, s) => {
    if (!img) return p;
    const iw = img.naturalWidth * s;
    const ih = img.naturalHeight * s;
    return { x: clamp(p.x, VIEW - iw, 0), y: clamp(p.y, VIEW - ih, 0) };
  }, [img]);

  /** Zoom around the centre of the window. */
  const zoomTo = (z) => {
    if (!img) return;
    const nz = clamp(z, 1, ZOOM_MAX);
    const ns = baseScale * nz;
    const cx = (VIEW / 2 - pos.x) / scale;
    const cy = (VIEW / 2 - pos.y) / scale;
    setZoom(nz);
    setPos(fit({ x: VIEW / 2 - cx * ns, y: VIEW / 2 - cy * ns }, ns));
  };

  const onPointerDown = (e) => {
    if (!img) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, x: pos.x, y: pos.y };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const d = drag.current;
    setPos(fit({ x: d.x + e.clientX - d.sx, y: d.y + e.clientY - d.sy }, scale));
  };
  const onPointerUp = () => { drag.current = null; };

  const onWheel = (e) => {
    if (!img) return;
    zoomTo(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
  };

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 20 : 6;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      setPos(fit({ x: pos.x + moves[e.key][0], y: pos.y + moves[e.key][1] }, scale));
    } else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomTo(zoom + 0.2); }
    else if (e.key === "-") { e.preventDefault(); zoomTo(zoom - 0.2); }
  };

  const reset = () => {
    if (!img) return;
    setZoom(1);
    setPos({ x: (VIEW - img.naturalWidth * baseScale) / 2, y: (VIEW - img.naturalHeight * baseScale) / 2 });
  };

  /** Draw the visible square to a canvas and hand back a JPEG blob. */
  const save = async () => {
    if (!img) return;
    setError("");
    const srcSize = VIEW / scale;
    const sx = clamp(-pos.x / scale, 0, img.naturalWidth - srcSize);
    const sy = clamp(-pos.y / scale, 0, img.naturalHeight - srcSize);
    const out = Math.round(clamp(srcSize, OUT_MIN, OUT_MAX));
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; // PNG transparency becomes white in the JPEG
    ctx.fillRect(0, 0, out, out);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, out, out);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) { setError("Could not prepare the photo. Try another photo."); return; }
    if (blob.size > PHOTO_MAX_BYTES) { setError("The cropped photo is bigger than 2 MB. Try another photo."); return; }
    setBusy(true);
    try {
      await onDone(blob);
    } catch {
      /* the caller shows the error */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Crop your photo"
      onClose={busy ? undefined : onClose}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button icon={ImagePlus} loading={busy} disabled={!img || busy} onClick={save}>Save photo</Button>
        </>
      )}
    >
      <div className="pf-crop">
        <p className="pf-crop-hint">Drag the photo to place your face in the circle. Use the slider to zoom.</p>
        <div
          className="pf-crop-window"
          style={{ width: VIEW, height: VIEW }}
          role="application"
          aria-label="Photo crop area. Use arrow keys to move and plus or minus to zoom."
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
        >
          {img && url && (
            <img
              src={url}
              alt=""
              draggable={false}
              style={{ width: w, height: h, transform: `translate(${pos.x}px, ${pos.y}px)` }}
            />
          )}
          <span className="pf-crop-ring" aria-hidden="true" />
        </div>
        <div className="pf-crop-zoom">
          <button type="button" className="pf-icon-btn" onClick={() => zoomTo(zoom - 0.25)} aria-label="Zoom out" disabled={!img}><ZoomOut size={16} /></button>
          <input
            type="range" min="1" max={ZOOM_MAX} step="0.01" value={zoom}
            onChange={(e) => zoomTo(Number(e.target.value))}
            aria-label="Zoom" disabled={!img}
          />
          <button type="button" className="pf-icon-btn" onClick={() => zoomTo(zoom + 0.25)} aria-label="Zoom in" disabled={!img}><ZoomIn size={16} /></button>
          <button type="button" className="pf-icon-btn" onClick={reset} aria-label="Reset" title="Reset" disabled={!img}><RotateCcw size={15} /></button>
        </div>
        {error && <div className="pf-errors" role="alert">{error}</div>}
      </div>
    </Modal>
  );
}
