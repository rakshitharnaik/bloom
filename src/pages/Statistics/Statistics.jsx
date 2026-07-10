import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Statistics.css";

/* ─────────────────────────────────────────────────────────────
   getLevel
   Calculates the user's level from their XP total.
   Level is NEVER stored in Firestore — always derived here.

   Thresholds:
     Level 1 :    0 –   99 XP
     Level 2 :  100 –  249 XP
     Level 3 :  250 –  499 XP
     Level 4 :  500 –  999 XP
     Level 5 : 1000+       XP
───────────────────────────────────────────────────────────── */
function getLevel(xp) {
  if (xp >= 1000) return 5;
  if (xp >= 500)  return 4;
  if (xp >= 250)  return 3;
  if (xp >= 100)  return 2;
  return 1;
}

/* ─────────────────────────────────────────────────────────────
   getXpThresholds
   Returns { current, next } — the XP floor for the current
   level and the XP floor for the next level.
   Used to render the XP progress bar correctly.
───────────────────────────────────────────────────────────── */
function getXpThresholds(level) {
  const floors = { 1: 0, 2: 100, 3: 250, 4: 500, 5: 1000 };
  const ceilings = { 1: 100, 2: 250, 3: 500, 4: 1000, 5: Infinity };
  return { floor: floors[level] ?? 0, ceiling: ceilings[level] ?? Infinity };
}

/* ─────────────────────────────────────────────────────────────
   xpBarPercent
   Returns 0–100 representing how far through the current level
   band the user's XP sits.  Caps at 100 for level 5.
───────────────────────────────────────────────────────────── */
function xpBarPercent(xp, level) {
  if (level >= 5) return 100;
  const { floor, ceiling } = getXpThresholds(level);
  return Math.min(100, Math.round(((xp - floor) / (ceiling - floor)) * 100));
}

