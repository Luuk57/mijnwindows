/**
 * Google Sheets + Apps Script brug (vervanger voor Firebase WinBus)
 * Houdt exact dezelfde exports aan zodat alle bestaande modules blijven werken.
 */

export const GAS_URL = "https://script.google.com/macros/s/AKfycbwPgIJW0CdKfSwktf4BkABJZ4JF2Xgnr93dQGkZGRxO1SDPKerTXG93Cevc2-Mb7UqnAw/exec";
const POLL_MS = 3500; // Elke 3,5 seconde syncen (snel, maar vriendelijk voor limieten)

export const PATHS = {
  config: "config",
  kladblok: "kladblok",
  vocht: "vocht",
  dialyse: "dialyse",
  gewicht: "gewicht",
  vervoer: "vervoer",
  waardering: "waardering",
  archief: "archief",
  locaterDevices: "locater/devices"
};

export const DEFAULT_CONFIG = {
  limitDay: 1000,
  limit48: 2000,
  dryWeight: 109
};

const listeners = new Map(); // path -> Set<callback>
const timers = new Map();    // path -> intervalId
const cache = new Map();     // path -> laatste waarde

async function fetchPath(path) {
  const url = `${GAS_URL}?path=${encodeURIComponent(path)}&_t=${Date.now()}`;
  const res = await fetch(url, { method: "GET", redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

export function subscribe(path, onValue, onError) {
  if (!listeners.has(path)) listeners.set(path, new Set());
  listeners.get(path).add(onValue);

  if (cache.has(path)) {
    try { onValue(cache.get(path)); } catch {}
  }

  const tick = async () => {
    try {
      const val = await fetchPath(path);
      const prevStr = JSON.stringify(cache.get(path));
      const nextStr = JSON.stringify(val);
      cache.set(path, val);
      if (prevStr !== nextStr) {
        listeners.get(path)?.forEach(cb => cb(val));
      }
    } catch (err) {
      if (onError) onError(err);
    }
  };

  tick();

  if (!timers.has(path)) {
    timers.set(path, setInterval(() => {
      if (document.visibilityState === "visible") tick();
    }, POLL_MS));
  }

  return () => {
    const set = listeners.get(path);
    if (!set) return;
    set.delete(onValue);
    if (set.size === 0 && timers.has(path)) {
      clearInterval(timers.get(path));
      timers.delete(path);
      listeners.delete(path);
    }
  };
}

export async function setData(path, data) {
  cache.set(path, data);
  listeners.get(path)?.forEach(cb => cb(data));

  const res = await fetch(GAS_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "set", path, data })
  });
  return await res.json();
}

export async function pushData(path, data) {
  const res = await fetch(GAS_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "push", path, data })
  });
  const json = await res.json();
  try {
    const fresh = await fetchPath(path);
    cache.set(path, fresh);
    listeners.get(path)?.forEach(cb => cb(fresh));
  } catch {}
  return json;
}

export async function removeData(path) {
  const res = await fetch(GAS_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "delete", path })
  });
  return await res.json();
}
