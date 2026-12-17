"use client";

import { useEffect, useState } from "react";
import { apiBaseUrl } from "@/app/lib/teaching";

// The 11 free-form columns of the single test record:
// "test" plus "test1".."test10". The backend also accepts PascalCase
// ("Test", "Test1", ...) because ASP.NET serializes both ways.
const COLUMNS = [
  "test",
  "test1",
  "test2",
  "test3",
  "test4",
  "test5",
  "test6",
  "test7",
  "test8",
  "test9",
  "test10",
] as const;

type TestValues = Record<(typeof COLUMNS)[number], string>;

function parseRecord(data: unknown): TestValues | null {
  if (typeof data !== "object" || data === null) return null;
  const obj = data as Record<string, unknown>;
  const out = {} as TestValues;
  for (const col of COLUMNS) {
    // Accept both camelCase (test1) and PascalCase (Test1) keys.
    const pascal = col.charAt(0).toUpperCase() + col.slice(1);
    const v = obj[col] ?? obj[pascal];
    out[col] = typeof v === "string" ? v : v == null ? "" : JSON.stringify(v);
  }
  return out;
}

export default function TestPage() {
  const [values, setValues] = useState<TestValues | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      try {
        const res = await fetch(`${apiBaseUrl}/api/test`, {
          cache: "no-store",
        });
        if (!alive) return;
        if (res.status === 404) {
          setValues(null);
          setError(null);
          return;
        }
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const data: unknown = await res.json();
        setValues(parseRecord(data));
        setError(null);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Failed to load");
      }
    };

    load();
    const t = setInterval(load, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <main style={{ padding: 24, fontFamily: "monospace" }}>
      <h1>/test</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {!error && values === null && <p>No test record yet.</p>}
      {!error && values !== null && (
        <table style={{ borderCollapse: "collapse", marginTop: 12 }}>
          <thead>
            <tr>
              <th style={{ border: "1px solid #ccc", padding: "4px 8px", textAlign: "left" }}>column</th>
              <th style={{ border: "1px solid #ccc", padding: "4px 8px", textAlign: "left" }}>value</th>
            </tr>
          </thead>
          <tbody>
            {COLUMNS.map((col) => (
              <tr key={col}>
                <td style={{ border: "1px solid #ccc", padding: "4px 8px", fontWeight: "bold" }}>{col}</td>
                <td style={{ border: "1px solid #ccc", padding: "4px 8px" }}>{values[col] || <i>(empty)</i>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
