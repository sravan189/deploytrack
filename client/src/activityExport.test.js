import test from "node:test";
import assert from "node:assert/strict";
import { buildActivityCsv } from "./activityExport.js";

test("activity CSV includes an audit-friendly header and UTC timestamps", () => {
  const csv = buildActivityCsv([{
    id: "incident-42",
    kind: "incident",
    title: "Incident resolved",
    subject: "Payments Service",
    environment: "production",
    status: "resolved",
    severity: "high",
    actor: "Alex Morgan",
    createdAt: "2026-12-27T10:30:00.000Z",
  }]);

  assert.match(csv, /^\uFEFF"Activity ID","Type","Event"/);
  assert.match(csv, /"incident-42","incident","Incident resolved","Payments Service","production","resolved","high","Alex Morgan","2026-12-27T10:30:00\.000Z"/);
});

test("activity CSV escapes commas, quotes, and line breaks", () => {
  const csv = buildActivityCsv([{
    id: "change-7",
    title: 'Change "edge, route"\nreviewed',
    subject: "API Gateway",
  }]);

  assert.match(csv, /"Change ""edge, route""\nreviewed"/);
});

test("activity CSV neutralizes spreadsheet formulas", () => {
  const csv = buildActivityCsv([{ id: "incident-1", title: " =HYPERLINK(\"https://example.test\")" }]);

  assert.match(csv, /"' =HYPERLINK\(""https:\/\/example\.test""\)"/);
});

test("activity CSV returns a header for an empty filtered view", () => {
  assert.equal(buildActivityCsv([]), '\uFEFF"Activity ID","Type","Event","Service or proposal","Environment","Status","Severity","Actor","Recorded at (UTC)"');
});
