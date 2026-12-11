import React, { useState } from "react";
import "./CallBriefCard.css";
import { getPatientAge } from "./missingCallDetails";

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

// Highlights are evidence, not another copy of the profile/header. It is better to show one useful
// recent fact than fill three slots with language, stage, call plan or generic placeholders.
export function briefHighlights(brief) {
  const cards = [];
  const seen = new Set();
  const seenEvents = new Set();
  const eventKey = (card, text) => {
    const kind = /\bdeliver(?:ed|y)\b/i.test(text) ? "delivered"
      : /\border(?:ed| created| placed)\b/i.test(text) ? "ordered"
      : "";
    if (!kind) return "";
    const suppliedDate = String(card?.date || "").match(/\d{4}-\d{2}-\d{2}/)?.[0];
    const writtenDate = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
    return suppliedDate || writtenDate ? `${kind}:${suppliedDate || writtenDate}` : "";
  };
  const add = (card) => {
    const text = typeof card?.text === "string" ? card.text.trim() : "";
    const key = text.replace(/\s+/g, " ").toLowerCase();
    const semanticKey = eventKey(card, text);
    const nonActionable = /^(?:see|check|view|open|review|refer to)\b.*\b(?:source history|patient record|lms record|history|details?|record)\b/i.test(text)
      || /^refresh\b.*\b(?:details?|history|record|latest)\b/i.test(text)
      || /^(?:details?|information|data)\s+(?:unavailable|not available|below)$/i.test(text);
    if (!text || nonActionable || seen.has(key) || (semanticKey && seenEvents.has(semanticKey)) || cards.length === 3) return;
    seen.add(key);
    if (semanticKey) seenEvents.add(semanticKey);
    cards.push({ ...card, text });
  };
  const scenarioReason = String(brief.scenario?.reason || "").trim();
  const genericScenarioReason = /^patient context matches\s*:/i.test(scenarioReason)
    || scenarioReason.toLowerCase() === String(brief.when || "").trim().toLowerCase()
    || scenarioReason.toLowerCase() === String(brief.reason || "").trim().toLowerCase();
  if (scenarioReason && !genericScenarioReason) add({ text: scenarioReason, source: "Recent history" });
  for (const fact of Array.isArray(brief.glance) ? brief.glance : []) {
    const source = String(fact?.source || "").trim();
    const text = String(fact?.text || "").trim();
    const duplicatesHeader = /^(?:language|saved brief|call plan|timing|missing detail)$/i.test(source)
      || /^(?:speak\s+|stage\s*:|call (?:now|later|back)$|do not call$|whatsapp only$)/i.test(text)
      || text.toLowerCase() === String(brief.language || "").trim().toLowerCase()
      || text.toLowerCase() === String(brief.stage || "").trim().toLowerCase()
      || text.toLowerCase() === String(brief.when || "").trim().toLowerCase();
    if (!duplicatesHeader) add(fact);
  }
  return cards;
}

