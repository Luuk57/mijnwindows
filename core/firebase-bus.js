// Gedeelde Google Sheets-kern (WinBus) voor tablet en telefoon (vervangt Firebase).
const GOOGLE_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbwfGFO9ddv8VQSD5DB1EmX3ScrjSzPXB_yKpnCPoBxgxfV1Th7DXSKV7_B1gCt473DQ/exec";
const POLL_MS = 4000;

export const db = { provider: "google-sheets", url: GOOGLE_WEBAPP_URL };

export const PATHS = {
  ritten: "proggies/vervoer/ritten",
  planning: "proggies/planning/afspraken",
  lijsten: "proggies/vervoer/lijsten",
  config: "proggies/instellingen/config",
  vocht: "proggies/vocht/logs",
  kladblok: "proggies/kladblok/tekst"
};

export const DEFAULT_LISTS = {
  adressen: ["Stadskanaal", "Emmen"],
  chauffeurs: ["Luuk", "Jenny"],
  bedrijven: ["Prive", "Comtax", "Bluecab"]
};

export const DEFAULT_CONFIG = {
  limitDay: 1000,
  limit48: 2000,
  dryWeight: 109
};

function normPath(path) {
  return String(path || "").replace(/^\/+|\/+$/g, "");
}

async function postGas(payload) {
  const res = await fetch(GOOGLE_WEBAPP_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

export function subscribe(path, onData, onError) {
  const p = normPath(path);
  let active = true;
  let lastJson = "";

  async function poll() {
    if (!active) return;
    try {
      const res = await fetch(`${GOOGLE_WEBAPP_URL}?path=${encodeURIComponent(p)}&_=${Date.now()}`);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const val = await res.json();
      const serialized = JSON.stringify(val);
      if (active && serialized !== lastJson) {
        lastJson = serialized;
        onData(val, { val: () => val });
      }
    } catch (err) {
      if (active && onError) onError(err);
    }
  }

  poll();
  const timer = setInterval(poll, POLL_MS);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function setData(path, value) {
  await postGas({ action: "set", path: normPath(path), value });
}

export async function updateData(path, value) {
  await postGas({ action: "update", path: normPath(path), value });
}

export async function pushData(path, value) {
  const res = await postGas({ action: "push", path: normPath(path), value });
  return res.key;
}

export async function removeData(path) {
  await postGas({ action: "remove", path: normPath(path) });
}

export async function saveTrip(tripId, payload, source = "telefoon") {
  const clean = { ...payload, source, ts: Date.now() };
  if (tripId) { await updateData(`${PATHS.ritten}/${tripId}`, clean); return tripId; }
  return await pushData(PATHS.ritten, clean);
}

export async function finishTrip(tripId, stopIso, extra = {}, source = "telefoon") {
  const clean = { ...extra, stop: stopIso, source, ts: Date.now() };
  if (tripId) { await updateData(`${PATHS.ritten}/${tripId}`, clean); return tripId; }
  return await pushData(PATHS.ritten, clean);
}

export const WinBus = {
  db, PATHS, DEFAULT_LISTS, DEFAULT_CONFIG,
  subscribe, setData, updateData, pushData, removeData,
  saveTrip, finishTrip
};
if (typeof window !== "undefined") window.WinBus = WinBus;
