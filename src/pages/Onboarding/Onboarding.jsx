import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Onboarding.css";
import sprout from "../../assets/images/sprout.png";
import MobileLayout from "../../components/MobileLayout";

const slides = [
  {
    id: 0,
    heading: (
      <>
        Stay productive{" "}
        <span className="onboarding-heading-accent">without burning out.</span>
      </>
    ),
    description:
      "A calm space to grow your habits, nurture your focus, and earn rewards for your wellness.",
    showLogoBar: true,
    ctaLabel: "Next",
  },
  {
    id: 1,
    heading: "Nurture Your Growth",
    description: (
      <>
        Complete tasks, earn{" "}
        <span className="onboarding-description-accent">Growth XP</span>, and
        build healthy habits.
      </>
    ),
    showLogoBar: false,
    ctaLabel: "Next",
    badges: true,
  },
  {
    id: 2,
    heading: "The Garden is Waiting",
    description:
      "Grow Sprout into a beautiful digital garden through consistency.",
    showLogoBar: false,
    ctaLabel: "Start Your Journey",
    subLabel: "Your growth begins now",
  },
];

function Onboarding() {
  const [current, setCurrent] = useState(0);
  const navigate = useNavigate();

  const slide = slides[current];
  const isLast = current === slides.length - 1;

  const handleNext = () => {
    if (!isLast) {
      setCurrent((prev) => prev + 1);
    } else {
      navigate("/login");
    }
  };

  const handleSkip = () => {
    navigate("/login");
  };

  /* ---- Slide 0 ---- */
  if (current === 0) {
    return (
      <MobileLayout>
        <div className="onboarding-screen onboarding-screen--slide0">
          {/* Top bar — logo only */}
          <header className="onboarding-topbar">
            <div className="onboarding-logo-pill">
              <div className="onboarding-logo-icon">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <circle cx="10" cy="5" r="3" fill="#A89BFF" />
                  <circle cx="5" cy="11" r="3" fill="#59C89B" />
                  <circle cx="15" cy="11" r="3" fill="#59C89B" />
                  <rect x="9" y="8" width="2" height="8" rx="1" fill="#F8C94A" />
                </svg>
              </div>
              <span className="onboarding-logo-label">Bloom</span>
            </div>
          </header>

          {/* Illustration */}
          <div className="onboarding-image-wrapper onboarding-image-wrapper--slide0">
            <img src={sprout} alt="Sprout mascot" className="onboarding-plant-img" />
          </div>

          {/* Card */}
          <div className="onboarding-card">
            <h2 className="onboarding-heading">{slide.heading}</h2>
            <p className="onboarding-description">{slide.description}</p>
          </div>

          {/* Next button — full width, unchanged */}
          <button
            type="button"
            className="onboarding-next-btn onboarding-next-btn--dark"
            onClick={handleNext}
          >
            {slide.ctaLabel} &rarr;
          </button>

          {/* Skip — below Next, centered */}
          <button
            type="button"
            className="onboarding-skip-text-btn"
            style={{ display: "block", margin: "16px auto 0" }}
            onClick={handleSkip}
          >
            Skip
          </button>

          <p className="onboarding-footnote">Part of your Nurtured Growth journey</p>
        </div>
      </MobileLayout>
    );
  }

  /* ---- Slide 1 ---- */
  if (current === 1) {
    return (
      <MobileLayout>
        <div className="onboarding-screen onboarding-screen--slide1">
          {/* Illustration with floating badges */}
          <div className="onboarding-image-wrapper onboarding-image-wrapper--slide1">
            <div className="onboarding-badge onboarding-badge--star">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path
                  d="M9 1l2.09 4.26L16 6.27l-3.5 3.41.83 4.82L9 12.27l-4.33 2.23.83-4.82L2 6.27l4.91-.71L9 1z"
                  fill="#59C89B"
                />
              </svg>
            </div>
            <div className="onboarding-badge onboarding-badge--plus">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M8 2v12M2 8h12" stroke="#A89BFF" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
            <div className="onboarding-badge onboarding-badge--rank">
              <svg width="22" height="28" viewBox="0 0 22 28" fill="none">
                <rect x="3" y="0" width="16" height="18" rx="3" fill="#0d6644" />
                <path d="M11 18l4 8H7l4-8z" fill="#0d6644" />
                <path d="M7 9l2.5 2.5L15 6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="onboarding-badge onboarding-badge--xp">
              <span className="onboarding-badge-xp-text">XP</span>
            </div>
            <img src={sprout} alt="Sprout mascot" className="onboarding-plant-img" />
          </div>

          {/* Text */}
          <div className="onboarding-text-block">
            <h2 className="onboarding-heading">{slide.heading}</h2>
            <p className="onboarding-description">{slide.description}</p>
          </div>

          {/* Dots */}
          <div className="onboarding-dots" role="tablist" aria-label="Onboarding progress">
            {slides.map((_, i) => (
              <span
                key={i}
                className={`onboarding-dot${i === current ? " onboarding-dot--active" : ""}`}
                role="tab"
                aria-selected={i === current}
              />
            ))}
          </div>

          {/* Next button — full width, unchanged */}
          <button
            type="button"
            className="onboarding-next-btn onboarding-next-btn--dark"
            onClick={handleNext}
          >
            {slide.ctaLabel} &rarr;
          </button>

          {/* Skip — below Next, centered */}
          <button
            type="button"
            className="onboarding-skip-text-btn"
            style={{ display: "block", margin: "16px auto 0" }}
            onClick={handleSkip}
          >
            Skip
          </button>
        </div>
      </MobileLayout>
    );
  }

  /* ---- Slide 2 (last) ---- */
  return (
    <MobileLayout>
      <div className="onboarding-screen onboarding-screen--slide2">
        {/* Brand name */}
        <p className="onboarding-brand-top">Bloom</p>

        {/* Dots */}
        <div className="onboarding-dots" role="tablist" aria-label="Onboarding progress">
          {slides.map((_, i) => (
            <span
              key={i}
              className={`onboarding-dot${i === current ? " onboarding-dot--active" : ""}`}
              role="tab"
              aria-selected={i === current}
            />
          ))}
        </div>

        {/* Ghost card behind image */}
        <div className="onboarding-ghost-card">
          <div className="onboarding-image-wrapper onboarding-image-wrapper--slide2">
            <img src={sprout} alt="Sprout mascot" className="onboarding-plant-img" />
          </div>
        </div>

        {/* Text */}
        <div className="onboarding-text-block onboarding-text-block--slide2">
          <h2 className="onboarding-heading">{slide.heading}</h2>
          <p className="onboarding-description">{slide.description}</p>
        </div>

        {/* CTA — full width, no skip on last slide */}
        <button
          type="button"
          className="onboarding-next-btn onboarding-next-btn--dark"
          onClick={handleNext}
        >
          {slide.ctaLabel} &rarr;
        </button>

        <p className="onboarding-footnote onboarding-footnote--muted">{slide.subLabel}</p>
      </div>
    </MobileLayout>
  );
}

export default Onboarding;
