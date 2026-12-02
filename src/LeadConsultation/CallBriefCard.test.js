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
  expect(card.querySelectorAll(".cb-fact")).toHaveLength(0);
  expect(renderCard(null).innerHTML).toBe("");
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
