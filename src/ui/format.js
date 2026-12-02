export function formatNumber(num) {
  if (!Number.isFinite(num)) return "0";
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";

  if (abs < 1000) return sign + Math.floor(abs).toString();
  if (abs < 1e6) return sign + (abs / 1e3).toFixed(1) + "k";
  if (abs < 1e9) return sign + (abs / 1e6).toFixed(2) + "M";
  if (abs < 1e12) return sign + (abs / 1e9).toFixed(2) + "B";
  if (abs < 1e15) return sign + (abs / 1e12).toFixed(2) + "T";
  if (abs < 1e18) return sign + (abs / 1e15).toFixed(2) + "Qa";
  return sign + abs.toExponential(2);
}

export function formatPercent(val) {
  if (val < 1) return val.toFixed(2) + "%";
  if (val < 10) return val.toFixed(1) + "%";
  return Math.round(val) + "%";
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}
