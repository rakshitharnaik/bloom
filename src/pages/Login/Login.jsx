import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";
import sprout from "../../assets/images/sprout.png";
import { auth } from "../../firebase";
import { signInWithEmailAndPassword } from "firebase/auth";

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");

  // Email/Password Sign-In
  async function handleEmailLogin(e) {
    e.preventDefault();
    setEmailError("");
    if (!email || !password) {
      setEmailError("Please enter your email and password.");
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/dashboard");
    } catch (error) {
      if (
        error.code === "auth/user-not-found" ||
        error.code === "auth/invalid-credential" ||
        error.code === "auth/wrong-password"
      ) {
        setEmailError("Incorrect email or password. Please try again.");
      } else {
        setEmailError("Sign-in failed: " + error.message);
      }
    }
  }

  return (
    <div className="login-screen">
      {/* Header */}
      <header className="login-header">
        <div className="login-logo-circle">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="14" cy="7"  r="4" fill="#A89BFF" />
            <circle cx="7"  cy="15" r="4" fill="#59C89B" />
            <circle cx="21" cy="15" r="4" fill="#59C89B" />
            <rect x="12.5" y="10" width="3" height="11" rx="1.5" fill="#F8C94A" />
          </svg>
        </div>
        <span className="login-brand-name">Bloom</span>
      </header>

      {/* Mascot card */}
      <div className="login-mascot-card">
        <img src={sprout} alt="Sprout mascot" className="login-mascot-img" />
      </div>

      {/* Welcome text */}
      <div className="login-welcome">
        <h1 className="login-title">Welcome Back</h1>
        <p className="login-subtitle">
          Your personal sanctuary for growth<br />and focus awaits.
        </p>
      </div>

      {/* Auth form */}
      <div className="login-actions">
        <form className="login-email-form" onSubmit={handleEmailLogin} noValidate>
          <input
            type="email"
            className="login-input"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
          <input
            type="password"
            className="login-input"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          {emailError && <p className="login-error">{emailError}</p>}
          <button type="submit" className="login-btn login-btn--email">
            Sign In
          </button>
        </form>
      </div>

      {/* Divider */}
      <div className="login-divider" role="separator">
        <span className="login-divider-line" />
        <span className="login-divider-label">OR</span>
        <span className="login-divider-line" />
      </div>

      {/* Create account */}
      <p className="login-create-account">
        New here?{" "}
        <button type="button" className="login-create-account-link" onClick={() => navigate("/register")}>
          Create an account
        </button>
      </p>

      {/* Footer */}
      <footer className="login-footer">
        <p className="login-terms">
          By continuing, you agree to Bloom's{" "}
          <button type="button" className="login-terms-link">Terms of Service</button>
          {" "}and{" "}
          <button type="button" className="login-terms-link">Privacy Policy.</button>
        </p>
        <p className="login-copyright">
          &copy; 2024 Bloom Productivity. Nurturing your growth.
        </p>
      </footer>
    </div>
  );
}

export default Login;
