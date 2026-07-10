import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, addDoc, getDocs, serverTimestamp, query, orderBy } from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Mood.css";
import sprout from "../../assets/images/sprout.png";

/* ── Mood options ── */
const MOODS = [
  { id: "awful",  emoji: "😫", label: "Awful" },
  { id: "sad",    emoji: "😔", label: "Sad" },
  { id: "meh",    emoji: "😐", label: "Meh" },
  { id: "good",   emoji: "😊", label: "Good" },
];

/* ── Emotion tag options ── */
const EMOTION_TAGS = [
  "Calm",
  "Stressed",
  "Productive",
  "Inspired",
  "Tired",
  "Focused",
];

/* ── Mood → bar height mapping (0-100) ── */
const MOOD_HEIGHT = { awful: 20, sad: 40, meh: 55, good: 85 };

/* ── Mood-based recommendations ── */
const RECOMMENDATIONS = {
  awful: {
    tag:  "WELLNESS",
    name: "Wellness",
    desc: "Take a short walk and drink some water.",
  },
  sad: {
    tag:  "MINDFULNESS",
    name: "Box Breathing",
    desc: "Practice the 4-4-4-4 breathing technique for 2 minutes.",
  },
  meh: {
    tag:  "WELLNESS",
    name: "Take a Break",
    desc: "Take a 10 minute break and stretch.",
  },
  good: {
    tag:  "MOTIVATION",
    name: "Keep Going",
    desc: "You're doing great. Keep your momentum going.",
  },
};

/* ── Derive a display name from the Firebase user ── */
function getDisplayName(user) {
  if (!user) return "";
  if (user.displayName) return user.displayName;
  return user.email.split("@")[0];
}

