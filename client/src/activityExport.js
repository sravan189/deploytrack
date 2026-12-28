const columns = [
  ["Activity ID", "id"],
  ["Type", "kind"],
  ["Event", "title"],
  ["Service or proposal", "subject"],
  ["Environment", "environment"],
  ["Status", "status"],
  ["Severity", "severity"],
  ["Actor", "actor"],
  ["Recorded at (UTC)", "createdAt"],
];

function csvCell(value) {
  const text = String(value ?? "");
  const safeText = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function timestamp(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? "" : parsed.toISOString();
}

export function buildActivityCsv(rows) {
  const header = columns.map(([label]) => csvCell(label)).join(",");
  const records = rows.map((row) => columns
    .map(([, key]) => csvCell(key === "createdAt" ? timestamp(row[key]) : row[key]))
    .join(","));
  return `\uFEFF${[header, ...records].join("\r\n")}`;
}

export function downloadActivityCsv(rows, now = new Date()) {
  if (!rows.length) return false;
  const filename = `deploytrack-operations-history-${now.toISOString().slice(0, 10)}.csv`;
  const blob = new Blob([buildActivityCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
