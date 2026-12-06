// Run with: node --test tests/test_card_sort.mjs (Node.js 22 or newer).
import assert from "node:assert/strict";
import { test } from "node:test";

class ElementStub {
  constructor() {
    this.listeners = {};
    this.style = {};
  }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  focus() { this.focused = true; }
}

class ShadowRootStub {
  set innerHTML(html) {
    this.html = html;
    this.select = html.includes('class="sort-select"') ? new ElementStub() : null;
    this.svg = new ElementStub();
    this.wrap = html.includes('class="map-wrap"') ? new ElementStub() : null;
    if (this.wrap) this.wrap.querySelector = (selector) =>
      selector === "svg" ? this.svg : new ElementStub();
  }
  querySelector(selector) {
    return selector === ".sort-select" ? this.select : selector === ".map-wrap" ? this.wrap : null;
  }
}

globalThis.HTMLElement = class {
  attachShadow() { this.shadowRoot = new ShadowRootStub(); }
};
const elements = new Map();
globalThis.customElements = {
  get: (name) => elements.get(name),
  define: (name, element) => elements.set(name, element),
};
globalThis.window = {};
await import("../custom_components/crowdsec/www/crowdsec-card.js");

const decisions = [
  { value: "short", country: "FR", duration: "1h", scenario: "short" },
  { value: "grouped", country: "FR", duration: "2h", scenario: "first" },
  { value: "unknown", country: "FR", duration: "invalid" },
  { value: "long", country: "US", duration: "48h" },
  { value: "grouped", country: "FR", duration: "24h", scenario: "second" },
];
const entity = "sensor.crowdsec_active_decisions";
const state = (data = decisions) => ({ attributes: { decisions: data, geolocation: true } });
const ips = (card) => [...card.shadowRoot.html.matchAll(/<span class="ip">([^<]+)<\/span>/g)].map((m) => m[1]);
const render = async (card) => { card._invalidate(); await Promise.resolve(); };

function makeCard(view = "list", lang = "en") {
  const card = new (elements.get("crowdsec-card"))();
  card.isConnected = true;
  card.setConfig({ view });
  card.hass = { states: { [entity]: state() }, language: lang };
  return card;
}

test("sorts grouped IPs by their longest remaining duration and keeps the selection on updates", async () => {
  const card = makeCard();
  await render(card);
  assert.deepEqual(ips(card), ["long", "grouped", "short", "unknown"]);
  assert.match(card.shadowRoot.html, /×2/);

  card.shadowRoot.select.value = "shortest";
  card.shadowRoot.select.listeners.change();
  await render(card);
  assert.deepEqual(ips(card), ["short", "grouped", "long", "unknown"]);
  assert.match(card.shadowRoot.html, /value="shortest" selected/);
  assert.equal(card.shadowRoot.select.focused, true);

  card.hass = { states: { [entity]: state([...decisions, { value: "new", duration: "30m" }]) }, language: "en" };
  await render(card);
  assert.deepEqual(ips(card), ["new", "short", "grouped", "long", "unknown"]);
});

test("country filtering composes with sorting and map-only view has no selector", async () => {
  const card = makeCard("auto", "fr");
  await render(card);
  assert.match(card.shadowRoot.html, /Trier par durée restante/);
  card.shadowRoot.select.value = "shortest";
  card.shadowRoot.select.listeners.change();
  await render(card);
  card.shadowRoot.svg.listeners.click({ target: { closest: () => ({ dataset: { cc: "FR", count: "3" } }) } });
  await render(card);
  assert.deepEqual(ips(card), ["short", "grouped", "unknown"]);

  const map = makeCard("map");
  await render(map);
  assert.equal(map.shadowRoot.select, null);
});
