import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  afterCall: [
    { label: "Delivery confirmed", leadStatus: "Sales Done", followUpOn: null },
    { label: "Follow up on delivery", leadStatus: "Follow Up", followUpOn: "2026-11-20" },
    { label: "Patient unavailable", leadStatus: "CNP - Call Not Picked", followUpOn: null },
  ],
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
  expect(card.querySelector(".cb-glance").textContent).toContain("Asked about follow-up");
  expect(card.querySelector(".cb-glance").textContent).toContain("Call · 17 Nov");
  expect(card.textContent).toContain('Payment pending');
  expect(card.querySelector(".cb-say p").textContent).toBe(brief.opener);
  expect(card.querySelector(".cb-outcome").textContent).toContain(brief.afterCall[0].label);
  expect(card.querySelectorAll(".cb-outcome")).toHaveLength(3);
});

test.each(brief.afterCall)("saves the selected outcome: $label", async outcome => {
  const onLog = jest.fn().mockResolvedValue({ ...outcome, id: "saved-outcome" });
  render(<CallBriefCard brief={{ ...brief, patientId: "customer:1", version: 2 }} onLog={onLog} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: new RegExp(outcome.label, "i") })); });
  await waitFor(() => expect(onLog).toHaveBeenCalledWith(outcome));
  const chosen = screen.getByRole("button", { name: new RegExp(outcome.label, "i") });
  expect(chosen).toHaveAttribute("aria-pressed", "true");
  expect(chosen).toHaveTextContent(outcome.label);
  expect(screen.getByRole("img", { name: "Saved" })).toBeInTheDocument();
});

test("the saved outcome can be changed, and tapping it again does not save twice", async () => {
  const onLog = jest.fn().mockResolvedValue({});
  render(<CallBriefCard brief={{ ...brief, patientId: "customer:1", version: 2 }} onLog={onLog} />);
  const option = index => screen.getByRole("button", { name: new RegExp(brief.afterCall[index].label, "i") });
  await act(async () => { fireEvent.click(option(0)); });
  await act(async () => { fireEvent.click(option(0)); });
  expect(onLog).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.click(option(2)); });
  expect(onLog).toHaveBeenLastCalledWith(brief.afterCall[2]);
  expect(option(2)).toHaveAttribute("aria-pressed", "true");
  expect(option(0)).toHaveAttribute("aria-pressed", "false");
  expect(screen.getAllByRole("img", { name: "Saved" })).toHaveLength(1);
});

test("after a failed change, tapping the saved outcome saves it again and clears the error", async () => {
  const onLog = jest.fn()
    .mockResolvedValueOnce({})
    .mockRejectedValueOnce(new Error("Network down"))
    .mockResolvedValue({});
  render(<CallBriefCard brief={{ ...brief, patientId: "customer:1", version: 2 }} onLog={onLog} />);
  const option = index => screen.getByRole("button", { name: new RegExp(brief.afterCall[index].label, "i") });
  await act(async () => { fireEvent.click(option(0)); });
  await act(async () => { fireEvent.click(option(2)); });
  expect(screen.getByText("Network down")).toBeInTheDocument();
  expect(option(0)).toHaveAttribute("aria-pressed", "true");
  await act(async () => { fireEvent.click(option(0)); });
  expect(onLog).toHaveBeenCalledTimes(3);
  expect(onLog).toHaveBeenLastCalledWith(brief.afterCall[0]);
  expect(screen.queryByText("Network down")).toBeNull();
  expect(option(0)).toHaveAttribute("aria-pressed", "true");
});

test("keeps the goal visible when low confidence hides the script", () => {
  const card = renderCard({ ...brief, confidence: "low" });
  expect(card.querySelector(".cb-goal").textContent).toContain(brief.goal);
  expect(card.querySelector(".cb-say")).toBeNull();
  expect(card.querySelector(".cb-warn")).not.toBeNull();
});

