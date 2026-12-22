import { useEffect, useState } from "react";
import { profileApi } from "../../../services/profileApi";

/**
 * The employee's photo as something an <img> can show.
 * - photoFromApi: fetched with the token as a blob → object URL (revoked when it changes).
 * - an old photoPath that is already a data: or http(s) URL is used as it is.
 * - anything else → null (show initials).
 */
export default function usePhoto(photoUrl, photoFromApi) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let alive = true;
    let objectUrl = null;
    setSrc(null);
    if (photoUrl && photoFromApi) {
      profileApi.photoBlob(photoUrl)
        .then((blob) => {
          if (!alive || !blob || !blob.size) return;
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
        })
        .catch(() => { /* no photo: initials are shown */ });
    } else if (photoUrl && /^(data:image\/|https?:)/i.test(photoUrl)) {
      setSrc(photoUrl);
    }
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoUrl, photoFromApi]);

  return src;
}

export const initialsOf = (name = "") =>
  String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";