export default function CallBriefCard({ brief, onLog, onRefresh, onViewMissingDetails, missingDetailsOpen = false }) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(null);
  const [localSaved, setLocalSaved] = useState(null);
  const [error, setError] = useState("");

  if (!brief) return null;
  const meta = DECISION_META[brief.decision] || DECISION_META.CALL_NOW;
  const showScript = brief.decision !== "DO_NOT_CALL" && brief.confidence !== "low";
  const isSafetyCard = brief.fallbackReason === "safety"
    || brief.scenario?.id === "SIDE_EFFECT_SAFETY";
  const showAgentGuidance = brief.decision !== "DO_NOT_CALL"
    && Boolean(brief.scenario)
    && brief.agentActions?.length > 0;
  const showOnCall = showScript || showAgentGuidance;
  const callFacts = briefHighlights(brief);
  const key = `${brief.patientId || brief.patient?.name}:${brief.version}`;
  const recorded = brief.savedOutcome;
  const sameDate = (a, b) => String(a || '').slice(0, 10) === String(b || '').slice(0, 10);
  const recordedIndex = recorded ? (brief.afterCall || []).findIndex(a => a.label === recorded.label && a.leadStatus === recorded.leadStatus && sameDate(a.followUpOn, recorded.followUpOn)) : -1;
  const saved = recordedIndex >= 0 ? recordedIndex : localSaved?.key === key ? localSaved.index : null;
  const warning = String(brief.scenarioDont || brief.dont || '').replace(/^(?:\s*don['’]?t\s*:\s*)+/i, '').trim();
  const patientAge = getPatientAge(brief.patient);

  const copyOpener = async () => {
    try {
      await navigator.clipboard.writeText(brief.opener);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (_) {}
  };

  const log = async (outcome, index) => {
    // After a failed change the server may or may not have stored it, so tapping the
    // shown choice sends it again to confirm it and clear the error.
    if (!onLog || saving !== null || (saved === index && !error)) return;
    setSaving(index);
    setError("");
    try {
      await onLog(outcome);
      setLocalSaved({ key, index });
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
          {patientAge && <span className="cb-age">{patientAge} years</span>}
          <div className="cb-context-actions">
            {brief.language && <span className="cb-lang">Speak {brief.language}</span>}
            {onViewMissingDetails && (
              <button
                type="button"
                className={`cb-missing-details${missingDetailsOpen ? " cb-missing-details-active" : ""}`}
                onClick={onViewMissingDetails}
                aria-expanded={missingDetailsOpen}
                aria-controls="missing-call-details-panel"
              >
                <span className="cb-missing-icon" aria-hidden="true">!</span>
                <span className="cb-missing-copy">
                  <small>{missingDetailsOpen ? "Details open" : "Important"}</small>
                  <span>{missingDetailsOpen ? "Hide missing details" : "Complete missing details"}</span>
                </span>
                <span className="cb-missing-arrow" aria-hidden="true">{missingDetailsOpen ? "×" : "→"}</span>
              </button>
            )}
          </div>
        </div>
        {brief.goal?.trim() && <p className="cb-goal"><small>Goal</small>{brief.goal.trim()}</p>}
        {brief.goal?.trim() && brief.lines?.nextStep?.text?.trim() && (
          <dl className="cb-lines"><div className="cb-line"><dt>Next step</dt><dd>{brief.lines.nextStep.text.trim()}</dd></div></dl>
        )}
        {callFacts.length > 0 && <div className="cb-glance" aria-label="Call brief highlights">
          {callFacts.map((fact, index) => <div className="cb-fact" key={index}>
            <strong>{fact.text}</strong>
            <small>{fact.source}{fact.date ? ` · ${shortDate(fact.date)}` : ""}</small>
          </div>)}
        </div>}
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
        {isSafetyCard ? (
          <div className="cb-warn">Safety alert{brief.gaps?.length ? `: ${brief.gaps.join(", ")}` : ""}. Confirm the reported details and follow the doctor-routing steps below.</div>
        ) : brief.confidence === "low" && (
          <div className="cb-warn">Card not reliable{brief.gaps?.length ? `: ${brief.gaps.join(", ")}` : ""}. Check the lead history before calling.</div>
        )}
      </section>

      {showOnCall && (
        <section className="cb-zone">
          <div className="cb-zone-label">On the call</div>
          {showScript && brief.opener && (
            <div className="cb-say">
              <span className="cb-say-label">{meta.sayLabel}</span>
              <p>{brief.opener}</p>
              <button type="button" className="cb-btn" onClick={copyOpener}>{copied ? "Copied" : "Copy"}</button>
            </div>
          )}
          {brief.scenario && brief.agentActions?.length > 0 && (
            <ol className="cb-agent-actions" aria-label="Actions for this call">
              {brief.agentActions.slice(0, 3).map((item, index) => {
                const text = typeof item.action === 'string' ? item.action.trim() : '';
                const split = text.indexOf(' ');
                return <li key={item.id || index}><span className="cb-action-number" aria-hidden="true">{index + 1}</span><p>{split > 0 ? <><strong>{text.slice(0, split)}</strong>{text.slice(split)}</> : text}</p></li>;
              })}
            </ol>
          )}
          {brief.scenarioFocus?.text && (!brief.offer || showAgentGuidance) && (
            <div className="cb-offer cb-scenario-focus"><span>{brief.scenarioFocus.label || 'Focus'}</span><b>{brief.scenarioFocus.text}</b></div>
          )}
          {showScript && brief.offer && (
            <div className="cb-offer">
              <span>Offer</span>
              <b>{brief.offer.product} {brief.offer.pack}</b>
              <span>{brief.offer.basis === "last_order" ? "same as last order" : "as advised in consultation"}{!brief.scenario ? ' · no extra discount' : ''}</span>
            </div>
          )}
          {showScript && brief.ifTheySay?.length > 0 && (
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
          {warning && <div className="cb-dont"><strong>Don't: </strong>{warning}</div>}
        </section>
      )}

      {brief.afterCall?.length > 0 && (
        <section className="cb-zone">
          <div className="cb-zone-label">After the call · tap one</div>
          <div className="cb-after">
            {brief.afterCall.slice(0, 3).map((a, i) => (
              <button
                type="button"
                key={i}
                className={`cb-btn cb-outcome${i === 0 && saved === null ? " cb-primary" : ""}${saved === i ? " cb-saved" : ""}`}
                disabled={saving !== null}
                aria-pressed={saved === i}
                onClick={() => log(a, i)}
              >
                <span className="cb-outcome-title">
                  {a.label}
                  {saving === i
                    ? <span className="cb-outcome-status">Saving…</span>
                    : saved === i && <span className="cb-outcome-tick" role="img" aria-label="Saved">✓</span>}
                </span>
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
