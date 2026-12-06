import { useEffect, useRef, useState } from "react";

const approaches = [
  {
    title: "Rotate the strike",
    detail:
      "Singles keep the score moving. Dot balls can push the required pace up.",
    claim: "I would prioritise singles and rotating the strike.",
  },
  {
    title: "Look for a boundary",
    detail:
      "A four or six buys breathing room. An attacking shot can put a wicket at risk.",
    claim: "I would look for a boundary to ease the required pace.",
  },
  {
    title: "Preserve wickets",
    detail:
      "Keeping batters in gives the chase options. Waiting uses up deliveries.",
    claim: "I would prioritise keeping wickets in hand.",
  },
];

export function DecisionDialog({
  onUse,
  onClose,
}: {
  onUse: (text: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState("");
  const [reason, setReason] = useState("");
  const claim = [selected, reason.trim()].filter(Boolean).join(" ");
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      className="setup-dialog decision-dialog"
      ref={ref}
      aria-labelledby="decision-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form
        className="setup-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (claim && claim.length <= 600) onUse(claim);
        }}
      >
        <header>
          <span className="section-label">
            South Africa · 147/4 after 15 overs
          </span>
          <h2 id="decision-title">What would you ask the batters to do?</h2>
          <p>
            They need a run a ball. Choose an approach for the next over, or
            write your own.
          </p>
        </header>
        <fieldset className="decision-options">
          <legend>Batting approach</legend>
          {approaches.map((a) => (
            <label key={a.title}>
              <input
                type="radio"
                name="approach"
                checked={selected === a.claim}
                onChange={() => setSelected(a.claim)}
              />
              <span>
                <b>{a.title}</b>
                <small>{a.detail}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="decision-reason">
          Your reasoning
          <textarea
            rows={2}
            maxLength={600}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="What matters most at this score?"
          />
        </label>
        {claim.length > 600 && (
          <p role="alert">
            Shorten your take by {claim.length - 600} characters.
          </p>
        )}
        <div className="control-row">
          <button className="primary" disabled={!claim || claim.length > 600}>
            Use this take
          </button>
          <button type="button" className="subtle" onClick={onClose}>
            Back to replay
          </button>
        </div>
      </form>
    </dialog>
  );
}
