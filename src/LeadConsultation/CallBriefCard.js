import React, { useState } from "react";
import "./CallBriefCard.css";

export const DECISION_META = {
  ROUTE_TO_DOCTOR: { band: "Doctor first · don't sell", tag: "Doctor", sayLabel: "Say first" },
  ROUTE_TO_SUPPORT: { band: "Support handoff · don't sell", tag: "Support", sayLabel: "Only if they call in" },
  CALL_NOW: { band: "Call now", tag: "Call", sayLabel: "Say first" },
  CALL_LATER: { band: "Call later", tag: "Later", sayLabel: "Say first" },
  WHATSAPP_ONLY: { band: "WhatsApp only · no call", tag: "WhatsApp", sayLabel: "Send this message" },
  DO_NOT_CALL: { band: "Do not call", tag: "Skip", sayLabel: "" },
};

const shortDate = (iso) => {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};

const timeOf = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
};

// Saved briefs can contain fewer than three supported facts. Fill the remaining slots with
// existing brief metadata (or explicit missing details), without regenerating or inventing facts.
export function briefHighlights(brief) {
  const cards = [];
  const seen = new Set();
  const add = (card) => {
    const text = typeof card?.text === "string" ? card.text.trim() : "";
    const key = text.replace(/\s+/g, " ").toLowerCase();
    if (!text || seen.has(key) || cards.length === 3) return;
    seen.add(key);
    cards.push({ ...card, text });
  };
  for (const fact of Array.isArray(brief.glance) ? brief.glance : []) {
    // Order/shipment details still belong in source history, as before.
    if (!/^order\b/i.test(String(fact?.source || "").trim())) add(fact);
  }
  const stage = typeof brief.stage === "string" ? brief.stage.trim() : "";
  const language = typeof brief.language === "string" ? brief.language.trim() : "";
  if (stage) add({ text: `Stage: ${stage}`, source: "Saved brief" });
  if (language) add({ text: `Speak ${language}`, source: "Language" });
  const decision = DECISION_META[brief.decision];
  if (decision) add({ text: decision.band, source: "Call plan" });
  if (!stage) add({ text: "Stage not recorded", source: "Missing detail" });
  if (!language) add({ text: "Language not recorded", source: "Missing detail" });
  if (!decision) add({ text: "Call plan not recorded", source: "Missing detail" });
  return cards;
}

