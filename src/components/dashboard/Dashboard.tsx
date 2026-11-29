"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { AppHeader, HeaderIconLink, ThemeToggle } from "@/components/brand";
import BoardDock from "@/components/community/BoardDock";
import dock from "@/components/community/dock.module.css";
import type { LatLng } from "@/lib/dashboard/globe";
import MusicToggle from "@/components/audio/MusicToggle";
import { getSoundEngine } from "@/lib/dashboard/sound";
import { browserClock, createUndo, type Pending } from "@/lib/dashboard/undo";
import { activeFilterCount, clearFilters, consoleHref, type DashboardView, parseView, serializeView } from "@/lib/dashboard/url-state";
import { getRunsStore, type RunsSnapshot } from "@/lib/runs/store";
import {
  CATEGORIES,
  DIFFICULTIES,
  ERAS,
  formatPlayTime,
  LABELS,
  PLAY_TIMES,
  REGION_TAGS,
  type ScenarioMeta,
  TRANSMISSIONS,
} from "@/lib/scenarios/meta";
import { DEFAULT_SCENARIO_ID, pathogenNames, SCENARIOS, scenarioById } from "@/lib/scenarios/registry";
import { type DashboardQuery, runQuery, SORT_LABELS, SORTS, type Tab, TAB_LABELS, tabCounts, TABS } from "@/lib/scenarios/search";

import s from "./dashboard.module.css";
import type { GlobeMarker } from "./PreviewGlobe";
import PreviewPanel from "./PreviewPanel";

const VIEW_KEY = "bastion.dashboard.view.v1";
const PATHOGENS = pathogenNames();
const VALID = {
  pathogen: (name: string) => PATHOGENS.includes(name),
  scenario: (id: string) => scenarioById(id) !== undefined,
};
const EMPTY_RUNS: RunsSnapshot = { saved: [], recent: [], resume: null, persistent: false };
const MAX_MARKERS = 80;

const undo = typeof window === "undefined" ? null : createUndo(browserClock, 4_000);
const noopSubscribe = () => () => {};

function useRuns(): RunsSnapshot {
  const store = typeof window === "undefined" ? null : getRunsStore();
  return useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? store.snapshot : () => EMPTY_RUNS,
    () => EMPTY_RUNS,
  );
}

function usePending(): Pending | null {
  return useSyncExternalStore(undo ? undo.subscribe : noopSubscribe, undo ? undo.pending : () => null, () => null);
}

