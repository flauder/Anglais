import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  SCHEMA_VERSION,
  addActiveSeconds,
  buildInitialState,
  computeStreak,
  ensureWordCard,
  evaluateCurriculumProgress,
  migrateState,
  toLocalISO,
} from "./pedagogy.js";
import { Icon } from "./components/ui.jsx";
import TalkTab from "./tabs/TalkTab.jsx";
import ParcoursTab from "./tabs/ParcoursTab.jsx";
import TopicCatalog from "./tabs/TopicCatalog.jsx";
import ProgressTab from "./tabs/ProgressTab.jsx";
import SettingsTab from "./tabs/SettingsTab.jsx";

const STORAGE_KEY = "again:v17:state";
const LEGACY_KEYS = ["again:v16:state", "again:v15:state", "again:v14:state", "again:v13:state", "again:v12:state", "again:v11:state", "again:v10:state", "again:v9:state", "again:v8:state", "again:state:v2"];

function loadInitialState() {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) {
      try {
        return migrateState(JSON.parse(current));
      } catch {
        // état illisible : on le garde de côté avant de repartir proprement
        try {
          localStorage.setItem(`${STORAGE_KEY}:corrupt-backup`, current);
        } catch {
          /* quota */
        }
      }
    }
    for (const key of LEGACY_KEYS) {
      const legacy = localStorage.getItem(key);
      if (legacy) {
        try {
          return migrateState(JSON.parse(legacy));
        } catch {
          /* clé suivante */
        }
      }
    }
  } catch {
    /* stockage indisponible */
  }
  return buildInitialState();
}

const TABS = [
  { id: "talk", icon: "talk", label: "Aujourd'hui" },
  { id: "path", icon: "course", label: "Cours" },
  { id: "discuss", icon: "chat", label: "Discussion" },
  { id: "progress", icon: "progress", label: "Progrès" },
  { id: "settings", icon: "settings", label: "Réglages" },
];