export default function CallBriefCard({ brief, onLog, onRefresh }) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState("");

  if (!brief) return null;
  const meta = DECISION_META[brief.decision] || DECISION_META.CALL_NOW;
  const showScript = brief.decision !== "DO_NOT_CALL" && brief.confidence !== "low";
  const callFacts = briefHighlights(brief);

  const copyOpener = async () => {
    try {
      await navigator.clipboard.writeText(brief.opener);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (_) {}
  };

  const log = async (outcome, index) => {
    if (!onLog || saving !== null) return;
    setSaving(index);
    setError("");
    try {
      await onLog(outcome);
      setSaved(index);
    } catch (e) {
      setError(e?.message || "Could not save. Try again.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <article className={`cb-card cb-${brief.decision}`}>
      <header className="cb-band">
        <strong>{meta.band}</strong>
        <span>{brief.when}</span>
      </header>

      <section className="cb-zone cb-dial">
        <div className="cb-zone-label">Before you dial</div>
        <div className="cb-who">
          <h3>{brief.patient?.name || "Unnamed patient"}</h3>
          {brief.patient?.meta && <span className="cb-meta">{brief.patient.meta}</span>}
          {brief.language && <span className="cb-lang">Speak {brief.language}</span>}
        </div>
        {brief.scenario?.title && <div className="cb-scenario"><strong>{brief.scenario.title}</strong><span>{brief.scenario.reason}</span></div>}
        {brief.goal?.trim() && <p className="cb-goal"><small>Goal</small>{brief.goal.trim()}</p>}
        {brief.goal?.trim() && brief.lines?.nextStep?.text?.trim() && (
          <dl className="cb-lines"><div className="cb-line"><dt>Next step</dt><dd>{brief.lines.nextStep.text.trim()}</dd></div></dl>
        )}
        <div className="cb-glance" aria-label="Call brief highlights">
          {callFacts.map((fact, index) => (
            <div className="cb-fact" key={index}>
              <strong>{fact.text}</strong>
              <small>{fact.source}{fact.date ? ` · ${shortDate(fact.date)}` : ""}</small>
            </div>
          ))}
        </div>
        {!brief.goal?.trim() && <dl className="cb-lines">
          {[
            ["situation", "Situation"],
            ["nextStep", "Next step"],
            ["trust", "Trust"],
          ].map(([key, label]) => (
            <div className="cb-line" key={key}>
              <dt>{label}</dt>
              <dd>{brief.lines?.[key]?.text?.trim() || "Not available. Refresh the call brief to load this detail."}</dd>
            </div>
          ))}
        </dl>}
        {brief.confidence === "low" && (
          <div className="cb-warn">Card not reliable{brief.gaps?.length ? `: ${brief.gaps.join(", ")}` : ""}. Check the lead history before calling.</div>
        )}
      </section>

      {showScript && (
        <section className="cb-zone">
          <div className="cb-zone-label">On the call</div>
          {brief.opener && (
            <div className="cb-say">
              <span className="cb-say-label">{meta.sayLabel}</span>
              <p>{brief.opener}</p>
              <button type="button" className="cb-btn" onClick={copyOpener}>{copied ? "Copied" : "Copy"}</button>
            </div>
          )}
          {brief.scenario && brief.agentActions?.length > 0 && (
            <ol className="cb-agent-actions" aria-label="Actions for this call">
              {brief.agentActions.slice(0, 4).map((item, index) => {
                const text = typeof item.action === 'string' ? item.action.trim() : '';
                const split = text.indexOf(' ');
                return <li key={item.id || index}><span className="cb-action-number" aria-hidden="true">{index + 1}</span><p>{split > 0 ? <><strong>{text.slice(0, split)}</strong>{text.slice(split)}</> : text}</p></li>;
              })}
            </ol>
          )}
          {brief.scenarioFocus?.text && !brief.offer && (
            <div className="cb-offer cb-scenario-focus"><span>{brief.scenarioFocus.label || 'Focus'}</span><b>{brief.scenarioFocus.text}</b></div>
          )}
          {brief.offer && (
            <div className="cb-offer">
              <span>Offer</span>
              <b>{brief.offer.product} {brief.offer.pack}</b>
              <span>{brief.offer.basis === "last_order" ? "same as last order" : "as advised in consultation"}{!brief.scenario ? ' · no extra discount' : ''}</span>
            </div>
          )}
          {brief.ifTheySay?.length > 0 && (
            <div className="cb-ifsay">
              <span className="cb-mini">If they say</span>
              {brief.ifTheySay.slice(0, 2).map((o, i) => (
                <div className="cb-ifrow" key={i}>
                  <q>{o.trigger}</q>
                  <span>{o.reply}</span>
                </div>
              ))}
            </div>
          )}
          {(brief.scenarioDont || brief.dont) && <div className="cb-dont"><strong>Don't: </strong>{brief.scenarioDont || brief.dont}</div>}
        </section>
      )}

      {brief.afterCall?.length > 0 && (
        <section className="cb-zone">
          <div className="cb-zone-label">After the call · tap one</div>
          <div className="cb-after">
            {brief.afterCall.map((a, i) => (
              <button
                type="button"
                key={i}
                className={`cb-btn cb-outcome${i === 0 ? " cb-primary" : ""}${saved === i ? " cb-saved" : ""}`}
                disabled={saving !== null || saved !== null}
                onClick={() => log(a, i)}
              >
                {saved === i ? "Saved ✓" : saving === i ? "Saving…" : a.label}
                <small>{a.leadStatus}{a.followUpOn ? ` · ${shortDate(a.followUpOn)}` : ""}</small>
              </button>
            ))}
          </div>
          {error && <div className="cb-error">{error}</div>}
        </section>
      )}

      <footer className="cb-foot">
        <span>Card made {timeOf(brief.generatedAt)}</span>
        {brief.hasNewActivity ? (
          <button type="button" className="cb-link" onClick={onRefresh}>New activity since this card · refresh</button>
        ) : (
          <span>No new activity since</span>
        )}
      </footer>
    </article>
  );
}
