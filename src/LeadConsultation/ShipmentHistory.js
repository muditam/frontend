import React from "react";
import "./CallBriefCard.css";

const timeOf = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
};

const dayOf = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) : "";
};

export default function ShipmentHistory({ shipments = [], orderFacts = [] }) {
  if (!shipments.length && !orderFacts.length) return null;

  const shipmentTime = shipment => Math.max(...[shipment.latestEventAt, shipment.sourceUpdatedAt]
    .map(value => Date.parse(value) || 0));
  const latestShipment = [...shipments].sort((a, b) => shipmentTime(b) - shipmentTime(a))[0];

  return (
    <section className="cb-shipments" aria-label="Shipment history">
      <div className="cb-shipment-title">
        <div><span>Source history</span><h3>Shipment history</h3></div>
        {shipments.length > 0 && <small>{shipments.length} {shipments.length === 1 ? "shipment" : "shipments"}</small>}
      </div>
      {orderFacts.length > 0 && (
        <div className="cb-glance">
          {orderFacts.map((fact, index) => (
            <div className="cb-fact" key={`${fact.source || "order"}-${index}`}>
              <strong>{fact.text}</strong>
              <small>{fact.source}{dayOf(fact.date) ? ` · ${dayOf(fact.date)}` : ""}</small>
            </div>
          ))}
        </div>
      )}
      {latestShipment && <>
        <div className="cb-shipment-latest">
          <div><small>Latest shipment</small><strong>{latestShipment.orderId || "Order ID unavailable"}</strong></div>
          <span>{latestShipment.status || "Tracking unavailable"}</span>
          {latestShipment.stale && <b>Update needed</b>}
        </div>
        <details className="cb-shipment-details"><summary><span>View shipment details and events</span><i aria-hidden="true">⌄</i></summary>
          <div className="cb-shipment-list">
          {shipments.map((shipment, index) => <article className="cb-shipment-card" key={shipment.orderId || index}>
            <header><div><small>Order</small><strong>{shipment.orderId || "ID unavailable"}</strong></div><span>{shipment.status || "Tracking unavailable"}</span></header>
            <dl>
              <div><dt>Tracking number</dt><dd>{shipment.trackingNumber || "Not available"}</dd></div>
              <div><dt>Latest event</dt><dd>{timeOf(shipment.latestEventAt) || "Time unavailable"}</dd></div>
              <div><dt>Courier updated</dt><dd>{timeOf(shipment.sourceUpdatedAt) || "Unknown"}</dd></div>
              <div><dt>Checked by LMS</dt><dd>{timeOf(shipment.fetchedAt) || "Unknown"}</dd></div>
            </dl>
            {shipment.stale && <div className="cb-warn">Tracking may be stale. Confirm the latest delivery status before advising the patient.</div>}
            {shipment.events?.length > 0 && <div className="cb-tracking-events"><h4>Tracking events</h4><ol>
              {shipment.events.map((event, i) => <li key={i}><span aria-hidden="true" /><div><strong>{event.status || "Status unavailable"}</strong><small>{timeOf(event.eventAt) || "Time unknown"}{event.location ? ` · ${event.location}` : ""}</small>{event.remarks && <p>{event.remarks}</p>}</div></li>)}
            </ol></div>}
          </article>)}
          </div>
        </details>
      </>}
    </section>
  );
}
