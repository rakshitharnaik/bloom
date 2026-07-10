import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Register.css";
import sprout from "../../assets/images/sprout.png";
import { auth, db } from "../../firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

function Register() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [college, setCollege] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  async function handleRegister(e) {
    e.preventDefault();
    setError("");

    // Basic validation
    if (!fullName || !username || !email || !password || !confirmPassword || !college || !dateOfBirth) {
      setError("Please fill in all fields.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      // Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Store user profile in Firestore
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        fullName,
        username,
        email,
        college,
        dateOfBirth,
        createdAt: serverTimestamp(),
      });

      setSuccessMessage("✓ Account created successfully!\nWelcome to Bloom.");
      setTimeout(() => {
        setSuccessMessage("");
        navigate("/dashboard");
      }, 2000);
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/weak-password") {
        setError("Password is too weak. Please use at least 6 characters.");
      } else {
        setError("Registration failed: " + err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="register-screen">
      {/* Header */}
      <header className="register-header">
        <div className="register-logo-circle">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="14" cy="7"  r="4" fill="#A89BFF" />
            <circle cx="7"  cy="15" r="4" fill="#59C89B" />
            <circle cx="21" cy="15" r="4" fill="#59C89B" />
            <rect x="12.5" y="10" width="3" height="11" rx="1.5" fill="#F8C94A" />
          </svg>
        </div>
        <span className="register-brand-name">Bloom</span>
      </header>

      {/* Mascot */}
      <div className="register-mascot-card">
        <img src={sprout} alt="Sprout mascot" className="register-mascot-img" />
      </div>

      {/* Welcome text */}
      <div className="register-welcome">
        <h1 className="register-title">Create Account</h1>
        <p className="register-subtitle">
          Start your journey toward growth,<br />focus, and better habits.
        </p>
      </div>

      {/* Registration form */}
      <form className="register-form" onSubmit={handleRegister} noValidate>
        <input
          type="text"
          className="register-input"
          placeholder="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          required
        />
        <input
          type="text"
          className="register-input"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
        <input
          type="email"
          className="register-input"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <input
          type="password"
          className="register-input"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
        <input
          type="password"
          className="register-input"
          placeholder="Confirm Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
        <input
          type="text"
          className="register-input"
          placeholder="College Name"
          value={college}
          onChange={(e) => setCollege(e.target.value)}
          autoComplete="organization"
          required
        />

        {/* Date of Birth input */}
        <input
          type="date"
          className="register-input"
          value={dateOfBirth}
          onChange={(e) => setDateOfBirth(e.target.value)}
          required
        />

        {error && <p className="register-error" role="alert">{error}</p>}

        <button
          type="submit"
          className="register-btn register-btn--primary"
          disabled={loading}
        >
          {loading ? "Creating Account…" : "Create Account"}
        </button>

        {successMessage && (
          <p className="register-success" role="status" style={{ whiteSpace: "pre-line", textAlign: "center", color: "#59C89B", marginTop: "8px", fontSize: "0.9rem" }}>
            {successMessage}
          </p>
        )}
      </form>

      {/* Divider */}
      <div className="register-divider" role="separator">
        <span className="register-divider-line" />
        <span className="register-divider-label">OR</span>
        <span className="register-divider-line" />
      </div>

      {/* Back to Login */}
      <p className="register-login-link-text">
        Already have an account?{" "}
        <button
          type="button"
          className="register-text-link"
          onClick={() => navigate("/login")}
        >
          Back to Login
        </button>
      </p>

      {/* Footer */}
      <footer className="register-footer">
        <p className="register-terms">
          By creating an account, you agree to Bloom's{" "}
          <button type="button" className="register-terms-link">Terms of Service</button>
          {" "}and{" "}
          <button type="button" className="register-terms-link">Privacy Policy.</button>
        </p>
        <p className="register-copyright">
          &copy; 2024 Bloom Productivity. Nurturing your growth.
        </p>
      </footer>
    </div>
  );
}

export default Register;
