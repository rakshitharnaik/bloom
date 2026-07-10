import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  orderBy,
} from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Dashboard.css";

// ── Build the dueLabel string for today using the same format Tasks.jsx uses ──
function getTodayDueLabel() {
  const now = new Date();
  const day = now.getDate();
  const monthShort = now.toLocaleString("default", { month: "short" });
  const year = now.getFullYear();
  return `${day} ${monthShort} ${year}`;
}

// ── Calculate level from XP ──
function getLevel(xp) {
  if (xp >= 1000) return 5;
  if (xp >= 500)  return 4;
  if (xp >= 250)  return 3;
  if (xp >= 100)  return 2;
  return 1;
}

// ── Derive a display name from the Firebase user ──
function getDisplayName(user) {
  if (!user) return "";
  if (user.displayName) return user.displayName;
  return user.email.split("@")[0];
}

// ── Mood metadata ──
const MOOD_META = {
  awful: { emoji: "😫", label: "Awful" },
  sad:   { emoji: "😔", label: "Sad" },
  meh:   { emoji: "😐", label: "Meh" },
  good:  { emoji: "😊", label: "Good" },
};

// ── Mood → bar height (0-100) ──
const MOOD_HEIGHT = { awful: 20, sad: 40, meh: 55, good: 85 };

// ── Mood-based recommendations ──
const RECOMMENDATIONS = {
  awful: { title: "Wellness",       desc: "Take a short walk and drink some water." },
  sad:   { title: "Box Breathing",  desc: "Practice the 4-4-4-4 breathing technique for 2 minutes." },
  meh:   { title: "Take a Break",   desc: "Take a 10 minute break and stretch." },
  good:  { title: "Keep Going",     desc: "You're doing great. Keep your momentum going." },
};

