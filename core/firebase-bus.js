// Gedeelde Firebase-kern (WinBus) voor tablet en telefoon.
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, push, set, update, remove, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyABGONKCJwg2oHTNt178PT2RMeAlwwLCxI",
  authDomain: "mijnwindows.firebaseapp.com",
  databaseURL: "https://mijnwindows-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "mijnwindows",
  storageBucket: "mijnwindows.firebasestorage.app",
  messagingSenderId: "252947278224",
  appId: "1:252947278224:web:94931928686134337bab15"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getDatabase(app);

export const PATHS = {
  ritten: "proggies/vervoer/ritten",
  planning: "proggies/planning/afspraken",
  lijsten: "proggies/vervoer/lijsten",
  config: "proggies/instellingen/config",
  vocht: "proggies/vocht/logs"
};

export const DEFAULT_LISTS = {
  adressen: ["Stadskanaal", "Emmen"],
  chauffeurs: ["Luuk", "Jenny"],
  bedrijven: ["Prive", "Comtax", "Bluecab"]
};

export function subscribe(path, onData, onError) {
  return onValue(
    ref(db, path),
    (snap) => onData(snap.val(), snap),
    (err) => { if (onError) onError(err); }
  );
}

export function setData(path, value) {
  return set(ref(db, path), value);
}

export function updateData(path, value) {
  return update(ref(db, path), value);
}

export function pushData(path, value) {
  const newRef = push(ref(db, path));
  return set(newRef, value).then(() => newRef.key);
}

export function removeData(path) {
  return remove(ref(db, path));
}

// Veilige rit-update: START/TUSSENSTOP raken STOP nooit aan.
export async function saveTrip(tripId, payload, source = "telefoon") {
  const clean = { ...payload, source, ts: Date.now() };
  if (tripId) {
    await updateData(`${PATHS.ritten}/${tripId}`, clean);
    return tripId;
  }
  return await pushData(PATHS.ritten, clean);
}

// Expliciet afronden van een rit (enige plek die stop vult en naar Archief verplaatst).
export async function finishTrip(tripId, stopIso, extra = {}, source = "telefoon") {
  const clean = { ...extra, stop: stopIso, source, ts: Date.now() };
  if (tripId) {
    await updateData(`${PATHS.ritten}/${tripId}`, clean);
    return tripId;
  }
  return await pushData(PATHS.ritten, clean);
}

export const WinBus = {
  db, PATHS, DEFAULT_LISTS,
  subscribe, setData, updateData, pushData, removeData,
  saveTrip, finishTrip
};

if (typeof window !== "undefined") {
  window.WinBus = WinBus;
}

