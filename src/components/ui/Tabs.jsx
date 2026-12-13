import { useRef } from "react";

// Accessible tab bar. tabs: [{ key, label, count? }]. Parent renders the matching panel.
// Keyboard: ← → move between tabs, Home / End jump to first / last (only the active tab is in the Tab order).
export default function Tabs({ tabs, active, onChange, label = "Sections" }) {
  const buttons = useRef([]);

  const onKeyDown = (e) => {
    const current = tabs.findIndex((t) => t.key === active);
    let next = null;
    if (e.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next].key);
    buttons.current[next]?.focus();
  };

  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t, i) => (
        <button
          key={t.key}
          ref={(el) => (buttons.current[i] = el)}
          role="tab"
          type="button"
          tabIndex={active === t.key ? 0 : -1}
          aria-selected={active === t.key}
          className={`tab ${active === t.key ? "active" : ""}`}
          onClick={() => onChange(t.key)}
        >
          {t.label}
          {t.count !== undefined && <span className="tab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