test("keeps three supplied actions visible on a low-confidence callable brief", () => {
  const card = renderCard({
    ...brief,
    confidence: "low",
    scenario: { id: "ORDER_DELIVERED_STARTED", title: "Order delivered" },
    agentActions: [
      { id: "confirm", action: "Confirm receipt and treatment start date" },
      { id: "usage", action: "Explain approved product usage" },
      { id: "follow-up", action: "Agree the next follow-up date" },
    ],
    opener: "This generated opener should remain hidden",
    offer: { product: "KJF", pack: "30 days", basis: "last_order" },
  });
  expect(card.querySelectorAll(".cb-agent-actions li")).toHaveLength(3);
  expect(card.textContent).toContain("Confirm receipt and treatment start date");
  expect(card.textContent).toContain("Explain approved product usage");
  expect(card.textContent).toContain("Agree the next follow-up date");
  expect(card.querySelector(".cb-say")).toBeNull();
  expect(card.querySelector(".cb-offer:not(.cb-scenario-focus)")).toBeNull();
});

test("shows three relevant safety actions on a low-confidence doctor card without sales scripting", () => {
  const safetyBrief = {
    ...brief,
    decision: "ROUTE_TO_DOCTOR",
    confidence: "low",
    fallbackReason: "safety",
    gaps: ["Possible symptom reported on a call; doctor card shown"],
    scenario: { id: "SIDE_EFFECT_SAFETY", title: "Possible symptom reported" },
    agentActions: [
      { id: "capture", action: "Capture the reported symptoms and timing" },
      { id: "urgent", action: "Advise urgent care if emergency symptoms are present" },
      { id: "route", action: "Route to the doctor or health expert" },
    ],
    scenarioFocus: { label: "Focus", text: "Protect the patient and route for qualified review" },
    scenarioDont: "Do not give medical advice or continue the sales flow",
    opener: "Buy another pack today",
    offer: { product: "KJF", pack: "30 days", basis: "last_order" },
    ifTheySay: [{ trigger: "I feel unwell", reply: "Buy now" }],
  };
  const card = renderCard(safetyBrief);
  expect(card.querySelector(".cb-warn").textContent).toContain("Safety alert");
  expect(card.querySelector(".cb-warn").textContent).not.toContain("Card not reliable");
  expect(card.querySelectorAll(".cb-agent-actions li")).toHaveLength(3);
  expect(card.textContent).toContain("Capture the reported symptoms and timing");
  expect(card.textContent).toContain("Advise urgent care if emergency symptoms are present");
  expect(card.textContent).toContain("Route to the doctor or health expert");
  expect(card.textContent).toContain("Protect the patient and route for qualified review");
  expect(card.textContent).toContain("Do not give medical advice or continue the sales flow");
  expect(card.querySelector(".cb-say")).toBeNull();
  expect(card.querySelector(".cb-offer:not(.cb-scenario-focus)")).toBeNull();
  expect(card.querySelector(".cb-ifsay")).toBeNull();
  expect(card.textContent).not.toContain("Buy another pack today");
});

test("does not invent highlight filler for older cards without facts", () => {
  const card = renderCard({ ...brief, goal: undefined, glance: undefined });
  expect(card.querySelector(".cb-goal")).toBeNull();
  expect(Array.from(card.querySelectorAll("dt"), node => node.textContent)).toEqual(["Situation", "Next step", "Trust"]);
  expect(Array.from(card.querySelectorAll("dd"), node => node.textContent)).toEqual([
    brief.lines.situation.text, brief.lines.nextStep.text, brief.lines.trust.text,
  ]);
  expect(card.querySelectorAll(".cb-fact")).toHaveLength(0);
  expect(renderCard(null).innerHTML).toBe("");
});

