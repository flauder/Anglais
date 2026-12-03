/* Composant racine AGAIN V14. */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COURSES } from "./data/content";
import { addActiveSeconds, computeStreak, todayISO } from "./lib/dates";
import { pushStateToGist } from "./lib/gistSync";
import {
  computeCurriculum,
  ensureDailyWordCard,
  pickRecommendedCourses
} from "./lib/srs";
import { loadState, saveState } from "./lib/state";
import { CourseTab } from "./components/CourseTab";
import { Icon } from "./components/Icons";
import { ProgressTab } from "./components/ProgressTab";
import { ReviewTab } from "./components/ReviewTab";
import { SettingsTab } from "./components/SettingsTab";
import { TalkTab } from "./components/TalkTab";

const NAV_TABS = [
  { id: "talk", label: "Parler" },
  { id: "review", label: "Réviser" },
  { id: "course", label: "Cours" },
  { id: "progress", label: "Progrès" },
  { id: "settings", label: "Réglages" }
];

export function App() {
  const [state, setState] = useState(loadState);
  const [tab, setTab] = useState("talk");
  const [live, setLive] = useState(false);
  const [talkView, setTalkView] = useState("home");
  const [today, setToday] = useState(todayISO);
  const [sysDark, setSysDark] = useState(() => {
    try {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  const persist = useCallback((updater) => {
    setState((prev) => (typeof updater === "function" ? updater(prev) : updater));
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    try {
      navigator.storage?.persist?.();
    } catch {}
  }, []);

  useEffect(() => {
    const checkDay = () => setToday(todayISO());
    const id = setInterval(checkDay, 30000);
    document.addEventListener("visibilitychange", checkDay);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", checkDay);
    };
  }, []);

  useEffect(() => {
    setState((prev) => ensureDailyWordCard(prev, today));
  }, [today]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        setState((prev) => ({ ...prev, profile: addActiveSeconds(prev.profile, 15, todayISO()) }));
      }
    }, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
    } catch {
      return;
    }
    const onChange = (e) => setSysDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const themePref = state.settings.theme || "auto";
  const resolvedTheme = themePref === "auto" ? (sysDark ? "dark" : "light") : themePref;

  useEffect(() => {
    const color = resolvedTheme === "dark" ? "#0a1210" : "#f8f1e4";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", color);
    document.documentElement.style.background = color;
  }, [resolvedTheme]);

  const handleAfterSession = useCallback(() => {
    setTimeout(() => {
      const st = stateRef.current;
      if (!st.settings.gistAutoSync || !st.settings.gistToken) return;
      pushStateToGist({
        token: st.settings.gistToken,
        gistId: st.settings.gistId,
        state: st
      })
        .then((res) => {
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              gistId: res.gistId,
              lastCloudSyncAt: res.updatedAt,
              lastExportAt: todayISO()
            }
          }));
        })
        .catch(() => {});
    }, 600);
  }, []);

  const streak = useMemo(
    () => computeStreak(state.profile.activityDates, today),
    [state.profile.activityDates, today]
  );

  const curriculum = useMemo(
    () => computeCurriculum(state.sessions, state.errors),
    [state.sessions, state.errors]
  );

  const nextMilestone = useMemo(
    () => curriculum.find((m) => !m.mastered) || curriculum[curriculum.length - 1],
    [curriculum]
  );

  const recs = useMemo(
    () => pickRecommendedCourses(state.errors, state.profile.courseProgress || {}, COURSES, 2),
    [state.errors, state.profile.courseProgress]
  );

  const dueCount = useMemo(() => {
    const errDue = state.errors.filter((e) => e.status === "active" && e.nextReview <= today).length;
    const vocDue = (state.profile.vocabCards || []).filter(
      (v) => v.status === "active" && v.nextReview <= today
    ).length;
    return errDue + vocDue;
  }, [state.errors, state.profile.vocabCards, today]);

  const needsBackupNotice = useMemo(() => {
    if (state.sessions.length === 0 && (state.profile.totalActiveSec || 0) < 600) return false;
    if (state.settings.gistAutoSync && state.settings.gistToken && state.settings.lastCloudSyncAt) return false;
    const last = state.settings.lastExportAt;
    if (!last) return true;
    return (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${last}T12:00:00Z`)) / 86400000 >= 14;
  }, [
    state.sessions.length,
    state.profile.totalActiveSec,
    state.settings.lastExportAt,
    state.settings.gistAutoSync,
    state.settings.gistToken,
    state.settings.lastCloudSyncAt,
    today
  ]);

  const todayMin = Math.floor(((state.profile.activeSecondsByDay || {})[today] || 0) / 60);

  return (
    <div className="ag" data-theme={resolvedTheme}>
      <div className="ag-wrap">
        <header className="ag-top">
          <div className="ag-logo">
            again<span>.</span>
          </div>
          <div className="ag-streak">
            <i />
            {streak.current > 0
              ? `${streak.current} jour${streak.current > 1 ? "s" : ""} de suite`
              : "Premier jour"}
          </div>
        </header>

        {needsBackupNotice && !live && tab !== "settings" && (
          <div className="ag-notice">
            <span>
              Ta progression n'est stockée que sur cet appareil. Active la synchro GitHub Gist ou exporte une sauvegarde dans Réglages.
            </span>
            <button type="button" className="ag-btn sm" onClick={() => setTab("settings")}>
              Réglages
            </button>
          </div>
        )}

        <div hidden={tab !== "talk"}>
          <TalkTab
            state={state}
            persist={persist}
            today={today}
            goTab={setTab}
            setLive={setLive}
            dueCount={dueCount}
            recs={recs}
            todayMin={todayMin}
            view={talkView}
            setView={setTalkView}
            onAfterSession={handleAfterSession}
          />
        </div>

        {tab === "review" && <ReviewTab state={state} persist={persist} today={today} />}
        {tab === "course" && <CourseTab state={state} persist={persist} today={today} recs={recs} />}
        {tab === "progress" && (
          <ProgressTab
            state={state}
            today={today}
            streak={streak}
            curriculum={curriculum}
            nextMilestone={nextMilestone}
            onRetest={() => {
              setTalkView("testintro");
              setTab("talk");
            }}
          />
        )}
        {tab === "settings" && <SettingsTab state={state} persist={persist} today={today} />}
      </div>

      <nav className="ag-nav" aria-label="Navigation principale">
        {NAV_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-on={tab === t.id ? "1" : "0"}
            disabled={live && t.id !== "talk"}
            onClick={() => setTab(t.id)}
            aria-label={t.label}
          >
            <Icon name={t.id} />
            <span>{t.label}</span>
            {t.id === "review" && dueCount > 0 ? (
              <span className="ag-badge">{dueCount}</span>
            ) : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
