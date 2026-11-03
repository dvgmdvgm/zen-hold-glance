// ==UserScript==
// @name           Hold to Glance
// @description    Hold the left mouse button on a link: a ring fills around the cursor and opens the link in Zen's Glance.
// @include        main
// ==/UserScript==

(() => {
  if (window.zenHoldGlance) return;

  const P = 'zen-hold-glance.';
  const SVG = 'http://www.w3.org/2000/svg';
  const prefs = Services.prefs;
  const pref = (name, def) => (prefs.getPrefType(P + name) === prefs.PREF_INT ? prefs.getIntPref(P + name) : def);

  // The page side reads the timing from here: content processes don't get every pref.
  const share = () => {
    Services.ppmm.sharedData.set('zen-hold-glance', { delay: pref('delay', 150), duration: pref('duration', 450) });
    Services.ppmm.sharedData.flush();
  };
  share();
  prefs.addObserver(P, share);
  window.addEventListener('unload', () => prefs.removeObserver(P, share), { once: true });

  // Firefox looks up the exports HoldGlanceParent / HoldGlanceChild by this actor name.
  try {
    ChromeUtils.registerWindowActor('HoldGlance', {
      parent: { esModuleURI: 'chrome://sine/content/zen-hold-glance/actors/HoldGlanceParent.sys.mjs' },
      child: {
        esModuleURI: 'chrome://sine/content/zen-hold-glance/actors/HoldGlanceChild.sys.mjs',
        events: {
          mousedown: { capture: true },
          mousemove: { capture: true },
          mouseup: { capture: true },
          dragstart: { capture: true },
          click: { capture: true },
        },
      },
      allFrames: true,
      messageManagerGroups: ['browsers'],
      safeForUntrustedWebProcess: true,
    });
  } catch (err) {
    // Every further window re-runs this file; the actor is already there.
    if (err?.name !== 'NotSupportedError') console.error('[Hold to Glance]', err);
  }

  const ring = document.createElement('div');
  ring.id = 'zen-hold-glance';
  ring.hidden = true;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 36 36');
  for (const cls of ['track', 'arc']) {
    const c = document.createElementNS(SVG, 'circle');
    c.setAttribute('class', cls);
    c.setAttribute('cx', '18');
    c.setAttribute('cy', '18');
    c.setAttribute('r', '15');
    c.setAttribute('pathLength', '100');
    svg.append(c);
  }
  ring.append(svg);
  document.body.append(ring);

  window.zenHoldGlance = {
    start({ x, y, delay, duration }) {
      ring.hidden = true; // display:none restarts the CSS animation
      ring.style.left = `${x / devicePixelRatio - mozInnerScreenX}px`;
      ring.style.top = `${y / devicePixelRatio - mozInnerScreenY}px`;
      ring.style.setProperty('--zhg-size', `${pref('size', 36)}px`);
      ring.style.setProperty('--zhg-delay', `${delay}ms`);
      ring.style.setProperty('--zhg-duration', `${duration}ms`);
      void ring.offsetWidth;
      ring.hidden = false;
    },
    cancel() {
      ring.hidden = true;
    },
    open(url, triggeringPrincipal) {
      ring.hidden = true;
      gZenGlanceManager.openGlance({ url, triggeringPrincipal });
    },
  };
})();
