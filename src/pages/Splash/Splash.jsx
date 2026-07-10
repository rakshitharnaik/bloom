import { useNavigate } from "react-router-dom";
import "./Splash.css";
import sprout from "../../assets/images/sprout.png";

function Splash() {
  const navigate = useNavigate();

  return (
    <div className="splash-screen">
      {/* Logo */}
      <div className="splash-logo-wrapper">
        <div className="splash-logo-circle">
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="22" cy="12" r="5" fill="#A89BFF" />
            <circle cx="14" cy="20" r="5" fill="#59C89B" />
            <circle cx="30" cy="20" r="5" fill="#59C89B" />
            <rect x="20" y="16" width="4" height="16" rx="2" fill="#F8C94A" />
          </svg>
        </div>
        <h1 className="splash-brand-name">Bloom</h1>
      </div>

      {/* Mascot card */}
      <div className="splash-plant-card">
        <img src={sprout} alt="Sprout mascot" className="splash-plant-image" />
      </div>

      {/* Bottom content */}
      <div className="splash-content">
        <h2 className="splash-headline">Grow One Task At A Time</h2>
        <span className="splash-seedling-icon" aria-hidden="true">🌱</span>
        <p className="splash-tagline">
          A peaceful space designed to help<br />you flourish without the stress.
        </p>

        <button className="splash-cta-btn" type="button" onClick={() => navigate("/onboarding")}>
          Get Started &rarr;
        </button>

        <p className="splash-login-prompt">
          Already growing?{" "}
          <button className="splash-login-link" type="button" onClick={() => navigate("/login")}>Log in</button>
        </p>
      </div>
    </div>
  );
}

export default Splash;