function formatSaved(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date}, ${time}`;
}

function FilterMenu({
  id,
  label,
  value,
  options,
  active,
  open,
  onOpen,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  active: boolean;
  open: boolean;
  onOpen: (id: string | null) => void;
  onChange: (value: string) => void;
}) {
  const current = options.find((o) => o.value === value)?.label ?? label;
  return (
    <div className={s.menu}>
      <button
        type="button"
        className={s.menuBtn}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        data-active={active ? "true" : "false"}
        onClick={() => onOpen(open ? null : id)}
      >
        <span>{current}</span>
        <span className={s.chev} aria-hidden="true" />
      </button>
      {open ? (
        <ul className={s.menuList} role="listbox" aria-label={label}>
          {options.map((o) => {
            const chosen = o.value === value;
            return (
              <li key={o.value || "any"}>
                <button
                  type="button"
                  role="option"
                  aria-selected={chosen}
                  data-current={chosen ? "true" : "false"}
                  onClick={() => {
                    onChange(o.value);
                    onOpen(null);
                  }}
                >
                  <span className={s.tick} aria-hidden="true">{chosen ? "✓" : ""}</span>
                  {o.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

type FilterKey = "cat" | "era" | "region" | "pathogen" | "tx" | "diff" | "time";

const FILTERS: { key: FilterKey; label: string; options: readonly { value: string; label: string }[] }[] = [
  { key: "cat", label: "Category", options: CATEGORIES.map((v) => ({ value: v, label: LABELS.category[v] })) },
  { key: "era", label: "Era", options: ERAS.map((v) => ({ value: v, label: LABELS.era[v] })) },
  { key: "region", label: "Region", options: REGION_TAGS.map((v) => ({ value: v, label: LABELS.region[v] })) },
  { key: "pathogen", label: "Pathogen", options: PATHOGENS.map((v) => ({ value: v, label: v })) },
  { key: "tx", label: "Transmission", options: TRANSMISSIONS.map((v) => ({ value: v, label: LABELS.transmission[v] })) },
  { key: "diff", label: "Difficulty", options: DIFFICULTIES.map((v) => ({ value: v, label: LABELS.difficulty[v] })) },
  { key: "time", label: "Play time", options: PLAY_TIMES.map((v) => ({ value: v, label: LABELS.playTime[v] })) },
];

function Card({
  scenario,
  selected,
  saved,
  onSelect,
  onHover,
  onToggleSave,
}: {
  scenario: ScenarioMeta;
  selected: boolean;
  saved: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onToggleSave: (id: string) => void;
}) {
  const confirmed = scenario.verification === "confirmed";
  const diffClass = scenario.difficulty === "hard" ? s.chipHard : scenario.difficulty === "expert" ? s.chipExpert : "";
  return (
    <div
      className={s.card}
      data-selected={selected}
      onPointerEnter={() => onHover(scenario.id)}
      onPointerLeave={() => onHover(null)}
    >
      <button
        type="button"
        className={s.cardMain}
        aria-pressed={selected}
        onClick={() => onSelect(scenario.id)}
        onFocus={() => onHover(scenario.id)}
        onBlur={() => onHover(null)}
      >
        <span className={s.cardTop}>
          <span className={`${s.mono} ${s.muted}`}>
            {scenario.year.display} - {LABELS.category[scenario.category]}
          </span>
          <span className={`${s.badge} ${confirmed ? s.badgeConfirmed : ""}`}>{LABELS.verification[scenario.verification]}</span>
        </span>
        <span className={s.cardTitle}>{scenario.title}</span>
        <span className={s.cardPlace}>{scenario.placeLabel.display}</span>
        <span className={s.cardSummary}>{scenario.summary}</span>
        <span className={s.chips}>
          <span className={s.chip}>{LABELS.transmission[scenario.transmission]}</span>
          <span className={`${s.chip} ${diffClass}`}>{LABELS.difficulty[scenario.difficulty]}</span>
          <span className={s.chip}>{formatPlayTime(scenario.playMinutes)}</span>
        </span>
      </button>
      <button
        type="button"
        className={s.star}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${scenario.title} from saved` : `Save ${scenario.title}`}
        onClick={() => onToggleSave(scenario.id)}
      >
        {saved ? "★" : "☆"}
      </button>
    </div>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const runs = useRuns();
  const pending = usePending();
  const searchRef = useRef<HTMLInputElement>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const [openFilter, setOpenFilter] = useState<string | null>(null);

  const [view, setView] = useState<DashboardView>(() => parseView(params, VALID));
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    if (params.toString()) return;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(VIEW_KEY);
    } catch {
      raw = null;
    }
    if (!raw) return;
    // Server and first client render agree on the URL view; the remembered one applies right after.
    const restored = parseView(new URLSearchParams(raw), VALID);
    const timer = window.setTimeout(() => setView(restored), 0);
    return () => window.clearTimeout(timer);
    // Only the first load falls back to the remembered view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const qs = serializeView(view);
    const url = qs ? `/dashboard?${qs}` : "/dashboard";
    if (`${window.location.pathname}${window.location.search}` !== url) window.history.replaceState(null, "", url);
    try {
      window.localStorage.setItem(VIEW_KEY, qs);
    } catch {
      /* ignore */
    }
  }, [view]);

  const lists = useMemo(
    () => ({ saved: runs.saved.map((e) => e.scenarioId), recent: runs.recent.map((r) => r.scenarioId) }),
    [runs],
  );
  const results = useMemo(() => runQuery(SCENARIOS, view.query, lists), [view.query, lists]);
  const counts = useMemo(() => tabCounts(SCENARIOS, view.query, lists), [view.query, lists]);
  const savedSet = useMemo(() => new Set(lists.saved), [lists]);

  const selected = scenarioById(view.sel) ?? results[0] ?? scenarioById(DEFAULT_SCENARIO_ID)!;
  const hovered = hover ? scenarioById(hover) : undefined;
  const focusPlaces: readonly LatLng[] = useMemo(
    () => (hovered ?? selected).places,
    [hovered, selected],
  );
  const markers: GlobeMarker[] = useMemo(
    () => results.slice(0, MAX_MARKERS).flatMap((r) => (r.places[0] ? [{ id: r.id, ...r.places[0] }] : [])),
    [results],
  );

  const setQuery = useCallback((patch: Partial<DashboardQuery>) => {
    setView((v) => ({ ...v, query: { ...v.query, ...patch } }));
  }, []);

  const select = useCallback((id: string) => setView((v) => ({ ...v, sel: id })), []);

  const toggleSave = useCallback(async (id: string) => {
    const store = getRunsStore();
    if (!store.isSaved(id)) {
      await store.save(id);
      return;
    }
    const entry = await store.unsave(id);
    const title = scenarioById(id)?.title ?? "Scenario";
    if (entry && undo) undo.offer(`${title} removed from saved`, () => store.restoreSaved(entry));
  }, []);

  const openBriefing = useCallback(async () => {
    const run = await getRunsStore().startRun({
      scenarioId: selected.id,
      scenarioVersion: selected.version,
      totalDays: selected.durationDays,
    });
    router.push(consoleHref(selected.id, run.seed, 0));
  }, [router, selected]);

  const resume = runs.resume;
  const resumeMeta = resume ? scenarioById(resume.scenarioId) : undefined;

  useEffect(() => {
    if (!openFilter) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && filterBarRef.current?.contains(target)) return;
      setOpenFilter(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenFilter(null);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [openFilter]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (openFilter) return;
      if (e.key === "/" && !isTyping(e.target)) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if ((e.key === "m" || e.key === "M") && !isTyping(e.target)) {
        void getSoundEngine().toggle();
      } else if (e.key === "Escape" && e.target === searchRef.current && view.query.q) {
        setQuery({ q: "" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openFilter, setQuery, view.query.q]);

  const filterCount = activeFilterCount(view.query);

  return (
    <div className={`${s.page} ${dock.pad}`}>
      <AppHeader
        section="Command dashboard"
        right={
          <div className={s.headerRight}>
            <Link className={s.pill} href="/conclusions">
              C3
            </Link>
            <MusicToggle className={s.pill} />
            <ThemeToggle />
            <HeaderIconLink href="/account" label="Account settings">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
              </svg>
            </HeaderIconLink>
          </div>
        }
      />

      <main className={s.main}>
        {resume && resumeMeta && (
          <section className={s.resume} aria-label="Resume run">
            <span className={`${s.mono} ${s.resumeTag}`}>Resume</span>
            <span className={s.resumeTitle}>{resumeMeta.title}</span>
            <span className={s.resumeMeta}>
              Day {resume.day} of {resume.totalDays} - seed {resume.seed} - saved {formatSaved(resume.savedAt)}
            </span>
            <span className={s.resumeActions}>
              <a className={s.btnSolid} href={consoleHref(resume.scenarioId, resume.seed, resume.day)}>
                Continue run
              </a>
            </span>
          </section>
        )}

        <div className={s.layout}>
          <section className={s.library} aria-label="Scenario library">
            <div className={s.toolbar}>
              <div className={s.tabs} role="tablist" aria-label="Scenario lists">
                {TABS.map((t: Tab) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    className={s.tab}
                    aria-selected={view.query.tab === t}
                    onClick={() => setQuery({ tab: t })}
                  >
                    {TAB_LABELS[t]} <span className={s.tabCount}>{counts[t]}</span>
                  </button>
                ))}
              </div>
              <label className={s.search}>
                <span className={s.srOnly}>Search scenarios</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="Search title, place, pathogen"
                  value={view.query.q}
                  onChange={(e) => setQuery({ q: e.target.value })}
                  autoComplete="off"
                />
                <span className={s.kbd}>/</span>
              </label>
            </div>

            <div className={s.filters} ref={filterBarRef}>
              <span className={`${s.mono} ${s.muted}`}>Filter</span>
              {FILTERS.map((f) => (
                <FilterMenu
                  key={f.key}
                  id={f.key}
                  label={f.label}
                  value={view.query[f.key] ?? ""}
                  options={[{ value: "", label: f.label }, ...f.options]}
                  active={view.query[f.key] !== null}
                  open={openFilter === f.key}
                  onOpen={setOpenFilter}
                  onChange={(value) => setQuery({ [f.key]: value || null } as Partial<DashboardQuery>)}
                />
              ))}
              <label className={s.check}>
                <input type="checkbox" checked={view.query.drills} onChange={(e) => setQuery({ drills: e.target.checked })} />
                All drills
              </label>
              {filterCount > 0 && (
                <button type="button" className={s.linkBtn} onClick={() => setView((v) => ({ ...v, query: clearFilters(v.query) }))}>
                  Clear {filterCount}
                </button>
              )}
              <div className={s.sort}>
                <span>Sort</span>
                <FilterMenu
                  id="sort"
                  label="Sort"
                  value={view.query.sort}
                  options={SORTS.map((k) => ({ value: k, label: SORT_LABELS[k] }))}
                  active={false}
                  open={openFilter === "sort"}
                  onOpen={setOpenFilter}
                  onChange={(value) => {
                    if (SORTS.some((k) => k === value)) setQuery({ sort: value as DashboardQuery["sort"] });
                  }}
                />
              </div>
            </div>

            {results.length === 0 ? (
              <div className={s.empty}>
                {view.query.tab === "saved"
                  ? "Nothing saved yet. Use the star on any card."
                  : view.query.tab === "recent"
                    ? "No runs yet. Open a briefing to start one."
                    : "No scenario matches. Clear a filter or try another word."}
              </div>
            ) : (
              <div className={s.grid}>
                {results.map((r) => (
                  <Card
                    key={r.id}
                    scenario={r}
                    selected={r.id === selected.id}
                    saved={savedSet.has(r.id)}
                    onSelect={select}
                    onHover={setHover}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
            )}
          </section>

          <PreviewPanel scenario={selected} markers={markers} focus={focusPlaces} onOpenBriefing={openBriefing} />
        </div>
      </main>

      {pending && (
        <div className={s.toast} role="status" aria-live="polite">
          <span>{pending.label}</span>
          <button type="button" className={s.linkBtn} onClick={() => void undo?.undo()}>
            Undo
          </button>
        </div>
      )}
      <BoardDock current="dashboard" />
    </div>
  );
}