/* ─────────────────────────────────────────────────────────────
   Statistics component
───────────────────────────────────────────────────────────── */
function Statistics() {
  const navigate = useNavigate();

  // ── Loading flag — true until all three Firestore reads finish ──
  const [loading, setLoading] = useState(true);

  // ── Task counts ──
  const [totalTasks,     setTotalTasks]     = useState(0);
  const [completedTasks, setCompletedTasks] = useState(0);

  // ── Focus session totals ──
  const [totalSessions,     setTotalSessions]     = useState(0);
  const [totalFocusMinutes, setTotalFocusMinutes] = useState(0);

  // ── XP ──
  const [xp, setXp] = useState(0);

  /* ─────────────────────────────────────────────────────────
     loadData
     Fires three parallel Firestore reads once on mount:
       1. getDoc(users/{uid})          → reads xp field
       2. getDocs(users/{uid}/tasks)   → counts total & completed
       3. getDocs(users/{uid}/focusSessions) → sums sessions & minutes
  ───────────────────────────────────────────────────────── */
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);

      const uid = auth.currentUser?.uid;
      if (!uid) return; // not authenticated — leave all values at 0

      // ── Fire all three reads in parallel for speed ──
      const [userSnap, tasksSnap, sessionsSnap] = await Promise.all([
        // 1. users/{uid}  — document read with getDoc()
        getDoc(doc(db, "users", uid)),

        // 2. users/{uid}/tasks  — collection read with getDocs()
        getDocs(collection(db, "users", uid, "tasks")),

        // 3. users/{uid}/focusSessions  — collection read with getDocs()
        getDocs(collection(db, "users", uid, "focusSessions")),
      ]);

      // ── 1. Extract XP from the user document ──
      const storedXp = userSnap.exists() ? (userSnap.data().xp ?? 0) : 0;
      setXp(storedXp);

      // ── 2. Count total and completed tasks ──
      const taskDocs = tasksSnap.docs;
      const total     = taskDocs.length;
      const completed = taskDocs.filter((d) => d.data().completed === true).length;
      setTotalTasks(total);
      setCompletedTasks(completed);

      // ── 3. Sum focus sessions and total minutes ──
      //    Each session document stores `duration` in seconds (1500 = 25 min).
      const sessionDocs   = sessionsSnap.docs;
      const totalSecs     = sessionDocs.reduce(
        (acc, d) => acc + (d.data().duration ?? 0),
        0
      );
      setTotalSessions(sessionDocs.length);
      setTotalFocusMinutes(Math.round(totalSecs / 60));
    } catch (err) {
      console.error("Failed to load statistics:", err);
    } finally {
      setLoading(false);
    }
  }

  // ── Derived values ──
  const pendingTasks = totalTasks - completedTasks;

  // Completion percentage: (completedTasks / totalTasks) × 100
  // If there are no tasks at all, display 0 %
  const completionPct =
    totalTasks === 0
      ? 0
      : Math.round((completedTasks / totalTasks) * 100);

  const level   = getLevel(xp);
  const xpPct   = xpBarPercent(xp, level);
  const { ceiling } = getXpThresholds(level);
  const nextLevelXp = level < 5 ? ceiling : null;

  return (
    <div className="statistics">

      {/* ── Top Bar ── */}
      <header className="stats-topbar">
        <div className="stats-topbar-logo">
          <div className="stats-topbar-logo-icon">🌿</div>
          <span className="stats-topbar-logo-text">Bloom</span>
        </div>
        <h1 className="stats-topbar-title">Statistics</h1>
      </header>

      {loading ? (
        <p className="stats-loading">Loading your stats…</p>
      ) : (
        <>
          {/* ── Page Heading ── */}
          <section className="stats-heading-section">
            <h2 className="stats-page-title">Your Progress</h2>
            <p className="stats-page-subtitle">A snapshot of everything you've achieved.</p>
          </section>

          {/* ────────────────────────────────────────────────
              TASK SUMMARY — 4 cards in a 2×2 grid
              Values come from users/{uid}/tasks
          ──────────────────────────────────────────────── */}
          <section className="stats-section">
            <p className="stats-section-title">Task Summary</p>
            <div className="stats-cards-grid">

              {/* Total Tasks */}
              <div className="stats-card">
                <span className="stats-card-icon">📋</span>
                <span className="stats-card-value accent-teal">{totalTasks}</span>
                <span className="stats-card-label">Total Tasks</span>
              </div>

              {/* Completed Tasks */}
              <div className="stats-card">
                <span className="stats-card-icon">✅</span>
                <span className="stats-card-value accent-green">{completedTasks}</span>
                <span className="stats-card-label">Completed</span>
              </div>

              {/* Pending Tasks */}
              <div className="stats-card">
                <span className="stats-card-icon">⏳</span>
                <span className="stats-card-value accent-amber">{pendingTasks}</span>
                <span className="stats-card-label">Pending</span>
              </div>

              {/* Completion % */}
              <div className="stats-card">
                <span className="stats-card-icon">📊</span>
                <span className="stats-card-value accent-violet">{completionPct}%</span>
                <span className="stats-card-label">Done Rate</span>
              </div>

            </div>
          </section>

          {/* ────────────────────────────────────────────────
              COMPLETION PROGRESS CARD
              Visual progress bar showing completion percentage
          ──────────────────────────────────────────────── */}
          <section className="stats-section">
            <p className="stats-section-title">Completion Progress</p>
            <div className="stats-completion-card">
              <div className="stats-completion-header">
                <span className="stats-completion-label">Tasks Completed</span>
                <span className="stats-completion-pct">{completionPct}%</span>
              </div>
              <p className="stats-completion-sub">
                {completedTasks} of {totalTasks} tasks finished
              </p>
              <div className="stats-completion-track">
                <div
                  className="stats-completion-fill"
                  style={{ width: `${completionPct}%` }}
                  role="progressbar"
                  aria-valuenow={completionPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${completionPct}% of tasks completed`}
                />
              </div>
            </div>
          </section>

          {/* ────────────────────────────────────────────────
              TASK BREAKDOWN — horizontal bar chart
              Shows completed vs pending as proportional bars
          ──────────────────────────────────────────────── */}
          <section className="stats-section">
            <p className="stats-section-title">Task Breakdown</p>
            <div className="stats-chart-card">
              <div className="stats-chart-row">

                {/* Completed bar */}
                <div className="stats-chart-item">
                  <div className="stats-chart-item-header">
                    <span className="stats-chart-item-label">Completed</span>
                    <span className="stats-chart-item-count">{completedTasks}</span>
                  </div>
                  <div className="stats-bar-track">
                    <div
                      className="stats-bar-fill fill-green"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>

                {/* Pending bar */}
                <div className="stats-chart-item">
                  <div className="stats-chart-item-header">
                    <span className="stats-chart-item-label">Pending</span>
                    <span className="stats-chart-item-count">{pendingTasks}</span>
                  </div>
                  <div className="stats-bar-track">
                    <div
                      className="stats-bar-fill fill-amber"
                      style={{
                        width: `${totalTasks === 0 ? 0 : Math.round((pendingTasks / totalTasks) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Total bar — always full width for reference */}
                <div className="stats-chart-item">
                  <div className="stats-chart-item-header">
                    <span className="stats-chart-item-label">Total</span>
                    <span className="stats-chart-item-count">{totalTasks}</span>
                  </div>
                  <div className="stats-bar-track">
                    <div
                      className="stats-bar-fill fill-teal"
                      style={{ width: totalTasks === 0 ? "0%" : "100%" }}
                    />
                  </div>
                </div>

              </div>
            </div>
          </section>

          {/* ────────────────────────────────────────────────
              FOCUS SESSIONS
              Values come from users/{uid}/focusSessions
          ──────────────────────────────────────────────── */}
          <section className="stats-section">
            <p className="stats-section-title">Focus Sessions</p>
            <div className="stats-focus-row">

              {/* Total sessions */}
              <div className="stats-focus-card">
                <span className="stats-focus-icon">⏱</span>
                <span className="stats-focus-value">{totalSessions}</span>
                <span className="stats-focus-label">Sessions</span>
              </div>

              {/* Total focus minutes */}
              <div className="stats-focus-card">
                <span className="stats-focus-icon">🧠</span>
                <span className="stats-focus-value">{totalFocusMinutes}</span>
                <span className="stats-focus-label">Minutes</span>
              </div>

            </div>
          </section>

          {/* ────────────────────────────────────────────────
              XP & LEVEL
              XP comes from users/{uid}.xp
              Level is calculated from XP — never stored
          ──────────────────────────────────────────────── */}
          <section className="stats-section">
            <p className="stats-section-title">XP &amp; Level</p>
            <div className="stats-xp-card">

              <div className="stats-xp-header">
                <span className="stats-xp-title">Level {level} Gardener</span>
                <div className="stats-level-badge" aria-label={`Level ${level}`}>
                  {level}
                </div>
              </div>

              <div className="stats-xp-row">
                <span className="stats-xp-value">{xp.toLocaleString()}</span>
                <span className="stats-xp-unit">XP</span>
              </div>

              {/* XP progress bar within the current level band */}
              <div className="stats-xp-bar-track">
                <div
                  className="stats-xp-bar-fill"
                  style={{ width: `${xpPct}%` }}
                  role="progressbar"
                  aria-valuenow={xp}
                  aria-valuemin={getXpThresholds(level).floor}
                  aria-valuemax={nextLevelXp ?? xp}
                  aria-label={`${xp} XP — Level ${level}`}
                />
              </div>

              <span className="stats-xp-next-level">
                {level < 5
                  ? `${nextLevelXp - xp} XP to Level ${level + 1}`
                  : "Max level reached 🎉"}
              </span>

            </div>
          </section>

        </>
      )}

      {/* ── Bottom Navigation ── */}
      <nav className="stats-bottom-nav">
        <button className="stats-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="stats-nav-icon">🏠</span>
          <span className="stats-nav-label">Home</span>
        </button>
        <button className="stats-nav-item" onClick={() => navigate("/tasks")}>
          <span className="stats-nav-icon">✅</span>
          <span className="stats-nav-label">Tasks</span>
        </button>
        <button className="stats-nav-item" onClick={() => navigate("/focus")}>
          <span className="stats-nav-icon">⏱</span>
          <span className="stats-nav-label">Focus</span>
        </button>
        <button className="stats-nav-item" onClick={() => navigate("/rewards")}>
          <span className="stats-nav-icon">🎁</span>
          <span className="stats-nav-label">Rewards</span>
        </button>
        <button className="stats-nav-item active" aria-current="page">
          <span className="stats-nav-icon">📊</span>
          <span className="stats-nav-label">Stats</span>
        </button>
      </nav>

    </div>
  );
}

export default Statistics;
