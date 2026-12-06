import { useEffect, useRef, useState } from "react";
import type { Preferences } from "../types/match";

const levels = [
  {
    id: "beginner",
    name: "Just getting started",
    description: "Explain the score and the rules in everyday language.",
  },
  {
    id: "casual",
    name: "Casual fan",
    description: "I know the basics. Show me why a moment matters.",
  },
  {
    id: "expert",
    name: "Passionate fan",
    description: "Give me the scoring rates and tactical context.",
  },
] as const;

interface Props {
  initial: Preferences;
  returning: boolean;
  onSave: (preferences: Preferences) => void;
  onCancel: () => void;
}

export function Onboarding({ initial, returning, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Preferences>(initial);
  const ref = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    title.current?.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="setup-dialog"
      aria-labelledby="onboard-title"
      onCancel={(event) => {
        event.preventDefault();
        if (returning) onCancel();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = ref.current?.querySelectorAll<HTMLElement>(
          "input:checked, button",
        );
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === title.current)
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
    >
      <form
        className="setup-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(draft);
        }}
      >
        <div className="setup-heading">
          <span className="setup-brand">
            <img src="/favicon.svg" width="22" height="22" alt="" /> FanInstinct
          </span>
          <h1 id="onboard-title" ref={title} tabIndex={-1}>
            {returning ? "Match preferences" : "Choose your match preferences"}
          </h1>
          <p>
            Choose how much cricket context you want as you follow the chase.
          </p>
        </div>
        <fieldset className="level-choices">
          <legend>What is your cricket experience level?</legend>
          {levels.map((level) => (
            <label
              className={"level" + (draft.level === level.id ? " chosen" : "")}
              key={level.id}
            >
              <input
                type="radio"
                name="level"
                value={level.id}
                checked={draft.level === level.id}
                onChange={() => setDraft({ ...draft, level: level.id })}
              />
              <span>
                <b>{level.name}</b>
                <small>{level.description}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className="team-choices">
          <legend>
            Who are you supporting? <small>Optional</small>
          </legend>
          <div className="team-select">
            {(["Neutral", "India", "South Africa"] as const).map((team) => (
              <button
                type="button"
                key={team}
                aria-pressed={draft.team === team}
                onClick={() => setDraft({ ...draft, team })}
              >
                {team}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="setup-actions">
          <button type="submit" className="primary">
            {returning ? "Save preferences" : "Enter match centre"}
            <span aria-hidden="true">→</span>
          </button>
          {returning && (
            <button type="button" className="subtle" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
