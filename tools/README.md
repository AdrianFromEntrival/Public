# Coffee Stain sandbox

A static copy of https://coffeestain.com used as a sandbox for planned
Entrival updates. It is hosted with GitHub Pages from the `docs/` folder.

- `docs/` - the website (static HTML, theme CSS/JS and fonts).
  Images, videos and documents are loaded from the original server;
  new media created for the sandbox is stored in `docs/assets/entrival/`.
- `docs/assets/entrival/entrival.css` - all sandbox styling (branding layer).
- `tools/mirror.py` - builds a fresh copy of the original site into `docs/`.
- `tools/brand.py` - applies the Entrival changes to the copy (idempotent).
- `tools/make_logos.py` - prepares web versions of the Entrival logos.

The Jobs page (`/careers/`) is intentionally not copied; links to it point to
the original website. Forms (contact, press release subscription) still
submit to the original server.

### Rebuilding the copy

```bash
python3 tools/mirror.py docs
python3 tools/brand.py docs
```

Note: re-mirroring overwrites manual edits made directly in `docs/` HTML
files; put changes that must survive a re-mirror into `tools/brand.py`.
