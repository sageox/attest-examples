// "Clock card": a tiny custom card written for the BDD suite, the kind of file
// a person copies into Home Assistant's www folder by hand. It is user content
// (served at /local/attest-clock-card.js once a resource loads it), not a
// change to Home Assistant. Synthetic: it shows the browser's own time.
//
// It loads more than once when several resources point at it (each run adds
// its own, with a ?v= tag), so it defines itself and registers in the card
// picker only once.
const TAG = 'attest-clock-card';

class AttestClockCard extends HTMLElement {
  setConfig(config) {
    this._title = (config && config.title) || 'Clock card';
    this._draw();
  }

  // Home Assistant hands every card its state; the clock needs none of it.
  set hass(_hass) {}

  connectedCallback() {
    this._draw();
    this._timer = window.setInterval(() => this._tick(), 1000);
  }

  disconnectedCallback() {
    window.clearInterval(this._timer);
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, rows: 2 };
  }

  static getStubConfig() {
    return {};
  }

  _draw() {
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = '.time { font-size: 2em; padding: 0 16px 16px; font-variant-numeric: tabular-nums; }';
    const card = document.createElement('ha-card');
    // An attribute, never markup: the title comes from the card's configuration.
    card.setAttribute('header', this._title || 'Clock card');
    const time = document.createElement('div');
    time.className = 'time';
    card.append(time);
    this.shadowRoot.replaceChildren(style, card);
    this._tick();
  }

  _tick() {
    const time = this.shadowRoot && this.shadowRoot.querySelector('.time');
    if (time) time.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, AttestClockCard);

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === TAG)) {
  window.customCards.push({ type: TAG, name: 'Clock card', description: 'Shows the time, to the second.' });
}
