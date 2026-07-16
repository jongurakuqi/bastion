"use client";

import { useCallback, useState } from "react";
import type { OfacSearchHit, OfacSearchKind } from "@/lib/ofac-sdn";

const KINDS: { id: OfacSearchKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "individual", label: "Persons" },
  { id: "entity", label: "Orgs" },
  { id: "vessel", label: "Vessels" },
  { id: "aircraft", label: "Aircraft" },
];

export default function OfacSearchPanel() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<OfacSearchKind>("all");
  const [hits, setHits] = useState<OfacSearchHit[]>([]);
  const [listDate, setListDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (q.length < 2) {
      setError("Enter at least 2 characters");
      return;
    }
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await fetch(
        `/api/ofac/search?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(kind)}`
      );
      const data = (await res.json()) as {
        hits?: OfacSearchHit[];
        listDate?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setHits([]);
        setError(data.error ?? "Search unavailable");
        return;
      }
      setHits(data.hits ?? []);
      setListDate(data.listDate ?? null);
      if ((data.hits ?? []).length === 0) setError(null);
    } catch {
      setHits([]);
      setError("Sanctions list unavailable — first load can take up to 2 minutes. Try again.");
    } finally {
      setLoading(false);
    }
  }, [query, kind]);

  return (
    <div className="mobile-lean-panel flex flex-col gap-2.5">
      <p className="mobile-lean-lead">
        Query persons, organizations, vessels, and aircraft against the US OFAC SDN list.
      </p>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && runSearch()}
        placeholder="Name, vessel, or organization…"
        className="maritime-search-input"
        autoComplete="off"
        enterKeyHint="search"
      />

      <div className="mobile-segment-switch" role="tablist" aria-label="OFAC entity type">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kind === k.id}
            className={`mobile-segment-btn ${kind === k.id ? "mobile-segment-btn-active" : ""}`}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={runSearch}
        disabled={loading || query.trim().length < 2}
        className="mobile-lean-btn"
      >
        {loading ? "Searching…" : "Search SDN"}
      </button>

      {listDate && (
        <p className="mobile-lean-meta">List date · {listDate}</p>
      )}

      {error && (
        <p className="mobile-lean-notice">{error}</p>
      )}

      {searched && !loading && !error && hits.length === 0 && (
        <p className="mobile-lean-meta">No SDN matches for this query.</p>
      )}

      <ul className="flex flex-col gap-1.5">
        {hits.map((hit) => (
          <li key={`${hit.id}-${hit.name}`} className="mobile-lean-card">
            <div className="mobile-lean-card-title">{hit.name}</div>
            <div className="mobile-lean-card-tag">
              {hit.type}
              {hit.programs.length > 0 ? ` · ${hit.programs.slice(0, 2).join(", ")}` : ""}
            </div>
            {hit.remarks && (
              <p className="mobile-lean-card-body">{hit.remarks}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
