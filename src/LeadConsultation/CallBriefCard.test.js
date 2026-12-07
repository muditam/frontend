import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CallBriefCard from "./CallBriefCard";
import ShipmentHistory from './ShipmentHistory';

const brief = {
  patient: { name: "Example patient" },
  decision: "CALL_LATER",
  when: "Follow-up 20 Nov",
  confidence: "medium",
  goal: "Confirm delivery and payment",
  glance: [{ text: "Payment pending", source: "Order", date: "2026-11-17" }],
  lines: {
    situation: { text: "The order is awaiting delivery and payment.", evidence: ["e1"] },
    nextStep: { text: "Confirm delivery and payment at the scheduled follow-up.", evidence: ["e1", "e2"] },
    trust: { text: "Acknowledge the delay before discussing another purchase.", evidence: ["e1"] },
  },
  opener: "Hello, I am calling about your order.",
  afterCall: [{ label: "Follow up on delivery", leadStatus: "Follow Up", followUpOn: "2026-11-20" }],
};

function renderCard(value) {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<CallBriefCard brief={value} />);
  return container;
}

test("renders goal and sourced facts while keeping the script and outcomes", () => {
  const card = renderCard({...brief,glance:[...brief.glance,{text:'Asked about follow-up',source:'Call',date:'2026-11-17'}]});
  expect(card.querySelectorAll(".cb-lines dd")).toHaveLength(1);
  expect(card.querySelector(".cb-lines dd").textContent).toBe(brief.lines.nextStep.text);
  expect(card.querySelector(".cb-goal").textContent).toContain(brief.goal);
  expect(card.querySelector(".cb-fact").textContent).toContain("Asked about follow-up");
  expect(card.querySelector(".cb-fact small").textContent).toContain("Call · 17 Nov");
  expect(card.textContent).not.toContain('Payment pending');
  expect(card.querySelector(".cb-say p").textContent).toBe(brief.opener);
  expect(card.querySelector(".cb-outcome").textContent).toContain(brief.afterCall[0].label);
});

test("keeps the goal visible when low confidence hides the script", () => {
  const card = renderCard({ ...brief, confidence: "low" });
  expect(card.querySelector(".cb-goal").textContent).toContain(brief.goal);
  expect(card.querySelector(".cb-say")).toBeNull();
  expect(card.querySelector(".cb-warn")).not.toBeNull();
});

test("shows a refresh hint for older cards without goal or facts", () => {
  const card = renderCard({ ...brief, goal: undefined, glance: undefined });
  expect(card.querySelector(".cb-goal")).toBeNull();
  expect(Array.from(card.querySelectorAll("dt"), node => node.textContent)).toEqual(["Situation", "Next step", "Trust"]);
  expect(Array.from(card.querySelectorAll("dd"), node => node.textContent)).toEqual([
    brief.lines.situation.text, brief.lines.nextStep.text, brief.lines.trust.text,
  ]);
  expect(card.querySelectorAll(".cb-fact")).toHaveLength(3);
  expect(renderCard(null).innerHTML).toBe("");
});

test.each([0, 1, 2, 3])("always renders three highlights with %i supported call facts", (count) => {
  const glance = [
    { text: "Follow-up on 8 December", source: "Follow-up", date: "2026-12-08" },
    { text: "Asked about the diet plan", source: "Call", date: "2026-12-02" },
    { text: "Requested a callback", source: "WhatsApp", date: "2026-12-02" },
  ].slice(0, count);
  const card = renderCard({ ...brief, glance, stage: "Follow Up", language: "Hindi" });
  const highlights = Array.from(card.querySelectorAll(".cb-fact strong"), node => node.textContent);
  expect(highlights).toHaveLength(3);
  expect(highlights.slice(0, count)).toEqual(glance.map(fact => fact.text));
  if (count === 1) expect(highlights).toEqual(["Follow-up on 8 December", "Stage: Follow Up", "Follow-up 20 Nov"]);
  expect(card.textContent).not.toContain("Stage not recorded");
  expect(card.textContent).not.toContain("Language not recorded");
});

test("shows honest missing details for an empty older brief and does not change its data", () => {
  const value = { patient: { name: "Older patient" }, glance: [] };
  const before = JSON.stringify(value);
  const card = renderCard(value);
  expect(Array.from(card.querySelectorAll(".cb-fact strong"), node => node.textContent)).toEqual([
    "Stage not recorded", "Patient context not recorded", "Call plan not recorded",
  ]);
  expect(JSON.stringify(value)).toBe(before);
});

