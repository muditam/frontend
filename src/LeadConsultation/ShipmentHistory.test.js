const fs = require("fs");
const path = require("path");

// jsdom does not resolve CSS variables, so check the rule that defines them covers this section.
test("shipment history is inside the scope that defines the warning colours", () => {
  const css = fs.readFileSync(path.join(__dirname, "CallBriefCard.css"), "utf8");
  const rule = css.match(/([^{}]*)\{[^{}]*--cb-wait-soft:[^{}]*\}/)[1];
  expect(rule.split(",").map(selector => selector.trim().split("\n").pop())).toContain(".cb-shipments");
});