export default function App() {
  const [state, setState] = useState(loadInitialState);
  const [tab, setTab] = useState("talk");
  const [live, setLive] = useState(false);
  const [talkView, setTalkView] = useState("home");
  const [launch, setLaunch] = useState(null);
  const [unitRequest, setUnitRequest] = useState(null);
  const [openReviewInCourse, setOpenReviewInCourse] = useState(false);
  const [today, setToday] = useState(toLocalISO());
  const [systemDark, setSystemDark] = useState(() => {
    try {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  });

  const persist = useCallback((fn) => {
    setState((prev) => (typeof fn === "function" ? fn(prev) : fn));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, schema_version: SCHEMA_VERSION }));
    } catch {
      /* quota ou mode privé : l'export JSON reste disponible */
    }
  }, [state]);

  useEffect(() => {
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch {
      /* non supporté */
    }
  }, []);

  // La date suit l'horloge, y compris si l'app reste ouverte à minuit.
  useEffect(() => {
    const refresh = () => setToday(toLocalISO());
    const id = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    setState((prev) => ensureWordCard(prev, today));
  }, [today]);

  // Temps réellement passé dans l'app (onglet visible), pas seulement le temps de parole.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        setState((prev) => ({ ...prev, profile: addActiveSeconds(prev.profile, 15, toLocalISO()) }));
      }
    }, 15000);
    return () => clearInterval(id);
  }, []);

  // Thème : clair, sombre ou automatique (suit le réglage du téléphone).
  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
    } catch {
      return undefined;
    }
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const themeSetting = state.settings.theme || "auto";
  const theme = themeSetting === "auto" ? (systemDark ? "dark" : "light") : themeSetting;
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0a1210" : "#f8f1e4");
    document.documentElement.style.background = theme === "dark" ? "#0a1210" : "#f8f1e4";
  }, [theme]);

  const goTab = useCallback((id) => {
    if (id === "review") {
      setOpenReviewInCourse(true);
      setTab("path");
    } else if (id === "topics" || id === "discuss") {
      setTab("discuss");
    } else {
      setTab(id);
    }
  }, []);

  const targetLevel = state.settings.targetLevel || "B2";
  const streak = useMemo(() => computeStreak(state.profile.activityDates, today), [state.profile.activityDates, today]);
  const curriculum = useMemo(() => evaluateCurriculumProgress(state.sessions, state.errors), [state.sessions, state.errors]);
  const nextMilestone = useMemo(() => curriculum.find((m) => !m.mastered) || curriculum[curriculum.length - 1], [curriculum]);
  const openUnit = useCallback((unitId, action) => {
    setOpenReviewInCourse(false);
    setUnitRequest({ unitId, action });
    setTab("path");
  }, []);
  const startAction = useCallback((l) => {
    if (l && l.type === "topics") {
      setTab("discuss");
      return;
    }
    setLaunch(l);
    setTab("talk");
  }, []);

  const dueCount = useMemo(() => {
    const e = state.errors.filter((x) => x.status === "active" && x.nextReview <= today).length;
    const v = (state.profile.vocabCards || []).filter((x) => x.status === "active" && x.nextReview <= today).length;
    return e + v;
  }, [state.errors, state.profile.vocabCards, today]);

  const exportDue = useMemo(() => {
    if (state.sessions.length === 0 && (state.profile.totalActiveSec || 0) < 600) return false;
    const last = state.settings.lastExportAt;
    if (!last) return true;
    return (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${last}T12:00:00Z`)) / 86400000 >= 14;
  }, [state.sessions.length, state.profile.totalActiveSec, state.settings.lastExportAt, today]);

  const todayMin = Math.floor(((state.profile.activeSecondsByDay || {})[today] || 0) / 60);

  return (
    <div className="ag" data-theme={theme}>
      <div className="ag-wrap">
        <header className="ag-top">
          <div className="ag-logo">
            again<span>.</span>
          </div>
          <div className="ag-streak">
            <i />
            {streak.current > 0 ? `${streak.current} jour${streak.current > 1 ? "s" : ""} de suite` : "Premier jour"}
          </div>
        </header>

        {exportDue && !live && tab !== "settings" && (
          <div className="ag-notice">
            <span>Ta progression n'est stockée que sur cet appareil. Pense à exporter une sauvegarde dans Réglages.</span>
            <button className="ag-btn sm" onClick={() => setTab("settings")}>
              Exporter
            </button>
          </div>
        )}

        <div hidden={tab !== "talk"}>
          <TalkTab
            state={state}
            persist={persist}
            today={today}
            goTab={goTab}
            setLive={setLive}
            dueCount={dueCount}
            todayMin={todayMin}
            view={talkView}
            setView={setTalkView}
            launch={launch}
            setLaunch={setLaunch}
            openUnit={openUnit}
          />
        </div>
        {tab === "path" && (
          <ParcoursTab
            state={state}
            persist={persist}
            today={today}
            dueCount={dueCount}
            openReview={openReviewInCourse}
            clearOpenReview={() => setOpenReviewInCourse(false)}
            request={unitRequest}
            clearRequest={() => setUnitRequest(null)}
            onLaunch={startAction}
          />
        )}
        {tab === "discuss" && (
          <TopicCatalog
            state={state}
            today={today}
            isMainTab
            onStartTopic={(topic, cfg) => {
              startAction({
                type: "topic_session",
                module: cfg.module,
                theme: cfg.theme,
                title: topic.title,
                objectives: cfg.objectives,
              });
            }}
          />
        )}
        {tab === "progress" && (
          <ProgressTab
            state={state}
            today={today}
            streak={streak}
            curriculum={curriculum}
            nextMilestone={nextMilestone}
            onRetest={() => startAction({ type: "diag" })}
            onOpenUnit={(id) => openUnit(id, null)}
            goTab={goTab}
            onRecap={() => startAction({ type: "recap" })}
            onCheck={() => startAction({ type: "check" })}
          />
        )}
        {tab === "settings" && <SettingsTab state={state} persist={persist} today={today} />}
      </div>

      <nav className="ag-nav" aria-label="Navigation principale">
        {TABS.map((t) => (
          <button
            key={t.id}
            data-on={tab === t.id ? "1" : "0"}
            disabled={live && t.id !== "talk"}
            onClick={() => {
              if (t.id === "path") setOpenReviewInCourse(false);
              setTab(t.id);
            }}
            aria-label={t.label}
          >
            <Icon name={t.icon || t.id} />
            <span>{t.label}</span>
            {t.id === "path" && dueCount > 0 ? <span className="ag-badge">{dueCount}</span> : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
