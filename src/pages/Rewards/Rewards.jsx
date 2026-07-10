import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";
import "./Rewards.css";

/* ── XP → Level (same thresholds as Dashboard) ── */
function getLevel(xp) {
  if (xp >= 1000) return 5;
  if (xp >= 500)  return 4;
  if (xp >= 250)  return 3;
  if (xp >= 100)  return 2;
  return 1;
}

/* ── XP thresholds per level ── */
const LEVEL_THRESHOLDS = [0, 100, 250, 500, 1000];

/* ── Progress percentage within the current level ── */
function getLevelProgress(xp) {
  const level = getLevel(xp);
  // Level 5 is the max — show full bar
  if (level >= 5) return 100;
  const floor = LEVEL_THRESHOLDS[level - 1];
  const ceil  = LEVEL_THRESHOLDS[level];
  return Math.min(100, Math.round(((xp - floor) / (ceil - floor)) * 100));
}

/* ── XP thresholds for badge unlocking ── */
const BADGE_THRESHOLDS = [
  { id: 1, label: "Beginner",           icon: "🌱", xpRequired: 100  },
  { id: 2, label: "Consistent Learner", icon: "📚", xpRequired: 250  },
  { id: 3, label: "Productivity Pro",   icon: "⚡", xpRequired: 500  },
  { id: 4, label: "Bloom Master",       icon: "🌸", xpRequired: 1000 },
];

/* ── Derive unlocked badges dynamically from XP ── */
function computeBadges(xp) {
  return BADGE_THRESHOLDS.map((badge) => ({
    ...badge,
    unlocked: xp >= badge.xpRequired,
  }));
}

const milestones = [
  {
    id: 1,
    icon: "🏁",
    title: "10 Tasks Completed",
    date: "Complete 10 tasks to unlock.",
    done: false,
  },
];

function Rewards() {
  const navigate = useNavigate();

  // XP loaded from Firestore; null = still loading
  const [xp, setXp] = useState(null);

  /* ── Fetch XP from Firestore on mount ── */
  useEffect(() => {
    async function fetchXp() {
      const user = auth.currentUser;
      if (!user) return;

      const userRef  = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const data = userSnap.data();
        setXp(data.xp ?? 0);
      } else {
        setXp(0);
      }
    }

    fetchXp();
  }, []);

  // Compute derived values only when XP is available
  const loading       = xp === null;
  const currentLevel  = loading ? "…" : getLevel(xp);
  const nextLevel     = loading ? "…" : getLevel(xp) + 1;
  const progressPct   = loading ? 0   : getLevelProgress(xp);

  // Compute badges; fall back to all-locked while loading
  const badges = !loading
    ? computeBadges(xp)
    : BADGE_THRESHOLDS.map((b) => ({ ...b, unlocked: false }));

  return (
    <div className="rewards-screen">

      {/* ── Top Bar ── */}
      <header className="rewards-topbar">
        <div className="rewards-logo">
          <span className="rewards-logo-icon">🌿</span>
          <span className="rewards-logo-text">Bloom</span>
        </div>
      </header>

      {/* ── Level Card ── */}
      <section className="rewards-level-card">
        <div className="rewards-level-row">
          <div className="rewards-level-left">
            <span className="rewards-current-label">CURRENT LEVEL</span>
            <span className="rewards-level-num">Level {currentLevel}</span>
            <span className="rewards-progress-label">
              Progress to Level {nextLevel}
            </span>
          </div>
        </div>
        <div className="rewards-xp-row">
          <div className="rewards-xp-track">
            <div
              className="rewards-xp-fill"
              style={{ width: `${progressPct}%` }}
            ></div>
          </div>
          <span className="rewards-xp-label">
            {loading ? "Loading…" : `${xp} XP`}
          </span>
        </div>
      </section>

      {/* ── Badges & Milestones ── */}
      <section className="rewards-section rewards-section-last">
        <h3 className="rewards-section-title">Badges &amp; Milestones</h3>

        {/* Badge row */}
        <div className="rewards-badges-row">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rewards-badge-item ${badge.unlocked ? "rewards-badge-unlocked" : "rewards-badge-locked"}`}
            >
              <div className="rewards-badge-circle">
                <span className="rewards-badge-icon">
                  {badge.unlocked ? badge.icon : "🔒"}
                </span>
              </div>
              <span className="rewards-badge-label">{badge.label}</span>
            </div>
          ))}
        </div>

        {/* Milestones */}
        {milestones.map((m) => (
          <div key={m.id} className="rewards-milestone-card">
            <div className="rewards-milestone-icon-wrap">
              <span>{m.icon}</span>
            </div>
            <div className="rewards-milestone-info">
              <span className="rewards-milestone-title">{m.title}</span>
              <span className="rewards-milestone-date">{m.date}</span>
            </div>
            {m.done && (
              <div className="rewards-milestone-check" aria-label="Completed">
                <span>✓</span>
              </div>
            )}
          </div>
        ))}
      </section>

      {/* ── Bottom Navigation ── */}
      <nav className="rewards-bottom-nav">
        <button className="rewards-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="rewards-nav-icon">🏠</span>
          <span className="rewards-nav-label">Home</span>
        </button>
        <button className="rewards-nav-item" onClick={() => navigate("/tasks")}>
          <span className="rewards-nav-icon">✅</span>
          <span className="rewards-nav-label">Tasks</span>
        </button>
        <button className="rewards-nav-item" onClick={() => navigate("/focus")}>
          <span className="rewards-nav-icon">⏱</span>
          <span className="rewards-nav-label">Focus</span>
        </button>
        <button className="rewards-nav-item rewards-nav-active">
          <span className="rewards-nav-icon">🎁</span>
          <span className="rewards-nav-label rewards-nav-label-active">Rewards</span>
        </button>
        <button className="rewards-nav-item" onClick={() => navigate("/profile")}>
          <span className="rewards-nav-icon">👤</span>
          <span className="rewards-nav-label">Profile</span>
        </button>
      </nav>

    </div>
  );
}

export default Rewards;