function Mood() {
  const navigate = useNavigate();
  const [selectedMood, setSelectedMood] = useState("good");
  const [journalText, setJournalText]   = useState("");
  const [selectedTags, setSelectedTags] = useState(["Calm"]);
  const [saving, setSaving]             = useState(false);
  const [savedMsg, setSavedMsg]         = useState(false);

  /* ── Weekly bar data loaded from Firestore ── */
  const [weeklyBars, setWeeklyBars] = useState(
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({
      day,
      height: 0,
      active: false,
      label:  "",
    }))
  );

  /* ── Authenticated user ── */
  const user = auth.currentUser;
  const displayName = getDisplayName(user);

  /* ── Load last 7 days of mood entries on mount ── */
  useEffect(() => {
    loadWeeklyMoods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Build an array of the last 7 calendar dates (oldest → newest) ── */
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

  /* ── Fetch mood documents and map them to the 7-day bar chart ── */
  async function loadWeeklyMoods() {
    try {
      if (!user) return;
      const moodsRef = collection(db, "users", user.uid, "moods");
      // orderBy createdAt so we can pick the latest entry per day
      const q = query(moodsRef, orderBy("createdAt", "asc"));
      const snapshot = await getDocs(q);

      /* Build a map: "YYYY-MM-DD" → latest mood id for that day */
      const dayMap = {};
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (!data.createdAt) return;
        const date = data.createdAt.toDate();
        const key = date.toISOString().slice(0, 10); // "YYYY-MM-DD"
        dayMap[key] = data.mood; // later entries overwrite earlier ones
      });

      const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const last7 = getLast7Days();
      const todayKey = last7[6].toISOString().slice(0, 10);

      const bars = last7.map((date) => {
        const key   = date.toISOString().slice(0, 10);
        const mood  = dayMap[key] || null;
        const height = mood ? MOOD_HEIGHT[mood] ?? 0 : 0;
        const label  = mood ? MOODS.find((m) => m.id === mood)?.label ?? "" : "";
        return {
          day:    DAY_NAMES[date.getDay()],
          height,
          active: key === todayKey,
          label,
        };
      });

      setWeeklyBars(bars);
    } catch (err) {
      console.error("Failed to load weekly moods:", err);
    }
  }

  /* ── Save mood + journal + tags entry to Firestore ── */
  async function saveMood() {
    if (!user) {
      alert("You must be logged in to save your mood.");
      return;
    }
    if (!selectedMood) {
      alert("Please select a mood before saving.");
      return;
    }
    try {
      setSaving(true);
      // addDoc: creates a new document with an auto-generated ID
      // inside the sub-collection users/{uid}/moods
      await addDoc(collection(db, "users", user.uid, "moods"), {
        mood:      selectedMood,
        journal:   journalText,
        tags:      selectedTags,          // array of selected emotion tags
        createdAt: serverTimestamp(),     // Firestore server-side timestamp
      });

      setJournalText("");
      setSavedMsg(true);
      // Auto-hide success message after 2 seconds
      setTimeout(() => setSavedMsg(false), 2000);
      // Refresh chart with the newly saved entry
      loadWeeklyMoods();
    } catch (err) {
      console.error("Failed to save mood:", err);
      alert("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  /* ── Active recommendation based on currently selected mood ── */
  const rec = RECOMMENDATIONS[selectedMood] ?? RECOMMENDATIONS.good;

  /* ── Today's bar: the last item in weeklyBars ── */
  const todayBar = weeklyBars[weeklyBars.length - 1];

  return (
    <div className="mood-screen">

      {/* ── Top Bar ── */}
      <header className="mood-topbar">
        <div className="mood-topbar-logo">
          <span className="mood-logo-icon">🌿</span>
          <span className="mood-logo-text">Bloom</span>
        </div>

      </header>

      {/* ── Greeting ── */}
      <section className="mood-greeting">
        <h2 className="mood-greeting-title">
          How are you feeling,<br />{displayName || "there"}?
        </h2>
        <p className="mood-greeting-subtitle">Your emotional garden needs care today.</p>
      </section>

      {/* ── Mood Selector ── */}
      <section className="mood-selector-row" role="group" aria-label="Select your mood">
        {MOODS.map((m) => (
          <button
            key={m.id}
            className={`mood-option${selectedMood === m.id ? " active" : ""}`}
            onClick={() => setSelectedMood(m.id)}
            aria-pressed={selectedMood === m.id}
            aria-label={`Mood: ${m.label}`}
          >
            <span className="mood-option-emoji" aria-hidden="true">{m.emoji}</span>
            <span className="mood-option-label">{m.label}</span>
          </button>
        ))}
      </section>

      {/* ── Journal ── */}
      <section className="mood-journal-card">
        <h3 className="mood-journal-heading">Journal your thoughts...</h3>
        <div className="mood-journal-inner">
          <p className="mood-journal-prompt">What's on your mind?</p>
          <textarea
            className="mood-journal-textarea"
            placeholder="Today I felt inspired because..."
            value={journalText}
            onChange={(e) => setJournalText(e.target.value)}
            aria-label="Journal entry"
            rows={4}
          />

          {/* Save button — styled inline to match Bloom's green rounded buttons */}
          <button
            onClick={saveMood}
            disabled={saving}
            aria-label="Save mood and journal entry"
            style={{
              marginTop: "0.75rem",
              width: "100%",
              padding: "0.75rem",
              backgroundColor: "#2e6b58",
              color: "#ffffff",
              border: "none",
              borderRadius: "12px",
              fontSize: "1rem",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
              opacity: saving ? 0.7 : 1,
              transition: "opacity 0.2s",
            }}
          >
            {saving ? "Saving…" : "Save Entry"}
          </button>

          {/* Inline success message — no browser alert */}
          {savedMsg && (
            <p
              role="status"
              style={{
                marginTop: "0.5rem",
                textAlign: "center",
                color: "#2e6b58",
                fontWeight: 600,
                fontSize: "0.9rem",
              }}
            >
              ✓ Mood saved successfully
            </p>
          )}
        </div>
      </section>

      {/* ── Emotion Tags ── */}
      <section className="mood-tags-section" aria-label="Emotion tags">
        <div className="mood-tags-row">
          {EMOTION_TAGS.map((tag) => (
            <button
              key={tag}
              className={`mood-tag${selectedTags.includes(tag) ? " active" : ""}`}
              onClick={() => toggleTag(tag)}
              aria-pressed={selectedTags.includes(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      </section>

      {/* ── Weekly Trends ── */}
      <section className="mood-trends-section">
        <div className="mood-trends-header">
          <h3 className="mood-trends-title">Weekly Trends</h3>
          <span className="mood-trends-range">Last 7 Days</span>
        </div>
        <div className="mood-chart-card">
          <div className="mood-bar-chart" role="img" aria-label="Weekly mood bar chart">
            {weeklyBars.map((item, idx) => (
              <div className="mood-bar-col" key={idx}>
                <div className="mood-bar-track">
                  {/* Show tooltip on today's bar if a mood was logged */}
                  {item.active && item.label && (
                    <span className="mood-bar-tooltip">{item.label}</span>
                  )}
                  <div
                    className={`mood-bar-fill${item.active ? " active" : ""}`}
                    style={{ height: `${item.height}%` }}
                  ></div>
                </div>
                <span className="mood-bar-day">{item.day}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Recommended for you ── */}
      <section className="mood-recommended-section">
        <h3 className="mood-recommended-title">Recommended for you</h3>

        {/* Recommendation card — content driven by selected mood */}
        <div className="mood-rec-card mindfulness">
          <div className="mood-rec-card-body">
            <span className="mood-rec-tag">{rec.tag}</span>
            <p className="mood-rec-name">{rec.name}</p>
            <p className="mood-rec-desc">{rec.desc}</p>
          </div>
          <button className="mood-rec-play" aria-label={`Play ${rec.name}`}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="11" fill="#ffffff" />
              <path d="M10 8l6 4-6 4V8z" fill="#7a6cf0" />
            </svg>
          </button>
        </div>

        {/* Motivational quote card */}
        <div className="mood-quote-card">
          <div className="mood-quote-plant">
            <img src={sprout} alt="Sprout plant" className="mood-quote-plant-img" />
          </div>
          <p className="mood-quote-text">
            "It's okay to have slow days. You're still growing!"
          </p>
        </div>
      </section>

      {/* ── Bottom Navigation ── */}
      <nav className="mood-bottom-nav" aria-label="Main navigation">
        <button className="mood-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="mood-nav-icon">🏠</span>
          <span className="mood-nav-label">Home</span>
        </button>
        <button className="mood-nav-item" onClick={() => navigate("/tasks")}>
          <span className="mood-nav-icon">✅</span>
          <span className="mood-nav-label">Tasks</span>
        </button>
        <button className="mood-nav-item" onClick={() => navigate("/focus")}>
          <span className="mood-nav-icon">⏱</span>
          <span className="mood-nav-label">Focus</span>
        </button>
        <button className="mood-nav-item" onClick={() => navigate("/rewards")}>
          <span className="mood-nav-icon">🎁</span>
          <span className="mood-nav-label">Rewards</span>
        </button>
        <button className="mood-nav-item" onClick={() => navigate("/profile")}>
          <span className="mood-nav-icon">👤</span>
          <span className="mood-nav-label">Profile</span>
        </button>
      </nav>

    </div>
  );
}

export default Mood;
