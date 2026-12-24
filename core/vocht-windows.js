// Gedeelde 48-uurs berekening voor Vocht POS en Vochtlijst.
// Ondersteunt "last_dialysis" (start laatste dialyse + 48u) met fallback naar "rolling".

export function parseItemTimestamp(item) {
  if (!item || typeof item !== "object") return NaN;
  const raw = item.ts ?? item.timestamp ?? item.datumTijd ?? item.tijd ?? item.datum;
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim()) {
    const num = Number(raw);
    if (!Number.isNaN(num) && num > 1e10) return num;
    const parsed = new Date(raw).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }
  return NaN;
}

export function getLatestDialysisStartMs(dialyseLogsVal) {
  const items = Object.values(dialyseLogsVal || {})
    .filter((d) => d && String(d.status || "").trim().toLowerCase() !== "verwijderd")
    .map((d) => {
      const raw = d.start || d.afspraak || "";
      const ms = new Date(raw).getTime();
      return Number.isNaN(ms) ? 0 : ms;
    })
    .filter((ms) => ms > 0)
    .sort((a, b) => b - a);
  return items[0] || null;
}

export function getWindow48Range(config = {}, dialyseLogsVal = null, nowMs = Date.now()) {
  const hours = Number(config.window48Hours) > 0 ? Number(config.window48Hours) : 48;
  const durationMs = hours * 60 * 60 * 1000;
  const mode = config.window48Mode || "last_dialysis";

  if (mode === "last_dialysis") {
    const anchorMs = getLatestDialysisStartMs(dialyseLogsVal);
    if (anchorMs) {
      return {
        mode: "last_dialysis",
        fallback: false,
        startMs: anchorMs,
        endMs: anchorMs + durationMs,
        label: `Vanaf dialyse (${new Date(anchorMs).toLocaleString("nl-NL", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        })})`
      };
    }
  }

  return {
    mode: "rolling",
    fallback: mode === "last_dialysis",
    startMs: nowMs - durationMs,
    endMs: nowMs,
    label: `Rollend (${hours}u terug)`
  };
}

export function computeVochtTotals(entries, config = {}, dialyseLogsVal = null, nowMs = Date.now()) {
  const now = new Date(nowMs);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfDay = startOfDay + 24 * 60 * 60 * 1000;
  const range = getWindow48Range(config, dialyseLogsVal, nowMs);

  let dayMl = 0;
  let window48Ml = 0;

  const list = Array.isArray(entries) ? entries : Object.values(entries || {});
  const window48Items = [];

  for (const item of list) {
    if (!item || String(item.status || "").toLowerCase() === "verwijderd") continue;
    const ml = Number(item.ml ?? item.hoeveelheid ?? 0);
    if (Number.isNaN(ml) || ml <= 0) continue;
    const ts = parseItemTimestamp(item);
    if (Number.isNaN(ts)) continue;

    if (ts >= startOfDay && ts < endOfDay) {
      dayMl += ml;
    }
    if (ts >= range.startMs && ts <= range.endMs) {
      window48Ml += ml;
      window48Items.push({ ...item, _ts: ts, _ml: ml });
    }
  }

  window48Items.sort((a, b) => b._ts - a._ts);

  return {
    dayMl,
    window48Ml,
    range,
    window48Items
  };
}

export function thresholdColorClass(value, limit) {
  const lim = Number(limit) > 0 ? Number(limit) : 1;
  const ratio = value / lim;
  if (ratio >= 1) return "red";
  if (ratio >= 0.85) return "orange";
  return "green";
}
