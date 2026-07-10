import { useState } from "react";
import { useAuth } from "../lib/auth.jsx";

export default function Header({ view, navigate, theme, onToggleTheme }) {
  const { enabled, user, isAnonymous, isPremium, signOut } = useAuth();
  const signedIn = !!user && !isAnonymous;
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [
    ["home", "Home"],
    ["setup", "Start Test"],
    ...(enabled && !isPremium ? [["pricing", "Pricing"]] : []),
    ["about", "About"],
    ["contact", "Contact"]
  ];
  return (
    <header className="site-header">
      <div className="inner">
        <button className="logo" onClick={() => navigate("home")} aria-label="PMP Prep AI home">
          <span className="mark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 13l5 5L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          PMP PREP AI
        </button>
        <nav>
          {links.map(([id, label]) => (
            <button
              key={id}
              className={"nav-link" + (view === id ? " active" : "")}
              onClick={() => navigate(id)}
            >
              {label}
            </button>
          ))}
          <button
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
                <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            )}
          </button>
          {enabled && !signedIn && (
            <button className="nav-link" onClick={() => navigate("auth")}>
              Sign in
            </button>
          )}
          {signedIn ? (
            <div className="account-menu">
              <button
                className="avatar-btn"
                aria-label="Account menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
              >
                {(user.email || "?")[0].toUpperCase()}
              </button>
              {menuOpen && (
                <div className="menu-pop" onMouseLeave={() => setMenuOpen(false)}>
                  <div className="menu-email">{user.email}</div>
                  <button
                    className="menu-item"
                    onClick={() => { setMenuOpen(false); navigate("account"); }}
                  >
                    Account
                  </button>
                  <button
                    className="menu-item"
                    onClick={async () => { setMenuOpen(false); await signOut(); navigate("home"); }}
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="btn small" onClick={() => navigate("setup")}>
              Start Practicing
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
