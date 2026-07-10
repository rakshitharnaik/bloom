import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { collection, addDoc, getDocs, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Focus.css";

/* ── Session length in seconds (25 min) ── */
const SESSION_SECS = 25 * 60;

/* ── XP awarded per completed session ── */
const XP_PER_SESSION = 50;

/* ── Helper: zero-pad ── */
function pad(n) {
  return String(n).padStart(2, "0");
}

function Focus() {
  const navigate = useNavigate();

  /* Timer state */
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECS);
  const [running, setRunning]         = useState(false);
  const intervalRef                   = useRef(null);



  /* ── Focus session stats from Firestore ── */
  const [totalSessions,     setTotalSessions]     = useState(0);
  const [totalFocusMinutes, setTotalFocusMinutes] = useState(0);

  /* ── First pending task from Firestore (null = none) ── */
  const [pendingTask, setPendingTask] = useState(null);

  /* Daily goal: 4 hours = 240 minutes */
  const hoursGoal   = 4;
  const minutesGoal = hoursGoal * 60;

  /* Derived display values */
  const hoursProgress = +(totalFocusMinutes / 60).toFixed(1);
  const progressPct   = Math.min(100, Math.round((totalFocusMinutes / minutesGoal) * 100));

  /* ─────────────────────────────────────────────
     loadFocusSessions
     Reads users/{uid}/focusSessions once on mount.
     Sums the `duration` field (stored in seconds)
     to derive total minutes, and counts docs for
     total sessions.
  ───────────────────────────────────────────── */
  useEffect(() => {
    loadFocusSessions();
    loadPendingTask();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadFocusSessions() {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const snap = await getDocs(collection(db, "users", user.uid, "focusSessions"));
      const totalSecs = snap.docs.reduce(
        (acc, d) => acc + (d.data().duration ?? 0),
        0
      );
      setTotalSessions(snap.docs.length);
      setTotalFocusMinutes(Math.round(totalSecs / 60));
    } catch (err) {
      console.error("Failed to load focus sessions:", err);
    }
  }

  /* ─────────────────────────────────────────────
     loadPendingTask
     Reads users/{uid}/tasks once on mount.
     Finds the first document where completed !== true
     and stores it in pendingTask so the "Focusing On"
     card can display it.  Sets null when there are no
     pending tasks (the card shows a fallback message).
  ───────────────────────────────────────────── */
  async function loadPendingTask() {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const snap = await getDocs(collection(db, "users", user.uid, "tasks"));
      const first = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .find((t) => t.completed !== true) ?? null;
      setPendingTask(first);
    } catch (err) {
      console.error("Failed to load pending task:", err);
    }
  }

  /* ─────────────────────────────────────────────
     saveSession
     Writes a completed focus session document to
     Firestore at: users/{uid}/focusSessions
     Fields saved:
       duration    – session length in seconds (number)
       completedAt – server-side timestamp via serverTimestamp()
       xpEarned    – XP awarded for this session (number)
  ───────────────────────────────────────────── */
  const saveSession = async () => {
    const user = auth.currentUser;
    if (!user) return; // no authenticated user – skip silently

    try {
      const sessionsRef = collection(db, "users", user.uid, "focusSessions");
      await addDoc(sessionsRef, {
        duration:    SESSION_SECS,
        completedAt: serverTimestamp(),
        xpEarned:    XP_PER_SESSION,
      });
    } catch (err) {
      console.error("Failed to save focus session:", err);
    }
  };

  /* ─────────────────────────────────────────────
     Timer effect
     Runs a 1-second interval whenever `running`
     is true.  When the countdown reaches zero it:
       1. Clears the interval
       2. Sets running → false
       3. Calls handleTimerComplete (alert + save)
  ───────────────────────────────────────────── */
  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current);
            setRunning(false);
            handleTimerComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ─────────────────────────────────────────────
     handleTimerComplete
     Called automatically when the countdown hits
     zero.  Alerts the user, persists the session
     to Firestore, then resets the timer and
     refreshes the session stats.
  ───────────────────────────────────────────── */
  const handleTimerComplete = async () => {
    alert("Focus session completed!");
    await saveSession();
    await loadFocusSessions();
    setSecondsLeft(SESSION_SECS);
  };

  /* ─────────────────────────────────────────────
     handlePlayPause
     Toggles the timer between running and paused.
     • If stopped  → starts the countdown
     • If running  → pauses (interval is cleared
       inside the effect when running becomes false)
  ───────────────────────────────────────────── */
  const handlePlayPause = () => setRunning((r) => !r);

  /* ─────────────────────────────────────────────
     handleReset
     Stops the timer and restores the full 25-min
     countdown without saving anything to Firestore.
  ───────────────────────────────────────────── */
  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(SESSION_SECS);
  };

  /* ─────────────────────────────────────────────
     handleSkip
     Same behaviour as reset: stops the timer and
     restores the full 25-min countdown.
  ───────────────────────────────────────────── */
  const handleSkip = () => {
    setRunning(false);
    setSecondsLeft(SESSION_SECS);
  };


  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  /* ── Ring circumference for timer ── */
  const RADIUS    = 100;
  const CIRC      = 2 * Math.PI * RADIUS;
  const dashFill  = ((SESSION_SECS - secondsLeft) / SESSION_SECS) * CIRC;
  const dashEmpty = CIRC - dashFill;

  return (
    <div className="focus-screen">

      {/* ── Top Bar ── */}
      <header className="focus-topbar">
        <div className="focus-topbar-left">
          <span className="focus-logo-text">Bloom</span>
        </div>
        <div className="focus-topbar-leaf" aria-hidden="true">🌿</div>
      </header>

      {/* ── Timer Ring ── */}
      <section className="focus-timer-section">
        <div className="focus-ring-wrap">
          <svg
            className="focus-ring-svg"
            viewBox="0 0 240 240"
            width="240"
            height="240"
            aria-label={`Focus timer: ${pad(mins)}:${pad(secs)} remaining`}
          >
            {/* Track */}
            <circle
              cx="120"
              cy="120"
              r={RADIUS}
              fill="none"
              stroke="#e8f0f0"
              strokeWidth="10"
            />
            {/* Progress arc */}
            <circle
              cx="120"
              cy="120"
              r={RADIUS}
              fill="none"
              stroke="#2e6b58"
              strokeWidth="10"
              strokeDasharray={`${dashFill} ${dashEmpty}`}
              strokeDashoffset={CIRC / 4}
              strokeLinecap="round"
              style={{ transition: "stroke-dasharray 0.6s ease" }}
            />
          </svg>

          {/* Time label inside ring */}
          <div className="focus-ring-label">
            <span className="focus-time-display">{pad(mins)}:{pad(secs)}</span>
            <span className="focus-session-label">FOCUS SESSION</span>
          </div>
        </div>

        {/* Controls */}
        <div className="focus-controls">
          <button
            className="focus-ctrl-btn secondary"
            onClick={handleReset}
            aria-label="Reset timer"
          >
            {/* Refresh icon */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M1 4v6h6" stroke="#667085" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M3.51 15a9 9 0 1 0 .49-4" stroke="#667085" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          <button
            className="focus-ctrl-btn primary"
            onClick={handlePlayPause}
            aria-label={running ? "Pause timer" : "Start timer"}
          >
            {running ? (
              /* Pause icon */
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16" rx="1" fill="#ffffff"/>
                <rect x="14" y="4" width="4" height="16" rx="1" fill="#ffffff"/>
              </svg>
            ) : (
              /* Play icon */
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M5 3l14 9-14 9V3z" fill="#ffffff"/>
              </svg>
            )}
          </button>

          <button
            className="focus-ctrl-btn secondary"
            onClick={handleSkip}
            aria-label="Skip session"
          >
            {/* Skip-forward icon */}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M5 4l10 8-10 8V4z" fill="#667085"/>
              <rect x="19" y="4" width="2" height="16" rx="1" fill="#667085"/>
            </svg>
          </button>
        </div>
      </section>

      {/* ── Daily Focus Progress ── */}
      <section className="focus-daily-card">
        <div className="focus-daily-header">
          <span className="focus-daily-title">Daily Focus</span>
          <span className="focus-goal-pill">Goal: {hoursGoal}h</span>
        </div>
        <div className="focus-daily-stats">
          <div className="focus-stat-block">
            <span className="focus-stat-key">PROGRESS</span>
            <div className="focus-stat-value-row">
              <span className="focus-stat-value-big">{hoursProgress}</span>
              <span className="focus-stat-value-unit">/ {hoursGoal} hours</span>
            </div>
          </div>
          <div className="focus-stat-block right">
            <span className="focus-stat-key">SESSIONS</span>
            <div className="focus-stat-value-row">
              <span className="focus-stat-value-big sessions">{totalSessions}</span>
              <span className="focus-stat-value-unit">Done</span>
            </div>
          </div>
        </div>
        <div className="focus-progress-track">
          <div
            className="focus-progress-fill"
            style={{ width: `${progressPct}%` }}
          ></div>
        </div>
      </section>

      {/* ── Focusing On ── */}
      <section className="focus-focusing-card">
        <div className="focus-focusing-header">
          <span className="focus-focusing-label">Focusing On</span>
          {pendingTask && (
            <span className="focus-subject-pill">{pendingTask.category ?? "Task"}</span>
          )}
        </div>

        {pendingTask ? (
          <div className="focus-task-item">
            <div className="focus-task-icon-wrap" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="4" y="3" width="16" height="18" rx="3" stroke="#a89bff" strokeWidth="1.8"/>
                <path d="M8 8h8M8 12h6M8 16h4" stroke="#a89bff" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </div>
            <div className="focus-task-info">
              <span className="focus-task-name">{pendingTask.title}</span>
              <span className="focus-task-due">{pendingTask.dueLabel ?? "No due date"}</span>
            </div>
            <button className="focus-task-arrow" aria-label="View task details">›</button>
          </div>
        ) : (
          <div className="focus-task-item">
            <div className="focus-task-icon-wrap" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="4" y="3" width="16" height="18" rx="3" stroke="#a89bff" strokeWidth="1.8"/>
                <path d="M8 8h8M8 12h6M8 16h4" stroke="#a89bff" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </div>
            <div className="focus-task-info">
              <span className="focus-task-name">No pending tasks.</span>
            </div>
          </div>
        )}
      </section>

      {/* ── Bottom Navigation ── */}
      <nav className="focus-bottom-nav">
        <button className="focus-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="focus-nav-icon">🏠</span>
          <span className="focus-nav-label">HOME</span>
        </button>
        <button className="focus-nav-item" onClick={() => navigate("/tasks")}>
          <span className="focus-nav-icon">✅</span>
          <span className="focus-nav-label">TASKS</span>
        </button>
        <button className="focus-nav-item active" aria-current="page">
          <span className="focus-nav-active-bubble">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#2e6b58"/>
              <circle cx="12" cy="12" r="4" fill="#ffffff"/>
            </svg>
          </span>
          <span className="focus-nav-label active-label">FOCUS</span>
        </button>
        <button className="focus-nav-item" onClick={() => navigate("/rewards")}>
          <span className="focus-nav-icon">🎁</span>
          <span className="focus-nav-label">REWARDS</span>
        </button>
        <button className="focus-nav-item" onClick={() => navigate("/profile")}>
          <span className="focus-nav-icon">👤</span>
          <span className="focus-nav-label">PROFILE</span>
        </button>
      </nav>

    </div>
  );
}

export default Focus;
