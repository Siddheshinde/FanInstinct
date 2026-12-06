import { useEffect, useRef, useState } from "react";
import { MatchCall } from "./components/MatchCall";
import { OverBook } from "./components/OverBook";
import { nextOverEnd } from "./engine/overBook";
import { Masthead } from "./components/Masthead";
import type { MainTab } from "./components/Masthead";
import { Onboarding } from "./components/Onboarding";
import { DominoEffect } from "./components/DominoEffect";
import { MatchFacts } from "./components/MatchFacts";
import {
  useJournal,
  MyTakes,
  FanJourney,
  OpinionEvolution,
} from "./journal/Journal";
import type { ConceptKey } from "./engine/evidence";
import rawMatch from "./data/match.json";
import type { Match, Preferences, Level } from "./types/match";
import type { AnalysisResult, AnalyzeRequest } from "./types/analysis";
import { useReplay } from "./hooks/useReplay";
import {
  stateAt,
  overs,
  ballLabel,
  chip,
  describe,
  momentsAt,
} from "./engine/match";
import {
  evidence,
  localExplanation,
  concepts,
  LAW_URL,
} from "./engine/evidence";
import type { Fact } from "./engine/evidence";
import { requestAnalysis } from "./services/ai";
import { readPreferences, savePreferences } from "./services/storage";
import { featuredMoment, impact, overDetail } from "./engine/momentGuide";
const match: Match = rawMatch;
const names: Record<Level, string> = {
  beginner: "Beginner",
  casual: "Casual",
  expert: "Experienced",
};
type Tab = MainTab;
function Facts({ items, empty }: { items: Fact[]; empty: string }) {
  return <MatchFacts match={match} items={items} empty={empty} />;
}
function RuleCards({
  cursor,
  onExplore,
}: {
  cursor: number;
  onExplore: (key: ConceptKey) => void;
}) {
  return (
    <div className="rule-grid">
      {evidence(match, cursor).rules.map((id) => (
        <details
          className="rule"
          key={id}
          onToggle={(e) => {
            if (e.currentTarget.open) onExplore(id);
          }}
        >
          <summary>{concepts[id].title}</summary>
          <p>{concepts[id].text}</p>
          <small>{concepts[id].law}</small>
        </details>
      ))}
    </div>
  );
}
function App() {
  const [prefs, setPrefs] = useState<Preferences | null>(readPreferences),
    [onboarding, setOnboarding] = useState(true),
    [tab, setTab] = useState<Tab>("match");

  const [setupComplete, setSetupComplete] = useState(false);
  const level = prefs?.level ?? "beginner";
  const journal = useJournal(match);
  const [manual, setManual] = useState(false),
    [simpler, setSimpler] = useState(false);
  const replay = useReplay(match);
  const state = stateAt(match, replay.cursor);
  const events = momentsAt(match, replay.cursor);
  const featured = featuredMoment(match, events);
  const [available, setAvailable] = useState(false);
  const [revisitId, setRevisitId] = useState("");
  const revisit =
    journal.takes.find((t) => t.id === revisitId && t.cursor < replay.cursor) ??
    journal.takes.find((t) => t.cursor < replay.cursor);
  const openingCall =
    state.balls === 90 && state.runs === 147 && state.wickets === 4;
  const nextBallTake =
    journal.takes.find(
      (t) => t.cursor === replay.cursor - 1 && t.id === revisitId,
    ) ?? journal.takes.find((t) => t.cursor === replay.cursor - 1);
  useEffect(() => {
    if (nextBallTake && !openingCall) replay.pause();
  }, [nextBallTake?.id, replay.cursor, openingCall]);
  const currentCall = openingCall
    ? journal.takes.find((t) => t.cursor === replay.cursor)
    : nextBallTake;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/analyze", { method: "HEAD", signal: controller.signal })
      .then((r) =>
        setAvailable(r.headers.get("X-Analysis-Available") === "yes"),
      )
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [selected, setSelected] = useState<number | null>(null),
    [panel, setPanel] = useState<
      "explain" | "investigate" | "challenge" | "rules"
    >("explain");
  const position =
    selected === null ? replay.cursor : Math.min(selected, replay.cursor);
  const snapshot = stateAt(match, position);
  const selectedOver = events.find(
    (m) => m.cursor === position && m.kind === "over",
  );
  const facts = evidence(match, position);
  const local = localExplanation(match, position, level);
  const [opinion, setOpinion] = useState(""),
    [result, setResult] = useState<AnalysisResult | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const req = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [submitted, setSubmitted] = useState("");
  useEffect(() => {
    req.current?.abort();
    req.current = null;
    setBusy(false);
    setResult(null);
    setError("");
    setSubmitted("");
    setManual(false);
    setSimpler(false);
  }, [position, level, panel, tab]);
  useEffect(() => () => req.current?.abort(), []);
  useEffect(() => {
    if (selected !== null && selected > replay.cursor) setSelected(null);
  }, [replay.cursor, selected]);
  function openPanel(next: typeof panel, cursor?: number) {
    replay.pause();
    if (next === "investigate") journal.investigate(cursor ?? replay.cursor);
    setSelected(cursor ?? null);
    setPanel(next);
    setTab("match");
    requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
      panelRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "nearest",
      });
    });
  }
  function navigate(next: Tab) {
    replay.pause();
    setTab(next);
    window.scrollTo(0, 0);
  }
  async function run(action: AnalyzeRequest["action"], plain = simpler) {
    replay.pause();
    req.current?.abort();
    const controller = new AbortController();
    req.current = controller;
    setBusy(true);
    setManual(false);
    setResult(null);
    setError("");
    setSubmitted(action === "challenge" ? opinion.trim() : "");
    const timeout = window.setTimeout(() => controller.abort("timeout"), 26000);
    try {
      const r = await requestAnalysis(
        {
          action,
          cursor: position,
          level,
          ...(action === "explain" && plain ? { simpler: true } : {}),
          ...(action === "challenge" ? { opinion: opinion.trim() } : {}),
        },
        controller.signal,
      );
      if (req.current === controller && !controller.signal.aborted)
        setResult(r);
    } catch (e) {
      if (req.current === controller)
        setError(
          controller.signal.reason === "timeout"
            ? "The AI request timed out. Try again."
            : e instanceof Error
              ? e.message
              : "AI unavailable.",
        );
    } finally {
      clearTimeout(timeout);
      if (req.current === controller) {
        setBusy(false);
        req.current = null;
      }
    }
  }
  function reviewLocally() {
    replay.pause();
    setSubmitted(opinion.trim());
    setManual(true);
    setResult(null);
    setError("");
  }
  function changePosition(fn: () => void) {
    setSelected(null);
    fn();
  }
  return (
    <div className="app-shell">
      <Masthead
        tab={tab}
        level={level}
        onNavigate={navigate}
        onPreferences={() => {
          replay.pause();
          setOnboarding(true);
        }}
      />
      {onboarding && (
        <Onboarding
          initial={prefs ?? { level: "beginner", team: "Neutral" }}
          returning={setupComplete}
          onSave={(p) => {
            savePreferences(p);
            setPrefs(p);
            setSetupComplete(true);
            setOnboarding(false);
          }}
          onCancel={() => setOnboarding(false)}
        />
      )}
      <main
        id="match"
        className="main"
        aria-hidden={onboarding ? true : undefined}
      >
        {tab === "match" ? (
          <>
            <section className="match-board">
              <header className="ground">
                <div className="ground-copy">
                  <p className="fixture-label">
                    Match replay · 2024 T20 World Cup final
                  </p>
                  <p className="fixture-teams">
                    India vs South Africa <span>· 29 June 2024</span>
                  </p>
                  <h1>
                    {state.finished ? (
                      state.result
                    ) : (
                      <>
                        <span className="chase-team">South Africa need</span>{" "}
                        <span className="chase-target">
                          <strong>{state.runsNeeded} runs</strong> from{" "}
                          <strong>{state.ballsRemaining} balls.</strong>
                        </span>
                      </>
                    )}
                  </h1>
                  <p className="lead-context">
                    {events.at(-1)?.kind === "over" &&
                    events.at(-1)?.cursor === replay.cursor ? (
                      <>
                        {events.at(-1)!.title}. {impact(match, events.at(-1)!)}
                      </>
                    ) : replay.cursor ? (
                      describe(match.deliveries[replay.cursor - 1])
                    ) : (
                      "South Africa are batting second. They need to reach 177 to win."
                    )}
                  </p>
                </div>
                <figure className="venue-view">
                  <img
                    src="/kensington-oval.webp"
                    alt="The stands and cricket pitch at Kensington Oval in Barbados"
                  />
                  <figcaption>
                    Kensington Oval <span>Bridgetown, Barbados</span>
                  </figcaption>
                </figure>
              </header>
              <div className="score-strip">
                <div>
                  <small>
                    South Africa
                    {prefs?.team === "South Africa" ? " · Your team" : ""}
                  </small>
                  <b>
                    {state.runs}/{state.wickets}
                  </b>
                  <span>{overs(state.balls)} overs</span>
                </div>
                <div>
                  <small>
                    India{prefs?.team === "India" ? " · Your team" : ""}
                  </small>
                  <b>
                    {match.firstInnings.runs}/{match.firstInnings.wickets}
                  </b>
                  <span>innings complete</span>
                </div>
                <div>
                  <small>Required rate</small>
                  <b>{state.requiredRate?.toFixed(2) ?? "—"}</b>
                  <span>runs per over</span>
                </div>
              </div>
              {(openingCall || nextBallTake) && (
                <MatchCall
                  key={replay.cursor + "/" + (currentCall?.id ?? "")}
                  match={match}
                  level={level}
                  cursor={replay.cursor}
                  journal={journal}
                  take={currentCall}
                  available={available}
                  pause={replay.pause}
                  next={() => changePosition(replay.next)}
                />
              )}
              <div className="replay-deck">
                <div className="replay">
                  <p className="replay-note">
                    Watch{" "}
                    {match.start.balls === 84
                      ? "the final six overs"
                      : "the recorded chase"}
                    , ball by ball.
                  </p>
                  <div className="control-row">
                    <button
                      className={`primary replay-toggle${replay.playing ? " is-playing" : ""}`}
                      onClick={() => changePosition(replay.toggle)}
                    >
                      {replay.playing
                        ? "Pause"
                        : replay.end
                          ? "Replay"
                          : "Play"}
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => changePosition(replay.previous)}
                      disabled={replay.cursor === 0}
                      aria-label="Previous delivery"
                    >
                      ‹
                    </button>
                    <button
                      className="icon-btn next-ball"
                      onClick={() => changePosition(replay.next)}
                      disabled={replay.end}
                      aria-label="Next delivery"
                    >
                      Next ball <span aria-hidden="true">›</span>
                    </button>
                    <details className="replay-options">
                      <summary>Replay options</summary>
                      <div className="control-row">
                        <button
                          className="subtle"
                          onClick={() => changePosition(replay.reset)}
                        >
                          Reset
                        </button>
                        <button
                          className="subtle"
                          disabled={replay.end}
                          onClick={() =>
                            changePosition(() =>
                              replay.seek(nextOverEnd(match, replay.cursor)),
                            )
                          }
                        >
                          Finish over
                        </button>
                        <label className="speed">
                          <span>Speed</span>
                          <select
                            aria-label="Replay speed"
                            value={replay.speed}
                            onChange={(e) =>
                              replay.setSpeed(Number(e.target.value))
                            }
                          >
                            {[0.5, 1, 2, 4].map((v) => (
                              <option key={v} value={v}>
                                {v}×
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </details>
                  </div>
                  <div className="progress-meta">
                    <span>
                      <b className="replay-state">
                        {replay.end
                          ? "Complete"
                          : replay.playing
                            ? "Playing"
                            : "Paused"}
                      </b>{" "}
                      · {replay.cursor} / {match.deliveries.length} recorded
                      deliveries
                    </span>
                    <a
                      href="https://cricsheet.org/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Ball-by-ball data from Cricsheet
                    </a>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label="Replay progress"
                    aria-valuemin={0}
                    aria-valuemax={match.deliveries.length}
                    aria-valuenow={replay.cursor}
                  >
                    <div
                      style={{
                        width: `${(100 * replay.cursor) / match.deliveries.length}%`,
                      }}
                    />
                  </div>
                </div>
                <OverBook
                  key={replay.cursor}
                  match={match}
                  cursor={replay.cursor}
                  onPause={replay.pause}
                  onTake={(n) => openPanel("challenge", n)}
                />
              </div>
            </section>
            <div className="study-grid">
              <div className="match-rail">
                <aside className="featured">
                  <p className="section-label">
                    Featured moment
                    {featured && <> · {ballLabel(match, featured.cursor)}</>}
                  </p>
                  <h2>{featured?.title ?? "The chase begins"}</h2>
                  <p>
                    {featured?.kind === "over"
                      ? overDetail(match, featured.cursor)
                      : featured
                        ? impact(match, featured)
                        : "Look at the runs needed and the balls left before the next delivery."}
                  </p>
                  <button
                    className="primary"
                    onClick={() => openPanel("explain", featured?.cursor ?? 0)}
                  >
                    Explain this moment
                  </button>
                  {revisit && (
                    <button
                      className="subtle revisit"
                      onClick={() => {
                        navigate("takes");
                        requestAnimationFrame(() =>
                          document
                            .getElementById("take-" + revisit.id)
                            ?.focus(),
                        );
                      }}
                    >
                      Revisit your take
                    </button>
                  )}
                </aside>{" "}
                <section className="card timeline" aria-label="Delivery log">
                  <div className="card-top">
                    <div>
                      <h2>Delivery log</h2>
                    </div>
                    <span className="tag">{replay.cursor} revealed</span>
                  </div>
                  {replay.cursor === 0 ? (
                    <p className="muted">No deliveries revealed yet.</p>
                  ) : (
                    <div className="timeline-scroll">
                      {match.deliveries
                        .slice(0, replay.cursor)
                        .map((d, i) => (
                          <button
                            key={d.id}
                            className={
                              "timeline-row" +
                              (selected === i + 1 ? " inspected" : "")
                            }
                            aria-pressed={selected === i + 1}
                            onClick={() => openPanel("explain", i + 1)}
                          >
                            <span className="mono muted">
                              {ballLabel(match, i + 1)}
                            </span>
                            <span
                              className={
                                "ball " + (chip(d) === "W" ? "wicket" : "")
                              }
                            >
                              {chip(d)}
                            </span>
                            <span className="delivery-copy">{describe(d)}</span>
                            <strong>
                              {stateAt(match, i + 1).runs}/
                              {stateAt(match, i + 1).wickets}
                            </strong>
                          </button>
                        ))
                        .reverse()}
                    </div>
                  )}
                </section>
              </div>
              <section
                className="card intelligence"
                ref={panelRef}
                tabIndex={-1}
              >
                <div className="card-top">
                  <div>
                    <h2>
                      {panel === "challenge"
                        ? "My take"
                        : panel === "rules"
                          ? "Cricket rules"
                          : panel === "investigate"
                            ? "What changed?"
                            : "The match situation"}
                    </h2>
                    <p className="muted tiny">
                      At {overs(snapshot.balls)} overs · {snapshot.runs}/
                      {snapshot.wickets}
                      {selected !== null ? " · selected historical moment" : ""}
                    </p>
                  </div>
                  {selected !== null && (
                    <button
                      className="subtle"
                      onClick={() => setSelected(null)}
                    >
                      Return to current
                    </button>
                  )}
                </div>
                <div
                  className="panel-tabs"
                  role="group"
                  aria-label="Analysis options"
                >
                  {(
                    [
                      { id: "explain", label: "Situation" },
                      { id: "investigate", label: "What changed?" },
                      { id: "challenge", label: "Add my take" },
                      { id: "rules", label: "Explain this rule" },
                    ] as const
                  )
                    .filter(
                      (t) =>
                        t.id !== "challenge" ||
                        panel === "challenge" ||
                        panel === "rules",
                    )
                    .map((t) => (
                      <button
                        key={t.id}
                        aria-pressed={panel === t.id}
                        className={panel === t.id ? "active" : ""}
                        onClick={() => {
                          openPanel(t.id, selected ?? undefined);
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                </div>
                {panel === "explain" && (
                  <div className="panel-body">
                    <div className="split">
                      <div>
                        <span className="eyebrow">
                          Match facts · {names[level]}
                        </span>
                        <h3>
                          {simpler && !snapshot.finished
                            ? `South Africa needs ${snapshot.runsNeeded} more points to win. There are ${snapshot.ballsRemaining} counting balls left.`
                            : selectedOver
                              ? impact(match, selectedOver)
                              : local.summary}
                        </h3>
                        <p>
                          {simpler
                            ? "A run is a point. Six counting balls make an over."
                            : selectedOver
                              ? overDetail(match, position)
                              : local.detail}
                        </p>
                        <p className="muted">{local.next}</p>
                        {available && (
                          <button
                            className="subtle"
                            disabled={busy}
                            onClick={() => void run("explain")}
                          >
                            {busy
                              ? "Generating explanation…"
                              : "Ask for another explanation"}
                          </button>
                        )}{" "}
                        <button
                          className="subtle"
                          onClick={() => {
                            setSimpler(!simpler);
                            if (available) void run("explain", !simpler);
                          }}
                        >
                          {simpler
                            ? "Return to my level"
                            : "Explain more simply"}
                        </button>
                      </div>
                      <div className="note">
                        <span className="eyebrow accent">Related rule</span>
                        <h3>{concepts[local.rules[0]].title}</h3>
                        <p>{concepts[local.rules[0]].text}</p>
                        <button
                          className="subtle"
                          onClick={() =>
                            openPanel("rules", selected ?? undefined)
                          }
                        >
                          View related rules
                        </button>
                      </div>
                    </div>
                    {result?.action === "explain" && (
                      <div className="analysis-result">
                        <span className="eyebrow accent">
                          Gemini analysis · {names[level]}
                        </span>
                        <h3>{result.summary}</h3>
                        <p>{result.why}</p>
                        <p>
                          <b>Watch next:</b> {result.watch}
                        </p>
                        <Facts
                          items={result.evidence}
                          empty="No evidence selected."
                        />
                        <div className="rule-grid">
                          {result.concepts.map((k) => (
                            <div className="rule" key={k}>
                              <b>{concepts[k].title}</b>
                              <p>{concepts[k].text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <button
                        className="subtle"
                        onClick={() => openPanel("challenge", position)}
                      >
                        Add my take
                      </button>
                    </div>
                  </div>
                )}
                {panel === "investigate" && (
                  <DominoEffect
                    match={match}
                    cursor={position}
                    onChallenge={() => openPanel("challenge", position)}
                  />
                )}
                {panel === "challenge" && (
                  <div className="panel-body">
                    {!(manual || result?.action === "challenge") && (
                      <>
                        <h3>
                          {snapshot.finished
                            ? "Which earlier moment shaped your view of the chase?"
                            : snapshot.balls % 6 === 0 && position
                              ? "Did that over change how you see the chase?"
                              : position
                                ? "What did this delivery change for South Africa?"
                                : "How do you see the chase from here?"}
                        </h3>
                        <p className="muted">
                          {available
                            ? "Choose how to review your opinion."
                            : "Review the match evidence yourself."}{" "}
                          Your take is private to this browser.
                        </p>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (available) void run("challenge");
                            else reviewLocally();
                          }}
                        >
                          <label htmlFor="opinion">Your opinion</label>
                          <textarea
                            id="opinion"
                            value={opinion}
                            maxLength={600}
                            rows={3}
                            onChange={(e) => setOpinion(e.target.value)}
                            placeholder="Write your view…"
                          />
                          <div className="control-row">
                            <button
                              className="primary"
                              type="submit"
                              disabled={busy || !opinion.trim()}
                            >
                              {busy
                                ? "Examining evidence…"
                                : available
                                  ? error
                                    ? "Retry"
                                    : "Get feedback"
                                  : "Review match facts"}
                            </button>
                            <span className="muted tiny">
                              {opinion.length}/600
                            </span>
                            {available && (
                              <>
                                <button
                                  type="button"
                                  className="subtle"
                                  disabled={busy || !opinion.trim()}
                                  onClick={reviewLocally}
                                >
                                  {error
                                    ? "Continue with match facts"
                                    : "Review match facts"}
                                </button>
                                <small>
                                  Sends this take to Gemini for feedback only
                                  when you choose{" "}
                                  {error ? "Retry" : "Get feedback"}.
                                </small>
                              </>
                            )}
                          </div>
                        </form>
                      </>
                    )}
                    {result?.action === "challenge" && (
                      <div className="analysis-result">
                        <span className="eyebrow">
                          Gemini analysis ·{" "}
                          {result.assessment.replaceAll("_", " ")}
                        </span>
                        <h3>“{submitted}”</h3>
                        <div className="split">
                          <div>
                            <h4 className="accent">Supports your view</h4>
                            <Facts
                              items={result.support}
                              empty="No clear supporting evidence."
                            />
                          </div>
                          <div>
                            <h4 className="amber">Complicates your view</h4>
                            <Facts
                              items={result.oppose}
                              empty="No clear opposing evidence."
                            />
                          </div>
                        </div>
                        {result.context.length > 0 && (
                          <>
                            <details>
                              <summary>Other relevant facts</summary>
                              <Facts items={result.context} empty="" />
                            </details>
                          </>
                        )}
                        <h4>What we can’t tell</h4>
                        {result.missing.length ? (
                          <ul>
                            {result.missing.map((v, i) => (
                              <li key={i}>{v}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>No additional context identified by AI.</p>
                        )}
                        <h4>Balanced assessment</h4>
                        <p>{result.reasoning}</p>
                        <div className="note">
                          <b>Think about this</b>
                          <p>{result.reflection}</p>
                        </div>
                      </div>
                    )}
                    {submitted &&
                      (manual || result?.action === "challenge") && (
                        <OpinionEvolution
                          key={
                            position +
                            "-" +
                            submitted +
                            "-" +
                            (result ? "ai" : "manual")
                          }
                          match={match}
                          cursor={position}
                          level={level}
                          opinion={submitted}
                          analysis={
                            result?.action === "challenge" ? result : null
                          }
                          journal={journal}
                          onViewTakes={() => navigate("takes")}
                          onWatchNext={
                            position < match.deliveries.length
                              ? (id) => {
                                  setRevisitId(id);
                                  replay.seek(position + 1);
                                  setSelected(null);
                                  setPanel("explain");
                                  window.scrollTo(0, 0);
                                }
                              : undefined
                          }
                        />
                      )}
                    {(manual || result?.action === "challenge") && (
                      <button
                        className="subtle"
                        onClick={() => {
                          setManual(false);
                          setResult(null);
                          setSubmitted("");
                        }}
                      >
                        Write another take
                      </button>
                    )}
                    <details>
                      <summary>Browse the scorebook evidence</summary>
                      <Facts
                        items={facts.facts.slice().reverse()}
                        empty="No facts."
                      />
                    </details>
                  </div>
                )}
                {panel === "rules" && (
                  <div className="panel-body">
                    <h3>Rules behind this moment</h3>
                    <RuleCards
                      key={position}
                      cursor={position}
                      onExplore={(key) => journal.exploreConcept(key, position)}
                    />
                    <details>
                      <summary>Browse all cricket concepts</summary>
                      <div className="rule-grid">
                        {(Object.keys(concepts) as ConceptKey[]).map((key) => (
                          <details
                            key={key}
                            onToggle={(e) => {
                              if (e.currentTarget.open)
                                journal.exploreConcept(key, position);
                            }}
                          >
                            <summary>{concepts[key].title}</summary>
                            <p>{concepts[key].text}</p>
                          </details>
                        ))}
                      </div>
                    </details>
                    <a
                      className="text-link"
                      href={LAW_URL}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Official MCC laws ↗
                    </a>
                  </div>
                )}
                {busy && (
                  <p className="notice" role="status">
                    Checking this moment. You can keep reading the match facts.
                  </p>
                )}
                {error && (
                  <div className="notice error" role="alert">
                    {error} Your match facts are still here.
                    {panel === "explain" && (
                      <>
                        <button
                          className="subtle"
                          onClick={() => void run("explain")}
                        >
                          Retry
                        </button>
                        <button className="subtle" onClick={() => setError("")}>
                          Continue with match facts
                        </button>
                      </>
                    )}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : tab === "takes" ? (
          <MyTakes
            match={match}
            cursor={replay.cursor}
            journal={journal}
            onMatch={() => navigate("match")}
            onResume={(n) => {
              replay.seek(n);
              setSelected(null);
              navigate("match");
            }}
          />
        ) : tab === "journey" ? (
          <FanJourney
            match={match}
            cursor={replay.cursor}
            level={level}
            journal={journal}
            onInvestigate={(n) => openPanel("investigate", n)}
            onTakes={() => navigate("takes")}
          />
        ) : (
          <section className="card standalone">
            <h1>About this replay</h1>
            <p>
              Follow the closing overs of the 2024 final, inspect the scorebook
              and keep a private record of how your view changes.
            </p>
            <h3>Data and scope</h3>
            <p>
              {match.source.description} The replay is historical, not a live
              feed. Earlier individual delivery details are unavailable in the
              bundled excerpt.
            </p>
            <p>
              Data attribution:{" "}
              <a href="https://cricsheet.org/" target="_blank" rel="noreferrer">
                Cricsheet
              </a>{" "}
              ·{" "}
              <a href={match.source.url} target="_blank" rel="noreferrer">
                Match record (contains spoilers)
              </a>{" "}
              ·{" "}
              <a
                href={match.source.snapshotUrl}
                target="_blank"
                rel="noreferrer"
              >
                Cross-reference (contains spoilers)
              </a>
              .
            </p>
            <h3>How AI is used</h3>
            <p>
              The app calculates scores from the recorded deliveries. When
              feedback is enabled, Gemini reads the evidence revealed so far and
              offers an interpretation. You can inspect each cited fact and draw
              your own conclusion.
            </p>
            <h3>Your match journal</h3>
            <p>
              Opinions and learning history are stored in this browser.
              Requesting AI analysis sends your opinion and the selected match
              evidence to Gemini through our server.
            </p>
            <p>
              Match data by Cricsheet under{" "}
              <a href="/cricsheet-license.txt">ODC Attribution</a>.{" "}
              <a href="/venue-photo.txt">Venue photograph credits</a>.
            </p>
          </section>
        )}
        {journal.storageWarning && (
          <p role="status" className="notice">
            {journal.storageWarning}
          </p>
        )}
      </main>
      <footer>
        <span>FanInstinct · Data by Cricsheet</span>
        <button className="subtle" onClick={() => navigate("about")}>
          About &amp; sources
        </button>
      </footer>
    </div>
  );
}
export default App;