function Dashboard() {
  const navigate = useNavigate();

  // ── XP state ──
  const [xp, setXp]               = useState(0);
  const [loadingXp, setLoadingXp] = useState(true);

  // ── Task state ──
  const [tasks, setTasks]               = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);

  // ── Mood state ──
  const [todayMood, setTodayMood]       = useState(null);   // { mood, tags } or null
  const [weeklyBars, setWeeklyBars]     = useState(
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
      day,
      height: 0,
      active: false,
      label:  "",
    }))
  );
  const [loadingMood, setLoadingMood]   = useState(true);

  // ── Authenticated user ──
  const user        = auth.currentUser;
  const displayName = getDisplayName(user);

  // ── Load everything on mount ──
  useEffect(() => {
    loadTasks();
    loadXp();
    loadMoods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Fetch the user's XP from users/{uid} ──
  async function loadXp() {
    try {
      setLoadingXp(true);
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      // getDoc: reads a single document by reference
      const userSnap = await getDoc(doc(db, "users", uid));
      const storedXp = userSnap.exists() ? (userSnap.data().xp ?? 0) : 0;
      setXp(storedXp);
    } catch (err) {
      console.error("Failed to load XP:", err);
    } finally {
      setLoadingXp(false);
    }
  }

  // ── Fetch all tasks for the authenticated user from users/{uid}/tasks ──
  async function loadTasks() {
    try {
      setLoadingTasks(true);
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      // getDocs: fetches all documents in the tasks sub-collection
      const snapshot = await getDocs(collection(db, "users", uid, "tasks"));
      setTasks(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error("Failed to load tasks:", err);
    } finally {
      setLoadingTasks(false);
    }
  }

  // ── Build an array of the last 7 calendar dates (oldest → newest) ──
  function getLast7Days() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      days.push(d);
    }
    return days;
  }

  // ── Load mood entries: today's mood + weekly bar chart data ──
  async function loadMoods() {
    try {
      setLoadingMood(true);
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      const moodsRef = collection(db, "users", uid, "moods");
      // getDocs with orderBy: fetches all mood documents sorted by createdAt asc
      // so later entries (for the same day) overwrite earlier ones in our map
      const q        = query(moodsRef, orderBy("createdAt", "asc"));
      const snapshot = await getDocs(q);

      // Build map: "YYYY-MM-DD" → { mood, tags }
      const dayMap = {};
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (!data.createdAt) return;
        const date = data.createdAt.toDate();
        const key  = date.toISOString().slice(0, 10);
        dayMap[key] = { mood: data.mood, tags: data.tags ?? [] };
      });

      // ── Today's mood ──
      const todayKey = new Date().toISOString().slice(0, 10);
      setTodayMood(dayMap[todayKey] ?? null);

      // ── Weekly bar chart ──
      const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const last7     = getLast7Days();

      const bars = last7.map((date) => {
        const key    = date.toISOString().slice(0, 10);
        const entry  = dayMap[key] ?? null;
        const height = entry ? (MOOD_HEIGHT[entry.mood] ?? 0) : 0;
        const label  = entry ? (MOOD_META[entry.mood]?.label ?? "") : "";
        return {
          day:    DAY_NAMES[date.getDay()],
          height,
          active: key === todayKey,
          label,
        };
      });

      setWeeklyBars(bars);
    } catch (err) {
      console.error("Failed to load moods:", err);
    } finally {
      setLoadingMood(false);
    }
  }

  // ── Derived task counts ──
  const totalTasks     = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const pendingTasks   = totalTasks - completedTasks;

  // ── Today's tasks ──
  const todayLabel = getTodayDueLabel();
  const todayTasks = tasks.filter((t) => t.dueLabel === todayLabel);

  // ── Recommendation based on today's saved mood (falls back to generic) ──
  const recommendation = todayMood
    ? (RECOMMENDATIONS[todayMood.mood] ?? RECOMMENDATIONS.good)
    : { title: "Log your mood", desc: "Log your mood to get a personalised recommendation." };

  return (
    <div className="dashboard">

      {/* ── Top Bar ── */}
      <header className="dashboard-topbar">
        <div className="topbar-logo">
          <div className="topbar-logo-icon">🌿</div>
          <span className="topbar-logo-text">Bloom</span>
        </div>
        <div className="topbar-right">
          <button
            className="avatar-circle"
            onClick={() => navigate("/profile")}
            aria-label="Go to profile"
          >
            {/* Show first letter of the authenticated user's display name */}
            <span>{displayName ? displayName[0].toUpperCase() : "?"}</span>
          </button>
        </div>
      </header>

      {/* ── Greeting ── */}
      <section className="greeting-section">
        <h2 className="greeting-title">
          Good Morning, {displayName || "there"} 🌸
        </h2>
        <p className="greeting-subtitle">Ready to grow your focus today?</p>
      </section>

      {/* ── Level + Streak ── */}
      <section className="stats-row">
        <div className="stat-card level-card">
          <div className="level-badge">{loadingXp ? "…" : getLevel(xp)}</div>
          <div className="stat-card-info">
            <span className="stat-label">LEVEL {loadingXp ? "…" : getLevel(xp)}</span>
            <span className="stat-xp">{loadingXp ? "…" : xp} XP</span>
            <div className="xp-bar-track">
              <div
                className="xp-bar-fill"
                style={{ width: `${loadingXp ? 0 : Math.min(100, xp % 100)}%` }}
              ></div>
            </div>
            <span className="stat-sublabel">to Lvl {loadingXp ? "…" : getLevel(xp) + 1}</span>
          </div>
        </div>

        <div className="stat-card streak-card">
          <div className="streak-flame">🔥</div>
          <div className="stat-card-info">
            <span className="stat-label">STREAK</span>
            <span className="stat-xp">Coming Soon</span>
          </div>
        </div>
      </section>

      {/* ── Motivational Quote ── */}
      <blockquote className="quote-card">
        <p>
          "A garden doesn't grow in a day. Each focused minute is a seed
          planted for your future self."
        </p>
      </blockquote>

      {/* ── Current Mission ── */}
      <section className="mission-card">
        <span className="mission-tag">CURRENT MISSION</span>
        <h2 className="mission-title">Deep Work Session</h2>
        <p className="mission-goal">
          <span className="mission-goal-icon">⏱</span> Goal: 4 hours of focus
        </p>
        <p className="mission-desc">
          Complete this mission to earn 200 XP and unlock the rare 'Golden
          Leaf' badge.
        </p>
        <button className="mission-btn" onClick={() => navigate("/focus")}>
          Start Mission
        </button>
      </section>

      {/* ── Task Summary Cards ── */}
      <section className="section-block">
        <h3 className="section-title">Task Summary</h3>
        <div className="stats-row" style={{ marginTop: 8 }}>
          <div className="stat-card" style={{ flex: 1, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 4 }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: "#2e6b58" }}>{totalTasks}</span>
            <span className="stat-label">TOTAL</span>
          </div>
          <div className="stat-card" style={{ flex: 1, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 4 }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: "#f59e0b" }}>{pendingTasks}</span>
            <span className="stat-label">PENDING</span>
          </div>
          <div className="stat-card" style={{ flex: 1, alignItems: "center", justifyContent: "center", textAlign: "center", gap: 4 }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: "#10b981" }}>{completedTasks}</span>
            <span className="stat-label">DONE</span>
          </div>
        </div>
      </section>

      {/* ── Today's Tasks ── */}
      <section className="section-block">
        <div className="section-header">
          <h3 className="section-title">Today's Tasks</h3>
          <button className="view-all-btn" onClick={() => navigate("/tasks")}>
            View All
          </button>
        </div>

        {loadingTasks ? (
          <p style={{ textAlign: "center", color: "#888", padding: "0.75rem 0", fontSize: 14 }}>
            Loading…
          </p>
        ) : todayTasks.length === 0 ? (
          <p style={{ textAlign: "center", color: "#aab4be", padding: "0.75rem 0", fontSize: 14 }}>
            No tasks due today.
          </p>
        ) : (
          <ul className="task-list">
            {todayTasks.map((task) => (
              <li key={task.id} className="task-item">
                <div
                  className={`task-check${task.completed ? " completed" : ""}`}
                  style={task.completed ? { background: "#2e6b58", borderColor: "#2e6b58" } : {}}
                ></div>
                <div className="task-details">
                  <span
                    className="task-name"
                    style={task.completed ? { textDecoration: "line-through", color: "#aab4be" } : {}}
                  >
                    {task.title}
                  </span>
                  <span className="task-time">📅 {task.dueLabel}</span>
                </div>
                {task.category && (
                  <span className={`task-tag ${task.categoryColor || ""}`}>
                    {task.category}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── Mood — Today's logged mood from Firestore ── */}
      <section className="section-block">
        <h3 className="section-title">Today's Mood</h3>

        {loadingMood ? (
          <p style={{ textAlign: "center", color: "#888", padding: "0.75rem 0", fontSize: 14 }}>
            Loading…
          </p>
        ) : todayMood ? (
          /* Mood was logged today — show it and the saved tags; clicking navigates to /mood */
          <div
            className="mood-grid"
            style={{ flexDirection: "column", alignItems: "flex-start", gap: "0.5rem" }}
          >
            {/* Mood pill — clickable, navigates to /mood */}
            <button
              className="mood-card"
              onClick={() => navigate("/mood")}
              aria-label="View or update today's mood"
              style={{ alignSelf: "flex-start" }}
            >
              <span className="mood-emoji">
                {MOOD_META[todayMood.mood]?.emoji ?? "😶"}
              </span>
              <span className="mood-label">
                {MOOD_META[todayMood.mood]?.label ?? todayMood.mood}
              </span>
            </button>

            {/* Emotion tags row */}
            {todayMood.tags && todayMood.tags.length > 0 && (
              <p style={{ margin: 0, fontSize: "0.85rem", color: "#5a6a72" }}>
                <span style={{ fontWeight: 600 }}>Feeling: </span>
                {todayMood.tags.join(" • ")}
              </p>
            )}
          </div>
        ) : (
          /* No mood logged today */
          <div>
            <p style={{ color: "#aab4be", fontSize: 14, marginBottom: "0.75rem" }}>
              No mood logged today.
            </p>
            {/* Keep the tap-to-log shortcut cards */}
            <div className="mood-grid">
              <button className="mood-card" onClick={() => navigate("/mood")}>
                <span className="mood-emoji">😊</span>
                <span className="mood-label">Joyful</span>
              </button>
              <button className="mood-card" onClick={() => navigate("/mood")}>
                <span className="mood-emoji">🧠</span>
                <span className="mood-label">Focused</span>
              </button>
              <button className="mood-card" onClick={() => navigate("/mood")}>
                <span className="mood-emoji">🧘</span>
                <span className="mood-label">Calm</span>
              </button>
              <button className="mood-card" onClick={() => navigate("/mood")}>
                <span className="mood-emoji">😴</span>
                <span className="mood-label">Tired</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ── Weekly Trends ── */}
      <section className="section-block">
        <div className="section-header">
          <h3 className="section-title">Weekly Trends</h3>
          <span style={{ fontSize: "0.8rem", color: "#aab4be" }}>Last 7 Days</span>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: "6px", height: "80px", padding: "0 4px" }}>
          {weeklyBars.map((item, idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: "4px",
                height: "100%",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: `${item.height}%`,
                  minHeight: item.height > 0 ? "4px" : "0",
                  borderRadius: "4px 4px 0 0",
                  backgroundColor: item.active ? "#2e6b58" : "#c8e6c9",
                  transition: "height 0.4s ease",
                }}
              ></div>
              <span style={{ fontSize: "0.65rem", color: item.active ? "#2e6b58" : "#aab4be", fontWeight: item.active ? 700 : 400 }}>
                {item.day}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Recommended for you ── */}
      <section className="section-block">
        <h3 className="section-title">Recommended for you</h3>
        <div
          className="mission-card"
          style={{ marginTop: "0.5rem" }}
        >
          <span className="mission-tag">WELLNESS</span>
          <h2 className="mission-title" style={{ fontSize: "1rem", marginTop: "0.4rem" }}>
            {recommendation.title}
          </h2>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.9rem", color: "#3d4f58", lineHeight: 1.5 }}>
            {recommendation.desc}
          </p>
        </div>
      </section>

      {/* ── Bottom Navigation ── */}
      <nav className="bottom-nav" aria-label="Main navigation">
        <button className="nav-item active" onClick={() => navigate("/dashboard")}>
          <span className="nav-icon">🏠</span>
          <span className="nav-label">HOME</span>
        </button>
        <button className="nav-item" onClick={() => navigate("/tasks")}>
          <span className="nav-icon">✅</span>
          <span className="nav-label">TASKS</span>
        </button>
        <button className="nav-item" onClick={() => navigate("/focus")}>
          <span className="nav-icon">⏱</span>
          <span className="nav-label">FOCUS</span>
        </button>
        <button className="nav-item" onClick={() => navigate("/rewards")}>
          <span className="nav-icon">🎁</span>
          <span className="nav-label">REWARDS</span>
        </button>
        <button className="nav-item" onClick={() => navigate("/profile")}>
          <span className="nav-icon">👤</span>
          <span className="nav-label">PROFILE</span>
        </button>
      </nav>

    </div>
  );
}

export default Dashboard;
