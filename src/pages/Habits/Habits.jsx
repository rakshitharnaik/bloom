import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Habits.css";

/* ── Category → emoji icon map ── */
const CATEGORY_ICON = {
  Health:   "💧",
  Study:    "📖",
  Fitness:  "🏃",
  Personal: "🧘",
  Work:     "💻",
};

/* ── Category → color class map ── */
const CATEGORY_COLOR = {
  Health:   "blue",
  Study:    "purple",
  Fitness:  "green",
  Personal: "purple",
  Work:     "teal",
};

const WEEKLY_BARS = [
  { day: "M", pct: 78 },
  { day: "T", pct: 88 },
  { day: "W", pct: 55 },
  { day: "T", pct: 95 },
  { day: "F", pct: 72, active: true },
  { day: "S", pct: 35 },
  { day: "S", pct: 48 },
];

/* ── Default form state ── */
const DEFAULT_FORM = {
  name:      "",
  frequency: "Daily",
  goal:      "",
  category:  "Health",
};

/* ── Helper: ring progress circle ── */
function RingProgress({ pct, color, completed }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dash = completed ? circ : (pct / 100) * circ;
  return (
    <svg className="habit-ring-svg" width="60" height="60" viewBox="0 0 60 60" aria-hidden="true">
      {/* Track */}
      <circle cx="30" cy="30" r={r} fill="none" stroke="#e8f0f0" strokeWidth="5" />
      {/* Fill */}
      <circle
        cx="30"
        cy="30"
        r={r}
        fill="none"
        stroke={
          completed
            ? "#59c89b"
            : color === "blue"
            ? "#59c89b"
            : color === "green"
            ? "#59c89b"
            : color === "purple"
            ? "#a89bff"
            : color === "teal"
            ? "#2e6b58"
            : color === "indigo"
            ? "#7a9fdb"
            : "#59c89b"
        }
        strokeWidth="5"
        strokeDasharray={`${dash} ${circ}`}
        strokeDashoffset={circ / 4}
        strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.4s ease" }}
      />
    </svg>
  );
}

