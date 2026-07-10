import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getDoc, doc } from "firebase/firestore";
import { auth, db } from "../../firebase";
import "./Profile.css";

// ── Calculate level from XP (never stored in Firestore) ──
function getLevel(xp) {
  if (xp >= 1000) return 5;
  if (xp >= 500) return 4;
  if (xp >= 250) return 3;
  if (xp >= 100) return 2;
  return 1;
}

// ── Derive a display name from the Firebase user ──
function getDisplayName(user) {
  if (!user) return "";
  if (user.displayName) return user.displayName;
  return user.email.split("@")[0];
}

function Profile() {
  const navigate = useNavigate();

  // ── XP state ──
  const [xp, setXp] = useState(0);
  const [loadingXp, setLoadingXp] = useState(true);

  // ── Authenticated user ──
  const user = auth.currentUser;
  const displayName = getDisplayName(user);
  const email = user?.email ?? "";

  // ── Fetch the user's XP from users/{uid} on mount ──
  useEffect(() => {
    loadXp();
  }, []);

  // ── Reads users/{uid}.xp; if the field is absent, treats it as 0 ──
  async function loadXp() {
    try {
      setLoadingXp(true);
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const userSnap = await getDoc(doc(db, "users", uid));
      const storedXp = userSnap.exists() ? (userSnap.data().xp ?? 0) : 0;
      setXp(storedXp);
    } catch (err) {
      console.error("Failed to load XP:", err);
    } finally {
      setLoadingXp(false);
    }
  }

  return (
    <div className="profile-screen">

      {/* ── Top Bar ── */}
      <header className="profile-topbar" style={{ justifyContent: "center" }}>
        <h1 className="profile-topbar-title">🌿 Bloom</h1>
      </header>

      {/* ── Profile Hero ── */}
      <section className="profile-hero">
        {/* Avatar */}
        <div className="profile-avatar-wrap">
          <div className="profile-avatar-ring">
            <div className="profile-avatar-img-wrap">
              <div className="profile-avatar-placeholder" aria-label={`${displayName}'s profile picture`}>
                <svg
                  viewBox="0 0 80 80"
                  fill="none"
                  className="profile-avatar-svg"
                  aria-hidden="true"
                >
                  <circle cx="40" cy="40" r="40" fill="#d0ede0" />
                  <circle cx="40" cy="30" r="14" fill="#8ccfb2" />
                  <path
                    d="M14 72c0-14.4 11.6-26 26-26s26 11.6 26 26"
                    fill="#8ccfb2"
                  />
                </svg>
              </div>
            </div>
          </div>
          <div className="profile-verified-badge" aria-label="Verified">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="profile-verified-icon"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="10" fill="#253746" />
              <path
                d="M5.5 10l3 3 6-6"
                stroke="#59c89b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Name & email — from Firebase auth */}
        <h2 className="profile-name">{displayName || "User"}</h2>
        <p className="profile-email">{email}</p>

        {/* Stats row — Level and XP only */}
        <div className="profile-stats-card">
          {/* Level */}
          <div className="profile-stat-item">
            <div className="profile-stat-icon profile-stat-icon-level" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" className="profile-stat-svg">
                <circle cx="12" cy="12" r="9" stroke="#59c89b" strokeWidth="1.8" fill="none" />
                <path
                  d="M8 14l2-4 2 3 2-5 2 6"
                  stroke="#59c89b"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="profile-stat-value">Lvl {loadingXp ? "…" : getLevel(xp)}</span>
            <span className="profile-stat-label">CURRENT LEVEL</span>
          </div>

          <div className="profile-stat-divider" aria-hidden="true"></div>

          {/* XP */}
          <div className="profile-stat-item">
            <div className="profile-stat-icon profile-stat-icon-xp" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" className="profile-stat-svg">
                <circle cx="12" cy="12" r="9" stroke="#59c89b" strokeWidth="1.8" fill="none" />
                <polygon
                  points="12,7 13.5,11 18,11 14.5,13.5 16,18 12,15 8,18 9.5,13.5 6,11 10.5,11"
                  fill="#59c89b"
                />
              </svg>
            </div>
            <span className="profile-stat-value">{loadingXp ? "…" : xp.toLocaleString()}</span>
            <span className="profile-stat-label">CURRENT XP</span>
          </div>
        </div>
      </section>

      {/* ── Account & Preferences ── */}
      <section className="profile-section">
        <span className="profile-section-label">ACCOUNT &amp; PREFERENCES</span>

        {/* Contact Support */}
        <div className="profile-menu-item">
          <div className="profile-menu-item-left">
            <span className="profile-menu-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="profile-item-svg">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" strokeWidth="2.5" />
              </svg>
            </span>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span className="profile-menu-label">Contact Support</span>
              <span style={{ fontSize: 12, color: "#667085", fontWeight: 400 }}>
                rakshithanaik404@bloom.com
              </span>
            </div>
          </div>
          <svg viewBox="0 0 24 24" fill="none" stroke="#b0bec5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="profile-chevron-svg" aria-hidden="true">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </div>
      </section>

      {/* ── Log Out ── */}
      <div className="profile-logout-wrap">
        <button className="profile-logout-btn" onClick={() => navigate("/")}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="profile-logout-icon"
            aria-hidden="true"
          >
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          LOG OUT
        </button>
      </div>

      {/* ── Bottom Navigation ── */}
      <nav className="profile-bottom-nav">
        <button className="profile-nav-item" onClick={() => navigate("/dashboard")}>
          <span className="nav-icon">🏠</span>
          <span className="nav-label">HOME</span>
        </button>
        <button className="profile-nav-item" onClick={() => navigate("/tasks")}>
          <span className="nav-icon">✅</span>
          <span className="nav-label">TASKS</span>
        </button>
        <button className="profile-nav-item" onClick={() => navigate("/focus")}>
          <span className="nav-icon">⏱</span>
          <span className="nav-label">FOCUS</span>
        </button>
        <button className="profile-nav-item" onClick={() => navigate("/rewards")}>
          <span className="nav-icon">🎁</span>
          <span className="nav-label">REWARDS</span>
        </button>
        <button className="profile-nav-item profile-nav-active" aria-current="page">
          <span className="nav-icon">👤</span>
          <span className="nav-label" style={{ color: "#253746", fontWeight: 800 }}>PROFILE</span>
        </button>
      </nav>

    </div>
  );
}

export default Profile;