test("ignores empty and repeated facts without moving shipment details back into highlights", () => {
  const card = renderCard({ ...brief, language: "Hindi", glance: [
    null, { text: "  " }, { text: "Follow-up on 8 December", source: "Follow-up" },
    { text: " follow-up on 8 December ", source: "Call" }, ...brief.glance,
  ] });
  expect(card.querySelectorAll(".cb-fact")).toHaveLength(3);
  expect(Array.from(card.querySelectorAll(".cb-fact strong"), node => node.textContent)).toEqual([
    "Follow-up on 8 December", "Follow-up 20 Nov", "Call later",
  ]);
  expect(card.textContent).not.toContain("Payment pending");
});

test("keeps shipments and order facts out of the top card but available in source history", () => {
  const shipments=[{ orderId: "MA1", status: "RTO Delivered", stale: true,
    sourceUpdatedAt: "2026-11-18T10:00:00Z", fetchedAt: "2026-11-20T10:00:00Z",
    events: [{ status: "Failed delivery attempt", eventAt: "2026-11-18T10:00:00Z" }] }];
  const card=renderCard({...brief,shipments});
  expect(card.querySelector('.cb-shipments')).toBeNull();
  expect(card.textContent).not.toContain('MA1');
  const history=document.createElement('div');
  history.innerHTML=renderToStaticMarkup(<ShipmentHistory shipments={shipments} orderFacts={brief.glance}/>);
  expect(history.textContent).toContain("MA1 · RTO Delivered");
  expect(history.textContent).toContain("Tracking may be stale");
  expect(history.textContent).toContain("Failed delivery attempt");
  expect(history.textContent).toContain('Payment pending');
  expect(history.textContent).toContain('Order · 17 Nov');
});

test("shows only the latest shipment summary above collapsed details", () => {
  const card = document.createElement('div');
  card.innerHTML=renderToStaticMarkup(<ShipmentHistory shipments={[
    { orderId: "MA1", status: "In Transit", latestEventAt: "2026-11-18T10:00:00Z" },
    { orderId: "MA2", status: "Delivered", latestEventAt: "2026-11-20T10:00:00Z" },
  ]}/>);
  expect(card.querySelector(".cb-shipments > p").textContent).toBe("MA2 · Delivered");
  expect(card.querySelector(".cb-shipments > details").open).toBe(false);
  expect(card.querySelectorAll(".cb-shipments > p")).toHaveLength(1);
});

test('renders stored scenario actions and guidance without inventing scenario data for legacy briefs', () => {
  const scenarioBrief = { ...brief, scenario: { title: 'Treatment started', reason: 'Delivery confirmed' },
    agentActions: [{ id: 'action-1', action: 'Ask when treatment started' }, { id: 'action-2', action: 'Confirm receipt' }, { id: 'action-3', action: 'Agree next review' }],
    scenarioFocus: { label: 'Focus', text: 'Confirm start and baseline' }, scenarioDont: 'Do not change medicines', offer: null };
  const container = renderCard(scenarioBrief);
  expect(container.querySelectorAll('.cb-agent-actions li')).toHaveLength(3);
  expect(container.textContent).toContain('Treatment started');
  expect(container.textContent).toContain('Confirm start and baseline');
  expect(container.textContent).toContain('Do not change medicines');
  expect(renderCard(brief).querySelector('.cb-agent-actions')).toBeNull();
});


test('shows one warning prefix even for older prefixed values', () => {
  const card = renderCard({ ...brief, dont: "Don't: Don't: Do not invent dates" });
  expect(card.querySelector('.cb-dont').textContent).toBe("Don't: Do not invent dates");
});
test('uses patient context instead of a duplicate language highlight', () => {
  const card = renderCard({ ...brief, language: 'English', stage: 'New', glance: [], contextHighlight: { text: 'Delivery not confirmed', source: 'Patient context' } });
  expect([...card.querySelectorAll('.cb-fact strong')].map(e => e.textContent)).toEqual(['Stage: New', 'Delivery not confirmed', 'Call later']);
});
test('restores Saved from the server outcome for the current brief', () => {
  const value = { ...brief, version: 3, savedOutcome: { ...brief.afterCall[0], briefVersion: 3 } };
  const card = renderCard(value);
  expect(card.querySelector('.cb-outcome').textContent).toContain('Saved ✓');
  expect(card.querySelector('.cb-outcome').disabled).toBe(true);
});
