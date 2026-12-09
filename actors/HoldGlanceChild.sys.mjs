// Content side of Hold to Glance: notices a still left-button hold on a link and tells the window.
const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  BrowserUtils: 'resource://gre/modules/BrowserUtils.sys.mjs',
});

// Same jitter allowance Zen's own glance click uses.
const MOVE_PX = 4;
// Listened to only while a hold runs, so ordinary mouse moves never reach this actor.
const HOLD_EVENTS = ['mousemove', 'mouseup', 'dragstart'];
// System group: the page's own listeners cannot hide these events from the hold.
const LISTEN = { capture: true, mozSystemGroup: true };

export class HoldGlanceChild extends JSWindowActorChild {
  #timer = null;
  #start = null;
  #fired = false;

  handleEvent(e) {
    switch (e.type) {
      case 'mousedown':
        this.#cancel();
        this.#fired = false;
        this.#down(e);
        break;
      case 'mousemove':
        if (this.#start && Math.hypot(e.screenX - this.#start.x, e.screenY - this.#start.y) > MOVE_PX) this.#cancel();
        break;
      case 'mouseup':
      case 'dragstart':
        this.#cancel();
        break;
      case 'click':
        // The glance is open; the release must not also follow the link.
        if (this.#fired) {
          this.#fired = false;
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        break;
    }
  }

  #down(e) {
    if (e.button !== 0 || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
    const [href] = lazy.BrowserUtils.hrefAndLinkNodeForClickEvent(e);
    if (!href || /^javascript:/i.test(href)) return;
    const { delay = 150, duration = 450 } = Services.cpmm.sharedData.get('zen-hold-glance') ?? {};
    const win = this.contentWindow;
    const dpr = win.devicePixelRatio;
    this.#start = { x: e.screenX, y: e.screenY };
    for (const type of HOLD_EVENTS) win.addEventListener(type, this, LISTEN);
    // Device pixels: the window converts them with its own scale, whatever the page zoom.
    this.sendAsyncMessage('HoldGlance:start', { x: e.screenX * dpr, y: e.screenY * dpr, delay, duration });
    this.#timer = win.setTimeout(() => {
      this.#timer = null;
      this.#stopListening();
      this.#fired = true;
      this.sendAsyncMessage('HoldGlance:open', { url: href });
    }, delay + duration);
  }

  #stopListening() {
    if (!this.#start) return;
    this.#start = null;
    for (const type of HOLD_EVENTS) this.contentWindow?.removeEventListener(type, this, LISTEN);
  }

  #cancel() {
    this.#stopListening();
    if (this.#timer === null) return;
    this.contentWindow?.clearTimeout(this.#timer);
    this.#timer = null;
    this.sendAsyncMessage('HoldGlance:cancel', {});
  }
}