function Habits() {
  const navigate = useNavigate();

  /* ── State ── */
  const [habits, setHabits]         = useState([]);
  const [loading, setLoading]       = useState(true);
  const [showPopup, setShowPopup]   = useState(false);
  const [form, setForm]             = useState(DEFAULT_FORM);
  const [formError, setFormError]   = useState("");
  const [saving, setSaving]         = useState(false);

  /* Static display values */
  const completionRate = 85;
  const dailyScore     = 92;
  const streak         = 7;

  /* ──────────────────────────────────────────
     loadHabits
     Fetches all documents from
     users/{uid}/habits and stores them in
     local state.
  ────────────────────────────────────────── */
  async function loadHabits() {
    const user = auth.currentUser;
    if (!user) return;

    setLoading(true);
    try {
      const habitsRef  = collection(db, "users", user.uid, "habits");
      const snapshot   = await getDocs(habitsRef);
      const loaded     = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setHabits(loaded);
    } catch (err) {
      console.error("Failed to load habits:", err);
    } finally {
      setLoading(false);
    }
  }

  /* Load habits on mount */
  useEffect(() => {
    loadHabits();
  }, []);

  /* ──────────────────────────────────────────
     handleSave
     Validates the form, then calls addDoc()
     to create a new document inside
     users/{uid}/habits with the fields:
       name, frequency, goal, category,
       completed, currentProgress, createdAt
     Closes the popup and reloads the list.
  ────────────────────────────────────────── */
  async function handleSave() {
    /* Validation */
    if (!form.name.trim()) {
      setFormError("Habit name cannot be empty.");
      return;
    }
    const goalNum = Number(form.goal);
    if (!form.goal || isNaN(goalNum) || goalNum <= 0) {
      setFormError("Goal must be greater than zero.");
      return;
    }

    const user = auth.currentUser;
    if (!user) return;

    setSaving(true);
    setFormError("");
    try {
      const habitsRef = collection(db, "users", user.uid, "habits");
      await addDoc(habitsRef, {
        name:            form.name.trim(),
        frequency:       form.frequency,
        goal:            goalNum,
        category:        form.category,
        completed:       false,
        currentProgress: 0,
        createdAt:       serverTimestamp(),
      });
      /* Close popup, reset form, refresh list */
      setShowPopup(false);
      setForm(DEFAULT_FORM);
      await loadHabits();
    } catch (err) {
      console.error("Failed to save habit:", err);
      setFormError("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  /* ──────────────────────────────────────────
     handleCancel
     Closes the popup and resets form state
     without saving.
  ────────────────────────────────────────── */
  function handleCancel() {
    setShowPopup(false);
    setForm(DEFAULT_FORM);
    setFormError("");
  }

  /* ──────────────────────────────────────────
     handleToggleComplete
     Toggles the `completed` field of a habit
     in Firestore using updateDoc(), then
     reloads the habit list to reflect the
     change immediately.
  ────────────────────────────────────────── */
  async function handleToggleComplete(habit) {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const habitDoc = doc(db, "users", user.uid, "habits", habit.id);
      await updateDoc(habitDoc, { completed: !habit.completed });
      await loadHabits();
    } catch (err) {
      console.error("Failed to update habit:", err);
    }
  }

  /* ──────────────────────────────────────────
     handleDelete
     Deletes a habit document from Firestore
     using deleteDoc(), then reloads the list.
     Only wired to a delete button if one
     already exists in the card UI.
  ────────────────────────────────────────── */
  async function handleDelete(habit) {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const habitDoc = doc(db, "users", user.uid, "habits", habit.id);
      await deleteDoc(habitDoc);
      await loadHabits();
    } catch (err) {
      console.error("Failed to delete habit:", err);
    }
  }

  /* ──────────────────────────────────────────
     handleFormChange
     Generic handler that updates a single
     field in the form state.
  ────────────────────────────────────────── */
  function handleFormChange(field, value) {
    setFormError("");
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  /* ── Derived values for rendering ── */
  const noHabits = !loading && habits.length === 0;

  return (
    <div className="habits-screen">

      {/* ── Top Bar ── */}
      <header className="habits-topbar">
        <div className="habits-topbar-left">
          <button className="habits-menu-btn" aria-label="Open menu">
            <span className="habits-menu-line"></span>
            <span className="habits-menu-line"></span>
            <span className="habits-menu-line"></span>
          </button>
          <span className="habits-logo-text">Bloom</span>
        </div>
        <div className="habits-score-badge">
          <span className="habits-score-num">{dailyScore}</span>
          <span className="habits-score-label">DAILY SCORE</span>
        </div>
      </header>

      {/* ── Greeting ── */}
      <section className="habits-greeting">
        <h2 className="habits-greeting-title">
          You're doing great,<br />Alex.
        </h2>
        <p className="habits-greeting-sub">Your digital garden is flourishing today.</p>
      </section>

      {/* ── Completion Rate Card ── */}
      <section className="habits-completion-card">
        <div className="habits-completion-header">
          <span className="habits-completion-icon-box">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <rect x="1" y="1" width="12" height="12" rx="3" stroke="#667085" strokeWidth="1.5" />
              <path d="M4 7l2 2 4-4" stroke="#667085" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="habits-completion-label">COMPLETION RATE</span>
        </div>
        <div className="habits-completion-body">
          <span className="habits-completion-pct">{completionRate}%</span>
          <span className="habits-completion-delta">+12% vs last week</span>
        </div>
        <p className="habits-completion-copy">
          You're crushing your goals! 12 tasks<br />completed so far.
        </p>
        <div className="habits-completion-tags">
          <span className="habits-tag outline">Target: 90%</span>
          <span className="habits-tag plain">Top: Coding</span>
        </div>
      </section>

      {/* ── Streak Card ── */}
      <section className="habits-streak-card">
        <div className="habits-streak-inner">
          <span className="habits-streak-flame" aria-label="flame">🔥</span>
          <span className="habits-streak-num">{streak}</span>
          <span className="habits-streak-title">DAY STREAK</span>
          <span className="habits-streak-best">Best: 14 Days</span>
        </div>
      </section>

      {/* ── Today's Progress ── */}
      <section className="habits-section">
        <div className="habits-section-header">
          <h3 className="habits-section-title">Today's Progress</h3>
          <button className="habits-manage-btn">Manage Habits ›</button>
        </div>

        {loading && (
          <p style={{ textAlign: "center", color: "#98a2b3", fontSize: "13px", padding: "20px 0" }}>
            Loading habits...
          </p>
        )}

        {noHabits && (
          <p style={{ textAlign: "center", color: "#98a2b3", fontSize: "13px", padding: "20px 0" }}>
            No habits yet. Tap + to create your first habit.
          </p>
        )}

        {!loading && habits.length > 0 && (
          <div className="habits-grid">
            {habits.map((habit) => {
              const icon  = CATEGORY_ICON[habit.category]  || "⭐";
              const color = CATEGORY_COLOR[habit.category] || "blue";
              const pct   = habit.completed
                ? 100
                : habit.goal > 0
                ? Math.min(Math.round((habit.currentProgress / habit.goal) * 100), 100)
                : 0;

              return (
                <div
                  className={`habits-habit-card habits-color-${color}`}
                  key={habit.id}
                  style={{ cursor: "pointer" }}
                  onClick={() => handleToggleComplete(habit)}
                  role="button"
                  aria-label={`Mark ${habit.name} as ${habit.completed ? "incomplete" : "complete"}`}
                  title="Tap to toggle completion"
                >
                  <div className="habits-ring-wrap">
                    <RingProgress pct={pct} color={color} completed={habit.completed} />
                    <span className="habits-ring-icon" aria-hidden="true">{icon}</span>
                  </div>
                  <span className="habits-habit-name">{habit.name}</span>
                  {habit.completed ? (
                    <span className="habits-habit-status completed">Completed!</span>
                  ) : (
                    <span className="habits-habit-status">
                      {habit.currentProgress}/{habit.goal} ({habit.frequency})
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Weekly Trends ── */}
      <section className="habits-section">
        <div className="habits-trends-card">
          <div className="habits-trends-header">
            <h3 className="habits-section-title">Weekly Trends</h3>
            <button className="habits-trends-more" aria-label="More options">
              <span className="habits-dot"></span>
              <span className="habits-dot"></span>
              <span className="habits-dot"></span>
            </button>
          </div>
          <p className="habits-trends-sub">
            Your consistency is improving by<br />8% daily.
          </p>
          <div className="habits-legend-row">
            <span className="habits-legend-dot"></span>
            <span className="habits-legend-label">Completion</span>
          </div>
          <div className="habits-bar-chart">
            {WEEKLY_BARS.map((bar, i) => (
              <div className="habits-bar-col" key={i}>
                <div className="habits-bar-track">
                  <div
                    className={`habits-bar-fill${bar.active ? " active" : ""}`}
                    style={{ height: `${bar.pct}%` }}
                  ></div>
                </div>
                <span className={`habits-bar-label${bar.active ? " active" : ""}`}>
                  {bar.day}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Motivational Footer Card ── */}
      <section className="habits-motive-card">
        <p className="habits-motive-title">Focus on small wins today.</p>
        <p className="habits-motive-body">
          Each tiny habit is a seed for your<br />future self. Keep nurturing your<br />garden.
        </p>
      </section>

      {/* ── Explore Journal CTA ── */}
      <div className="habits-explore-row">
        <button className="habits-explore-btn">Explore Journal</button>
      </div>

      {/* ── FAB: Add Habit ── */}
      <button
        onClick={() => setShowPopup(true)}
        style={{
          position:     "fixed",
          bottom:       "90px",
          right:        "calc(50% - 175px)",
          width:        "52px",
          height:       "52px",
          borderRadius: "50%",
          background:   "#59c89b",
          border:       "none",
          color:        "#ffffff",
          fontSize:     "28px",
          lineHeight:   "1",
          cursor:       "pointer",
          boxShadow:    "0 4px 16px rgba(89,200,155,0.45)",
          zIndex:       150,
          display:      "flex",
          alignItems:   "center",
          justifyContent: "center",
        }}
        aria-label="Add new habit"
      >
        +
      </button>

      {/* ── Add Habit Popup ── */}
      {showPopup && (
        <div
          style={{
            position:        "fixed",
            inset:           0,
            background:      "rgba(37,55,70,0.45)",
            zIndex:          300,
            display:         "flex",
            alignItems:      "center",
            justifyContent:  "center",
            padding:         "20px",
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Add Habit"
        >
          <div
            style={{
              background:   "#ffffff",
              borderRadius: "24px",
              padding:      "28px 24px 24px",
              width:        "100%",
              maxWidth:     "340px",
              boxShadow:    "0 8px 32px rgba(0,0,0,0.18)",
            }}
          >
            <h3
              style={{
                fontSize:     "17px",
                fontWeight:   "800",
                color:        "#253746",
                marginBottom: "20px",
                textAlign:    "center",
              }}
            >
              New Habit
            </h3>

            {/* Habit Name */}
            <label
              style={{
                display:      "block",
                fontSize:     "12px",
                fontWeight:   "700",
                color:        "#667085",
                marginBottom: "5px",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
              }}
            >
              Habit Name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => handleFormChange("name", e.target.value)}
              placeholder="e.g. Drink Water"
              style={{
                width:        "100%",
                padding:      "11px 14px",
                borderRadius: "12px",
                border:       "1.5px solid #e0e7ef",
                fontSize:     "14px",
                color:        "#253746",
                marginBottom: "14px",
                outline:      "none",
                fontFamily:   "inherit",
              }}
            />

            {/* Frequency */}
            <label
              style={{
                display:      "block",
                fontSize:     "12px",
                fontWeight:   "700",
                color:        "#667085",
                marginBottom: "5px",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
              }}
            >
              Frequency
            </label>
            <select
              value={form.frequency}
              onChange={(e) => handleFormChange("frequency", e.target.value)}
              style={{
                width:        "100%",
                padding:      "11px 14px",
                borderRadius: "12px",
                border:       "1.5px solid #e0e7ef",
                fontSize:     "14px",
                color:        "#253746",
                marginBottom: "14px",
                outline:      "none",
                fontFamily:   "inherit",
                background:   "#ffffff",
                cursor:       "pointer",
              }}
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
            </select>

            {/* Goal */}
            <label
              style={{
                display:      "block",
                fontSize:     "12px",
                fontWeight:   "700",
                color:        "#667085",
                marginBottom: "5px",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
              }}
            >
              Goal
            </label>
            <input
              type="number"
              value={form.goal}
              onChange={(e) => handleFormChange("goal", e.target.value)}
              placeholder="e.g. 8"
              min="1"
              style={{
                width:        "100%",
                padding:      "11px 14px",
                borderRadius: "12px",
                border:       "1.5px solid #e0e7ef",
                fontSize:     "14px",
                color:        "#253746",
                marginBottom: "14px",
                outline:      "none",
                fontFamily:   "inherit",
              }}
            />

            {/* Category */}
            <label
              style={{
                display:      "block",
                fontSize:     "12px",
                fontWeight:   "700",
                color:        "#667085",
                marginBottom: "5px",
                letterSpacing: "0.5px",
                textTransform: "uppercase",
              }}
            >
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) => handleFormChange("category", e.target.value)}
              style={{
                width:        "100%",
                padding:      "11px 14px",
                borderRadius: "12px",
                border:       "1.5px solid #e0e7ef",
                fontSize:     "14px",
                color:        "#253746",
                marginBottom: "18px",
                outline:      "none",
                fontFamily:   "inherit",
                background:   "#ffffff",
                cursor:       "pointer",
              }}
            >
              <option value="Health">Health</option>
              <option value="Study">Study</option>
              <option value="Fitness">Fitness</option>
              <option value="Personal">Personal</option>
              <option value="Work">Work</option>
            </select>

            {/* Validation error */}
            {formError && (
              <p
                style={{
                  fontSize:     "12.5px",
                  color:        "#e05c5c",
                  marginBottom: "12px",
                  fontWeight:   "600",
                  textAlign:    "center",
                }}
              >
                {formError}
              </p>
            )}

            {/* Buttons */}
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={handleCancel}
                style={{
                  flex:         1,
                  padding:      "13px",
                  borderRadius: "50px",
                  border:       "1.5px solid #d1d9e0",
                  background:   "transparent",
                  fontSize:     "14px",
                  fontWeight:   "700",
                  color:        "#667085",
                  cursor:       "pointer",
                  fontFamily:   "inherit",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                style={{
                  flex:         1,
                  padding:      "13px",
                  borderRadius: "50px",
                  border:       "none",
                  background:   saving ? "#a8d8c6" : "#59c89b",
                  fontSize:     "14px",
                  fontWeight:   "700",
                  color:        "#ffffff",
                  cursor:       saving ? "not-allowed" : "pointer",
                  fontFamily:   "inherit",
                  transition:   "background 0.2s",
                }}
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Bottom Navigation ── */}
      <nav className="habits-bottom-nav">
        <button className="habits-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="habits-nav-icon">🏠</span>
          <span className="habits-nav-label">HOME</span>
        </button>
        <button className="habits-nav-item active">
          <span className="habits-nav-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="12" cy="12" r="11" fill="#2e6b58" />
              <path d="M7.5 12.5l3 3 6-6" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="habits-nav-label active-label">TASKS</span>
        </button>
        <button className="habits-nav-item" onClick={() => navigate("/focus")}>
          <span className="habits-nav-icon">⏱</span>
          <span className="habits-nav-label">FOCUS</span>
        </button>
        <button className="habits-nav-item" onClick={() => navigate("/rewards")}>
          <span className="habits-nav-icon">🎁</span>
          <span className="habits-nav-label">REWARDS</span>
        </button>
        <button className="habits-nav-item" onClick={() => navigate("/profile")}>
          <span className="habits-nav-icon">👤</span>
          <span className="habits-nav-label">PROFILE</span>
        </button>
      </nav>

    </div>
  );
}

export default Habits;
