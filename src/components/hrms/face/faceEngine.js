/**
 * Face detection + 128-number face signature in the browser (face-api / TensorFlow.js).
 * The library and its models (public/models/face, ~7 MB) load lazily the first
 * time a camera dialog opens, so they never slow down other pages.
 * Matching happens on the server — the browser only measures.
 */
let loading = null;

export function loadFaceApi() {
  if (!loading) {
    loading = (async () => {
      const faceapi = await import("@vladmandic/face-api");
      try {
        await faceapi.tf.setBackend("webgl");
      } catch {
        /* fall back to the default backend */
      }
      await faceapi.tf.ready();
      const url = `${process.env.PUBLIC_URL || ""}/models/face`;
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(url),
        faceapi.nets.faceLandmark68Net.loadFromUri(url),
        faceapi.nets.faceRecognitionNet.loadFromUri(url),
      ]);
      return faceapi;
    })().catch((err) => {
      loading = null; // allow a retry
      throw err;
    });
  }
  return loading;
}

/**
 * Detect exactly one face in the video frame.
 * Returns { descriptor: number[128], score, box } or { error: string }.
 */
export async function detectFace(faceapi, video) {
  if (!video || video.readyState < 2) return { error: "Camera is starting…" };
  const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
  const faces = await faceapi.detectAllFaces(video, options).withFaceLandmarks().withFaceDescriptors();

  if (faces.length === 0) return { error: "No face found. Look straight at the camera in good light." };
  if (faces.length > 1) return { error: "More than one face in view. Only you should be in the frame." };

  const face = faces[0];
  const box = face.detection.box;
  if (box.width < video.videoWidth * 0.18) return { error: "Move closer to the camera." };

  return { descriptor: Array.from(face.descriptor), score: face.detection.score, box };
}

/** JPEG snapshot of the current video frame, scaled to at most maxWidth px. */
export function snapshot(video, maxWidth = 480, quality = 0.8) {
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

/** Friendly message for getUserMedia failures. */
export function cameraErrorMessage(err) {
  if (!window.isSecureContext) return "The camera only works over HTTPS (or on localhost).";
  switch (err?.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera permission was denied. Allow camera access for this site in your browser settings and try again.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found on this device.";
    case "NotReadableError":
      return "The camera is being used by another app. Close it and try again.";
    default:
      return err?.message || "Could not start the camera.";
  }
}
