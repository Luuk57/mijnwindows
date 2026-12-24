// Gedeelde Google Sheets-kern (WinBus) voor tablet en telefoon.
// Drop-in vervanger voor Firebase Realtime Database.

const SHEET_API_URL = "https://script.google.com/macros/s/AKfycbyn00NlZ7PD6d0rMQRSj3IV4XJ-k0ddeT9DhHU8rCqqrolLb1JGZbUpEpt7zAoqILI/exec";
const POLL_MS = 2000; // Elke 4 seconden verversen (pas aan naar wens)

export const db = { type: "google-sheets", url: SHEET_API_URL };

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

function normalizePath(p) {
  return String(p || "").trim().replace(/^\/+|\/+$/g, "").replace(/\/+/g, "/");
}

function getByPath(root, path) {
  const norm = normalizePath(path);
  if (!norm) return root;
  const parts = norm.split("/").filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    if (cur === null || cur === undefined || typeof cur !== "object") return null;
    if (!(parts[i] in cur)) return null;
    cur = cur[parts[i]];
  }
  return cur;
}

// Gedeelde cache zodat alle subscribe()-luisteraars maar 1 request per cycle doen
let cacheTree = null;
let lastSignatures = new Map();
const listeners = new Set();
let pollTimer = null;
let isFetching = false;

async function fetchTree() {
  if (isFetching) return;
  if (!SHEET_API_URL || SHEET_API_URL.includes("PLAK_HIER")) {
    const err = new Error("Vul eerst SHEET_API_URL in core/firebase-bus.js in.");
    listeners.forEach(l => l.onError && l.onError(err));
    return;
  }
  isFetching = true;
  try {
    const res = await fetch(`${SHEET_API_URL}?action=all&_t=${Date.now()}`, {
      method: "GET",
      cache: "no-store"
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Fout bij lezen uit Google Sheet");
    cacheTree = json.data || {};
    notifyListeners();
  } catch (err) {
    listeners.forEach(l => l.onError && l.onError(err));
  } finally {
    isFetching = false;
  }
}

function notifyListeners() {
  if (cacheTree === null) return;
  listeners.forEach((l) => {
    const val = getByPath(cacheTree, l.path);
    const sig = JSON.stringify(val);
    if (lastSignatures.get(l) !== sig) {
      lastSignatures.set(l, sig);
      const snap = { val: () => val };
      l.onData(val, snap);
    }
  });
}

function ensurePolling() {
  if (pollTimer !== null) return;
  fetchTree();
  pollTimer = setInterval(fetchTree, POLL_MS);
}

async function sendMutation(payload) {
  if (!SHEET_API_URL || SHEET_API_URL.includes("PLAK_HIER")) {
    throw new Error("Vul eerst SHEET_API_URL in core/firebase-bus.js in.");
  }
  // Content-Type text/plain voorkomt CORS preflight bij Google Apps Script
  const res = await fetch(SHEET_API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || "Fout bij schrijven naar Google Sheet");
  await fetchTree();
  return json;
}

export function subscribe(path, onData, onError) {
  const entry = { path: normalizePath(path), onData, onError };
  listeners.add(entry);
  ensurePolling();
  if (cacheTree !== null) {
    const val = getByPath(cacheTree, entry.path);
    lastSignatures.set(entry, JSON.stringify(val));
    onData(val, { val: () => val });
  }
  return () => {
    listeners.delete(entry);
    lastSignatures.delete(entry);
    if (listeners.size === 0 && pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
}

export function setData(path, value) {
  return sendMutation({ action: "set", path, value });
}

export function updateData(path, value) {
  return sendMutation({ action: "update", path, value });
}

export async function pushData(path, value) {
  const res = await sendMutation({ action: "push", path, value });
  return res.key;
}

export function removeData(path) {
  return sendMutation({ action: "remove", path });
}

export async function saveTrip(tripId, payload, source = "telefoon") {
  const clean = { ...payload, source, ts: Date.now() };
  if (tripId) {
    await updateData(`${PATHS.ritten}/${tripId}`, clean);
    return tripId;
  }
  return await pushData(PATHS.ritten, clean);
}

export async function finishTrip(tripId, stopIso, extra = {}, source = "telefoon") {
  const clean = { ...extra, stop: stopIso, source, ts: Date.now() };
  if (tripId) {
    await updateData(`${PATHS.ritten}/${tripId}`, clean);
    return tripId;
  }
  return await pushData(PATHS.ritten, clean);
}

export const WinBus = {
  db, PATHS, DEFAULT_LISTS, DEFAULT_CONFIG,
  subscribe, setData, updateData, pushData, removeData,
  saveTrip, finishTrip
};

if (typeof window !== "undefined") window.WinBus = WinBus;
