# Hold to Glance

Open links in [Zen Browser](https://zen-browser.app)'s Glance preview without a modifier key: press and hold the left mouse button on a link. A ring appears around the cursor and fills counter-clockwise; when it closes at the top, the link opens in Glance.

- Release before the ring closes: a normal click, the link opens as usual.
- Move the mouse or start dragging the link: cancelled.
- Modifier + click (Zen's own Glance shortcut) keeps working.
- The ring uses your theme's accent color.

## Settings

Zen settings → Sine Mods → Hold to Glance.

| Setting | Options |
| --- | --- |
| Hold before the ring appears | None to 400 ms (default 150 ms), so ordinary clicks never flash it. |
| Time for the ring to close | 250 ms to 1 s (default 450 ms). |
| Ring size | Small, medium, large. |

## Install

In Zen's settings open **Sine Mods**, paste `https://github.com/dvgmdvgm/zen-hold-glance` into the install-from-link field and install. Restart Zen once.

## Transparent Zen

With [Transparent Zen](https://www.sameerasw.com/zen) installed and on, its tab-switch animation and light tint leave the Glance window see-through. While it is on, this mod keeps every Glance window (held or modifier-clicked) and its page solid; the rest of Transparent Zen is untouched.

## Limits

Works on links, including linked images. Plain images and other elements without a link are left alone. Holding a link inside an open Glance does nothing.

## Development

`node --test test/hold-glance-child.test.mjs` runs the page-side logic against stubs.

## License

MIT
