import { Check } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import styles from "./Layout.module.css";
import { ModeButton } from "./ModeButton";

const SECTIONS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/pipeline", label: "Pipeline", end: false },
  { to: "/deals", label: "Deals", end: false },
  { to: "/contacts", label: "Contacts", end: false },
  { to: "/organizations", label: "Organizations", end: false },
];

/** The skip link, the top bar (APP-1) with the mode button (MODE-1), and the main content. */
export function Layout() {
  return (
    <>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <div className={styles.page}>
        <header className={styles.topbar}>
          <div className={styles.brand}>
            <span className={styles.mark} aria-hidden>
              <Check size={20} strokeWidth={3} />
            </span>
            <span className={styles.name}>Accountable</span>
          </div>
          <nav aria-label="Sections" className={styles.nav}>
            <ul className={styles.track}>
              {SECTIONS.map((section) => (
                <li key={section.to}>
                  <NavLink
                    to={section.to}
                    end={section.end}
                    className={({ isActive }) =>
                      isActive ? `${styles.link} ${styles.current}` : styles.link
                    }
                  >
                    {section.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className={styles.end}>
            <ModeButton />
          </div>
        </header>
        <main id="main" tabIndex={-1} className={styles.main}>
          <Outlet />
        </main>
      </div>
    </>
  );
}
