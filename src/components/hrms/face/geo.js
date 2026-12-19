/** Browser geolocation helpers for geo-fenced check-in. */

export function getLocation({ timeout = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) {
      reject(new Error("Location only works over HTTPS (or on localhost)."));
      return;
    }
    if (!navigator.geolocation) {
      reject(new Error("This browser cannot share its location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      (err) => {
        const messages = {
          1: "Location permission was denied. Allow location access for this site in your browser settings and try again.",
          2: "Your location could not be found. Turn on location / GPS and try again.",
          3: "Getting your location took too long. Try again, ideally near a window or outdoors.",
        };
        reject(new Error(messages[err.code] || err.message));
      },
      { enableHighAccuracy: true, timeout, maximumAge: 0 }
    );
  });
}

/** Great-circle distance in metres (same formula as the server). */
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export const formatDistance = (m) =>
  m === null || m === undefined ? "—" : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;

export const mapsLink = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;