test.each([0, 1, 2, 3])("renders only the %i supported history facts", (count) => {
  const glance = [
    { text: "Follow-up on 8 December", source: "Follow-up", date: "2026-12-08" },
    { text: "Asked about the diet plan", source: "Call", date: "2026-12-02" },
    { text: "Requested a callback", source: "WhatsApp", date: "2026-12-02" },
  ].slice(0, count);
  const card = renderCard({ ...brief, glance, stage: "Follow Up", language: "Hindi" });
  const highlights = Array.from(card.querySelectorAll(".cb-fact strong"), node => node.textContent);
  expect(highlights).toEqual(glance.map(fact => fact.text));
  expect(card.textContent).not.toContain("Stage not recorded");
  expect(card.textContent).not.toContain("Language not recorded");
});

test("leaves highlights empty for an empty older brief and does not change its data", () => {
  const value = { patient: { name: "Older patient" }, glance: [] };
  const before = JSON.stringify(value);
  const card = renderCard(value);
  expect(card.querySelectorAll(".cb-fact")).toHaveLength(0);
  expect(JSON.stringify(value)).toBe(before);
});

test("ignores empty, repeated and header facts while retaining useful order history", () => {
  const card = renderCard({ ...brief, language: "Hindi", glance: [
    null, { text: "  " }, { text: "Follow-up on 8 December", source: "Follow-up" },
    { text: " follow-up on 8 December ", source: "Call" }, ...brief.glance,
  ] });
  expect(card.querySelectorAll(".cb-fact")).toHaveLength(2);
  expect(Array.from(card.querySelectorAll(".cb-fact strong"), node => node.textContent)).toEqual([
    "Follow-up on 8 December", "Payment pending",
  ]);
});

test("removes navigation filler from saved highlights while keeping useful patient facts", () => {
  const card = renderCard({ ...brief, glance: [
    { text: "See source history below", source: "Patient record" },
    { text: "Check the LMS record", source: "Patient record" },
    { text: "Refresh for latest details", source: "Patient record" },
    { text: "Payment pending", source: "Order", date: "2026-11-17" },
  ] });
  expect([...card.querySelectorAll(".cb-fact strong")].map(node => node.textContent)).toEqual(["Payment pending"]);
});

test("keeps a relevant order fact in highlights and detailed shipment history in source history", () => {
  const shipments=[{ orderId: "MA1", status: "RTO Delivered", stale: true,
    sourceUpdatedAt: "2026-11-18T10:00:00Z", fetchedAt: "2026-11-20T10:00:00Z",
    events: [{ status: "Failed delivery attempt", eventAt: "2026-11-18T10:00:00Z" }] }];
  const card=renderCard({...brief,shipments});
  expect(card.querySelector('.cb-shipments')).toBeNull();
  expect(card.textContent).not.toContain('MA1');
  expect(card.textContent).toContain('Payment pending');
  const history=document.createElement('div');
  history.innerHTML=renderToStaticMarkup(<ShipmentHistory shipments={shipments} orderFacts={brief.glance}/>);
  expect(history.querySelector('.cb-shipment-latest').textContent).toContain("MA1");
  expect(history.querySelector('.cb-shipment-latest').textContent).toContain("RTO Delivered");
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
  expect(card.querySelector(".cb-shipment-latest").textContent).toContain("MA2");
  expect(card.querySelector(".cb-shipment-latest").textContent).toContain("Delivered");
  expect(card.querySelector(".cb-shipment-details").open).toBe(false);
  expect(card.querySelectorAll(".cb-shipment-latest")).toHaveLength(1);
});

test('renders stored scenario actions and guidance without inventing scenario data for legacy briefs', () => {
  const scenarioBrief = { ...brief, scenario: { title: 'Treatment started', reason: 'Delivery confirmed' },
    agentActions: [{ id: 'action-1', action: 'Ask when treatment started' }, { id: 'action-2', action: 'Confirm receipt' }, { id: 'action-3', action: 'Agree next review' }, { id: 'action-4', action: 'Legacy fourth action' }],
    scenarioFocus: { label: 'Focus', text: 'Confirm start and baseline' }, scenarioDont: 'Do not change medicines', offer: null };
  const container = renderCard(scenarioBrief);
  expect(container.querySelectorAll('.cb-agent-actions li')).toHaveLength(3);
  expect(container.textContent).not.toContain('Legacy fourth action');
  expect(container.querySelector('.cb-scenario')).toBeNull();
  expect([...container.querySelectorAll('.cb-fact strong')].map(node => node.textContent)).toContain('Delivery confirmed');
  expect(container.textContent).toContain('Confirm start and baseline');
  expect(container.textContent).toContain('Do not change medicines');
  expect(renderCard(brief).querySelector('.cb-agent-actions')).toBeNull();
});

