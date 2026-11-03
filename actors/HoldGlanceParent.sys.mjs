// Window side of Hold to Glance: hands the page's messages to the browser window's script.
export class HoldGlanceParent extends JSWindowActorParent {
  receiveMessage({ name, data }) {
    const hold = this.browsingContext.topChromeWindow?.zenHoldGlance;
    if (!hold) return;
    switch (name) {
      case 'HoldGlance:start':
        hold.start(data);
        break;
      case 'HoldGlance:cancel':
        hold.cancel();
        break;
      case 'HoldGlance:open':
        // The principal comes from this process, not from the page's message.
        hold.open(String(data.url), this.manager.documentPrincipal);
        break;
    }
  }
}
