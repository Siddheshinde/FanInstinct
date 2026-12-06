import { useId, useState } from "react";
import type { FormEvent } from "react";
import { concepts, evidence, LAW_URL } from "../engine/evidence";
import type { ConceptKey, Fact } from "../engine/evidence";
import { ballLabel, describe, overs, stateAt } from "../engine/match";
import type { ChallengeResult } from "../types/analysis";
import type { Level, Match } from "../types/match";
import { choices, laterEvidence, recommendConcept } from "./model";
import type { Choice, Take } from "./model";
import type { Journal } from "./useJournal";
import "./journal.css";

export { useJournal } from "./useJournal";

type JournalProps = { match: Match; cursor: number; journal: Journal };
type OpinionProps = JournalProps & {
  level: Level;
  opinion: string;
  analysis: ChallengeResult | null;
  onViewTakes: () => void;
  onWatchNext?: (id: string) => void;
};
const verbs: Record<Choice, string> = {
  kept: "Keep my take",
  refined: "Partly revise",
  reconsidered: "Reconsider",
};

function EvidenceDesk({
  facts,
  support,
  oppose,
  onSupport,
  onOppose,
}: {
  facts: Fact[];
  support: string;
  oppose: string;
  onSupport: (id: string) => void;
  onOppose: (id: string) => void;
}) {
  const id = useId();
  const ordered = [...facts].sort((a, b) => b.cursor - a.cursor);
  const [reading, setReading] = useState(
    () => ordered.find((f) => f.id.startsWith("over-"))?.id ?? "current",
  );
  const fact = facts.find((f) => f.id === reading) ?? facts[0];
  function mark(side: "support" | "oppose") {
    if (side === "support") {
      if (oppose === fact.id) onOppose("");
      onSupport(support === fact.id ? "" : fact.id);
    } else {
      if (support === fact.id) onSupport("");
      onOppose(oppose === fact.id ? "" : fact.id);
    }
  }
  return (
    <div className="evidence-desk">
      <label htmlFor={id}>Inspect a match fact</label>
      <select
        id={id}
        value={fact.id}
        onChange={(e) => setReading(e.target.value)}
      >
        {ordered.map((f) => (
          <option value={f.id} key={f.id}>
            {f.label}
          </option>
        ))}
      </select>
      <p className="evidence-reading">{fact.text}</p>
      <div className="evidence-buttons">
        <button
          type="button"
          aria-pressed={support === fact.id}
          onClick={() => mark("support")}
        >
          Supports my take
        </button>
        <button
          type="button"
          aria-pressed={oppose === fact.id}
          onClick={() => mark("oppose")}
        >
          Complicates my take
        </button>
      </div>
      {(support || oppose) && (
        <div className="evidence-picks" aria-live="polite">
          {facts
            .filter((f) => f.id === support || f.id === oppose)
            .map((f) => (
              <button type="button" key={f.id} onClick={() => setReading(f.id)}>
                <small>
                  {f.id === support ? "Supporting" : "Complicating"}
                </small>{" "}
                {f.label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

function ConceptCard({
  conceptKey,
  onExplore,
  children,
}: {
  conceptKey: ConceptKey;
  onExplore: () => void;
  children?: React.ReactNode;
}) {
  const item = concepts[conceptKey];
  return (
    <details
      className="journal-concept"
      onToggle={(event) => {
        if (event.currentTarget.open) onExplore();
      }}
    >
      <summary>{item.title}</summary>
      <p>{item.text}</p>
      {children}
      <small>{item.law}</small>
    </details>
  );
}

export function OpinionEvolution({
  match,
  cursor,
  level,
  opinion,
  analysis,
  journal,
  onViewTakes,
  onWatchNext,
}: OpinionProps) {
  const id = useId();
  const [choice, setChoice] = useState<Choice | "">("");
  const [revised, setRevised] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [supportId, setSupportId] = useState("");
  const [opposeId, setOpposeId] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const { facts, current } = evidence(match, cursor);
  const key = recommendConcept(match, cursor, level, journal.activities);
  // Keep the suggestion under the fan's finger when opening it updates their history.
  const [suggestion] = useState(key);

  function save(event: FormEvent) {
    event.preventDefault();
    if (!choice) return;
    if (choice !== "kept" && revised.trim() === opinion.trim()) {
      setError("Describe what changed, or select Keep my take.");
      return;
    }
    try {
      setSaved(
        journal.saveTake({
          cursor,
          level,
          opinion,
          choice,
          revised,
          reasoning,
          analysis,
          supportId,
          opposeId,
        }),
      );
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save this take.",
      );
    }
  }

  if (saved && journal.takes.some((take) => take.id === saved)) {
    return (
      <div className="journal-saved" role="status">
        <div>
          <h3>
            {journal.storageWarning ? "Take kept in this tab" : "Take saved"}
          </h3>
          <p>After another delivery, revisit your reasoning in My Takes.</p>
        </div>
        {onWatchNext && (
          <button className="primary" onClick={() => onWatchNext(saved)}>
            Watch the next ball
          </button>
        )}
        <button className="subtle" onClick={onViewTakes}>
          View My Takes →
        </button>
      </div>
    );
  }
  return (
    <section className="opinion-evolution" aria-labelledby={id + "-title"}>
      <header>
        <h3 id={id + "-title"}>Keep or revise my take</h3>
        <p className="muted">
          Keep the view you started with, sharpen it, or change your mind.
        </p>
      </header>
      {!analysis && (
        <blockquote className="journal-quote">
          <span className="eyebrow">
            My original take · {overs(current.balls)} overs
          </span>
          {opinion}
        </blockquote>
      )}
      {!analysis && (
        <div className="journal-manual">
          <h4>Review the match evidence yourself</h4>
          <p>
            Pick facts that support or complicate your take. You can leave
            either side open.
          </p>
          <EvidenceDesk
            facts={facts}
            support={supportId}
            oppose={opposeId}
            onSupport={setSupportId}
            onOppose={setOpposeId}
          />
          <p className="muted">
            <b>What we can’t tell</b> · The scorebook records each delivery.
            Field settings, tactical instructions and player intentions are
            unknown.
          </p>
        </div>
      )}

      <form onSubmit={save}>
        <fieldset>
          <legend>My decision</legend>
          <div className="journal-choices">
            {(Object.keys(verbs) as Choice[]).map((item) => (
              <label key={item} className={choice === item ? "chosen" : ""}>
                <input
                  type="radio"
                  name={id + "-choice"}
                  value={item}
                  required
                  checked={choice === item}
                  onChange={() => {
                    setChoice(item);
                    setError("");
                  }}
                />
                {verbs[item]}
              </label>
            ))}
          </div>
        </fieldset>
        {choice && choice !== "kept" && (
          <div className="journal-field">
            <label htmlFor={id + "-revised"}>My revised opinion</label>
            <textarea
              id={id + "-revised"}
              rows={2}
              maxLength={600}
              required
              value={revised}
              onChange={(e) => setRevised(e.target.value)}
            />
          </div>
        )}
        <div className="journal-field">
          <label htmlFor={id + "-reason"}>
            What influenced your decision? <small>Optional</small>
          </label>
          <textarea
            id={id + "-reason"}
            rows={2}
            maxLength={600}
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value)}
          />
        </div>
        <div className="journal-rule">
          <span className="eyebrow">Concept for this moment</span>
          <ConceptCard
            conceptKey={suggestion}
            onExplore={() => journal.exploreConcept(suggestion, cursor)}
          />
        </div>
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        <div>
          <button
            className="primary"
            disabled={!choice || (choice !== "kept" && !revised.trim())}
          >
            Save my take
          </button>{" "}
          <small>
            {journal.storageWarning
              ? "Kept in this tab"
              : "Saved in this browser · Only visible here"}
          </small>
        </div>
      </form>
    </section>
  );
}

function Citations({ title, facts }: { title: string; facts: Fact[] }) {
  return (
    <section className="journal-citations">
      <h4>{title}</h4>
      {facts.length ? (
        <ul>
          {facts.map((f) => (
            <li key={f.id}>
              <b>{f.label}</b>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No clear evidence selected.</p>
      )}
    </section>
  );
}

function LaterReflection({
  match,
  cursor,
  journal,
  take,
}: JournalProps & { take: Take }) {
  const id = useId();
  const later = laterEvidence(match, take, cursor);
  const existing =
    take.later && take.later.cursor <= cursor ? take.later : null;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(existing?.text ?? "");
  if (!later)
    return (
      <p className="journal-locked-note">
        {cursor >= match.deliveries.length
          ? "You formed this take at the end of the excerpt."
          : "After the replay advances, return here to compare what happened with what you knew."}
      </p>
    );
  return (
    <section className="journal-later">
      <h4>Since your take</h4>
      <div className="snapshot-pair">
        <div>
          <span>When you wrote it</span>
          <b>
            {take.snapshot.runs}
            <small>/{take.snapshot.wickets}</small>
          </b>
          <span>{overs(take.snapshot.balls)} overs</span>
        </div>
        <div>
          <span>At this replay position</span>
          <b>
            {take.snapshot.runs + later.runs}
            <small>/{take.snapshot.wickets + later.wickets}</small>
          </b>
          <span>{overs(take.snapshot.balls + later.balls)} overs</span>
        </div>
      </div>
      <p>
        {match.batting} scored {later.runs} more{" "}
        {later.runs === 1 ? "run" : "runs"} and lost {later.wickets}{" "}
        {later.wickets === 1 ? "wicket" : "wickets"} across {later.balls} legal{" "}
        {later.balls === 1 ? "ball" : "balls"}.
      </p>
      <p className="journal-citation">
        <b>{ballLabel(match, cursor)}</b> · {describe(later.latest)}
      </p>
      {take.later && !existing ? (
        <p className="muted">
          Your later reflection opens at recorded delivery {take.later.cursor}.
        </p>
      ) : editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            journal.addLater(take.id, cursor, text);
            setEditing(false);
          }}
        >
          <label htmlFor={id}>
            Looking back, what would you ask before making the same call?
          </label>
          <textarea
            id={id}
            rows={2}
            maxLength={600}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="control-row">
            <button className="primary" disabled={!text.trim()}>
              Save later reflection
            </button>
            <button
              type="button"
              className="subtle"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div>
          {existing && (
            <blockquote className="journal-quote">
              <span className="eyebrow">
                My later reflection · delivery {existing.cursor}
              </span>
              {existing.text}
            </blockquote>
          )}
          <button
            className="subtle"
            onClick={() => {
              setText(existing?.text ?? "");
              setEditing(true);
            }}
          >
            {existing ? "Edit later reflection" : "Add a later reflection"}
          </button>
        </div>
      )}
    </section>
  );
}

function TakeCard({
  take,
  match,
  cursor,
  journal,
  onResume,
}: JournalProps & { take: Take; onResume?: (cursor: number) => void }) {
  const [confirm, setConfirm] = useState(false);
  const locked = cursor < take.cursor;
  const { ai } = take.review;
  const [inspected, setInspected] = useState(false);
  return (
    <article className="journal-entry" tabIndex={-1} id={"take-" + take.id}>
      <div className="journal-card-top">
        <span className="eyebrow">
          Delivery {take.cursor} ·{" "}
          {new Date(take.createdAt).toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
          })}
        </span>
        {!locked && (
          <span className="journal-choice">
            {take.openingCall ? "Opening call" : choices[take.choice]}
          </span>
        )}
      </div>
      {locked ? (
        <>
          <h2>Take from a later moment</h2>
          <p>
            Reach recorded delivery {take.cursor} to see this opinion and its
            evidence.
          </p>
          {onResume && (
            <button className="subtle" onClick={() => onResume(take.cursor)}>
              Resume at saved delivery →
            </button>
          )}
        </>
      ) : (
        <>
          <h2>
            {match.batting} {take.snapshot.runs}/{take.snapshot.wickets}{" "}
            <small>· {overs(take.snapshot.balls)} overs</small>
          </h2>
          <div className="journal-columns journal-comparison">
            <blockquote>
              <span className="eyebrow">Original opinion</span>
              {take.original}
            </blockquote>
            {!take.openingCall && (
              <blockquote>
                <span className="eyebrow">After the evidence</span>
                {take.revised}
              </blockquote>
            )}
          </div>
          {take.reasoning && !take.openingCall && (
            <p className="journal-reason">
              <b>My reasoning</b> · {take.reasoning}
            </p>
          )}
          <details
            open={inspected}
            onToggle={(e) => setInspected(e.currentTarget.open)}
          >
            <summary>
              {ai
                ? "Review Gemini assessment and frozen evidence"
                : "Review my evidence"}
            </summary>
            <div className="journal-evidence">
              {ai && (
                <>
                  <h4>
                    Gemini assessment · {ai.assessment.replaceAll("_", " ")}
                  </h4>
                  <p>{ai.reasoning}</p>
                </>
              )}
              <div className="journal-columns">
                <Citations
                  title="Supporting evidence"
                  facts={take.review.support}
                />
                <Citations
                  title="Opposing or complicating evidence"
                  facts={take.review.oppose}
                />
              </div>
              {take.review.context.length > 0 && (
                <Citations
                  title="Context at the time"
                  facts={take.review.context}
                />
              )}
              {ai?.missing.length ? (
                <div>
                  <h4>Missing context</h4>
                  {ai.missing.map((item, i) => (
                    <p key={i}>{item}</p>
                  ))}
                </div>
              ) : null}
              {ai && (
                <p>
                  <b>Reflection question</b> · {ai.reflection}
                </p>
              )}
              {take.concepts.length > 0 && (
                <p>
                  <b>Concepts explored</b> ·{" "}
                  {take.concepts.map((key) => concepts[key].title).join(", ")}
                </p>
              )}
            </div>
          </details>
          <LaterReflection
            key={cursor}
            take={take}
            match={match}
            cursor={cursor}
            journal={journal}
          />
        </>
      )}
      <div className="journal-delete">
        {confirm ? (
          <div className="control-row">
            <span>Delete this take and its reflections?</span>
            <button
              className="subtle"
              onClick={() => journal.deleteTake(take.id)}
            >
              Delete take
            </button>
            <button className="subtle" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button
            className="journal-text-button"
            onClick={() => setConfirm(true)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

export function MyTakes({
  match,
  cursor,
  journal,
  onMatch,
  onResume,
}: JournalProps & {
  onMatch: () => void;
  onResume?: (cursor: number) => void;
}) {
  return (
    <section className="journal-page">
      <header className="journal-heading">
        <h1>
          My Takes<span className="accent">.</span>
        </h1>
        <p>
          Your opinions, the match evidence you had, and what changed your mind.
          Saved in this browser.
        </p>
      </header>
      {journal.takes.length ? (
        journal.takes.map((take) => (
          <TakeCard
            key={take.id}
            take={take}
            journal={journal}
            match={match}
            cursor={cursor}
            onResume={onResume}
          />
        ))
      ) : (
        <div className="journal-empty">
          <h2>Your first take starts in the match.</h2>
          <p>
            Choose Add my take and write what you think. After examining the
            evidence, save your decision here.
          </p>
          <button className="primary" onClick={onMatch}>
            Open match centre →
          </button>
        </div>
      )}
    </section>
  );
}

function SuggestedConcept({
  match,
  cursor,
  level,
  journal,
}: JournalProps & { level: Level }) {
  const key = recommendConcept(match, cursor, level, journal.activities);
  const [selected] = useState(key);
  const item = evidence(match, cursor).facts.find((f) => f.id === "current");
  return (
    <div className="journal-suggestion">
      <span className="eyebrow accent">Explore at this match position</span>
      <ConceptCard
        conceptKey={selected}
        onExplore={() => journal.exploreConcept(selected, cursor)}
      >
        {item && <p className="journal-citation">{item.text}</p>}
      </ConceptCard>
    </div>
  );
}

export function FanJourney({
  match,
  cursor,
  level,
  journal,
  onInvestigate,
  onTakes,
}: JournalProps & {
  level: Level;
  onInvestigate: (cursor: number) => void;
  onTakes: () => void;
}) {
  const activities = journal.activities.filter(
    (activity) => activity.cursor <= cursor,
  );
  const seen = new Set<ConceptKey>();
  const learned = activities.filter((activity) => {
    if (!activity.concept || seen.has(activity.concept)) return false;
    seen.add(activity.concept);
    return true;
  });
  const moments = activities.filter((activity) => activity.kind === "moment");
  return (
    <section className="journal-page">
      <header className="journal-heading">
        <h1>
          My learning<span className="accent">.</span>
        </h1>
        <p>
          Revisit the concepts you opened and the match moments you
          investigated.
        </p>
      </header>
      <SuggestedConcept
        key={level + "-" + cursor}
        match={match}
        cursor={cursor}
        level={level}
        journal={journal}
      />
      <div className="journal-columns journal-history">
        <section>
          <h2>Concepts explored</h2>
          {learned.length ? (
            learned.map((item) => (
              <ConceptCard
                key={item.id}
                conceptKey={item.concept!}
                onExplore={() =>
                  journal.exploreConcept(item.concept!, item.cursor)
                }
              >
                <p className="muted">
                  Explored at {overs(stateAt(match, item.cursor).balls)} overs.
                </p>
              </ConceptCard>
            ))
          ) : (
            <p>
              Open a concept above or in the match rules to start your learning
              history.
            </p>
          )}
        </section>
        <section>
          <h2>Investigated moments</h2>
          {moments.length ? (
            <ul className="journal-moments">
              {moments.map((item) => (
                <li key={item.id}>
                  <button
                    className="subtle"
                    onClick={() => onInvestigate(item.cursor)}
                  >
                    <b>{overs(stateAt(match, item.cursor).balls)} overs</b>
                    <span>
                      {item.cursor
                        ? describe(match.deliveries[item.cursor - 1])
                        : "Opening chase situation"}
                    </span>
                    <span aria-hidden="true">↗</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Open What changed? at a match position to add it here.</p>
          )}
        </section>
      </div>
      <div className="journal-links">
        <button className="subtle" onClick={onTakes}>
          View My Takes
          {journal.takes.length ? ` (${journal.takes.length})` : ""} →
        </button>
        <a href={LAW_URL} target="_blank" rel="noreferrer">
          Official MCC laws ↗
        </a>
      </div>
    </section>
  );
}