test('hides scenario metadata and moves only concrete evidence into the history cards', () => {
  const card = renderCard({ ...brief, scenario: {
    title: 'Order delivered / treatment started',
    reason: 'Order MA167495 delivered 2026-11-23',
  } });
  expect(card.querySelector('.cb-scenario')).toBeNull();
  expect(card.textContent).not.toContain('Order delivered / treatment started');
  expect([...card.querySelectorAll('.cb-fact strong')].map(node => node.textContent)[0]).toBe('Order MA167495 delivered 2026-11-23');
});

test('shows one card when scenario and history describe the same delivery event', () => {
  const card = renderCard({ ...brief, scenario: {
    title: 'Order delivered / treatment started',
    reason: 'Order MA168161 delivered 2026-11-26',
  }, glance: [
    { text: 'Order delivered November 26', source: 'Order', date: '2026-11-26' },
    { text: 'Patient asked about dosage', source: 'WhatsApp', date: '2026-11-27' },
  ] });
  expect([...card.querySelectorAll('.cb-fact strong')].map(node => node.textContent)).toEqual([
    'Order MA168161 delivered 2026-11-26',
    'Patient asked about dosage',
  ]);
});


test('shows one warning prefix even for older prefixed values', () => {
  const card = renderCard({ ...brief, dont: "Don't: Don't: Do not invent dates" });
  expect(card.querySelector('.cb-dont').textContent).toBe("Don't: Do not invent dates");
});
test('does not use generic patient context as highlight filler', () => {
  const card = renderCard({ ...brief, language: 'English', stage: 'New', glance: [], contextHighlight: { text: 'Delivery not confirmed', source: 'Patient context' } });
  expect(card.querySelectorAll('.cb-fact')).toHaveLength(0);
});
test('removes language, stage and call-plan duplicates from otherwise useful history', () => {
  const card = renderCard({ ...brief, language: 'English', stage: 'Call Back', glance: [
    { text: 'Speak English', source: 'Language' },
    { text: 'Stage: Call Back', source: 'Saved brief' },
    { text: 'Call back', source: 'Call plan' },
    { text: 'Father test decision pending', source: 'WhatsApp', date: '2026-12-03' },
  ] });
  expect([...card.querySelectorAll('.cb-fact strong')].map(node => node.textContent)).toEqual(['Father test decision pending']);
});
test('restores Saved from the server outcome for the current brief', () => {
  const value = { ...brief, version: 3, savedOutcome: { ...brief.afterCall[0], briefVersion: 3 } };
  const card = renderCard(value);
  expect(card.querySelector('.cb-outcome').textContent).toContain(brief.afterCall[0].label);
  expect(card.querySelector('.cb-outcome').getAttribute('aria-pressed')).toBe('true');
  expect(card.querySelector('.cb-outcome').disabled).toBe(false);
});

test.each([
  ['no scenario', {}],
  ['do not call', { decision: 'DO_NOT_CALL' }],
  ['low confidence', { confidence: 'low' }],
])('shows the three actions once on a card with %s', (_, change) => {
  const card = renderCard({ ...brief, ...change,
    agentActions: [{ id: 'action-1', action: 'Check the record' }, { id: 'action-2', action: 'Confirm details' }, { id: 'action-3', action: 'Agree next step' }] });
  expect(card.querySelectorAll('.cb-agent-actions li')).toHaveLength(3);
});
