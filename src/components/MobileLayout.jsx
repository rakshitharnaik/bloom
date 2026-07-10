import "./MobileLayout.css";

function MobileLayout({ children }) {
  return (
    <div className="app-container">
      <div className="mobile-container">
        {children}
      </div>
    </div>
  );
}

export default MobileLayout;