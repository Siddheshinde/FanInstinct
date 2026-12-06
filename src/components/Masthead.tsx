import type { Level } from "../types/match";

export type MainTab = "match" | "takes" | "journey" | "about";

const navItems = [
  { id: "match", label: "Match centre" },
  { id: "takes", label: "My Takes" },
  { id: "journey", label: "My learning" },
] as const;

const levelName: Record<Level, string> = {
  beginner: "Beginner",
  casual: "Casual fan",
  expert: "Experienced",
};

interface Props {
  tab: MainTab;
  level: Level;
  onNavigate: (tab: MainTab) => void;
  onPreferences: () => void;
}

export function Masthead({ tab, level, onNavigate, onPreferences }: Props) {
  return (
    <header className="masthead">
      <a className="skip-link" href="#match">
        Skip to content
      </a>
      <div className="topbar">
        <a
          className="brand"
          href="#match"
          aria-label="FanInstinct match centre"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("match");
          }}
        >
          <img src="/favicon.svg" width="33" height="33" alt="" />
          <span>
            fan<span className="accent">instinct</span>
            <span className="brand-period">.</span>
          </span>
        </a>
        <nav aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? "nav active" : "nav"}
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <button
          type="button"
          className="profile"
          onClick={onPreferences}
          aria-haspopup="dialog"
          aria-label={`Explanation level, ${levelName[level]}`}
        >
          <span className="level-icon" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            <span className="level-label">Explanation level </span><b>{levelName[level]}</b>
          </span>
          <span className="chevron-down" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
