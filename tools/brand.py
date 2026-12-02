#!/usr/bin/env python3
"""
Applies the Entrival sandbox changes on top of the mirrored Coffee Stain pages.

Run after tools/mirror.py. The script is idempotent: every inserted element
carries a ``data-entrival`` attribute and is skipped if already present, so it
can be re-run safely (e.g. after re-mirroring the site).

Changes applied
---------------
* Every page:
  - loads assets/entrival/entrival.css (branding layer),
  - top bar: Entrival logo (with the dotted bar) next to the Coffee Stain logo,
  - footer: Golden Division logo next to the Coffee Stain footer logo.
* Welcome to Bloxburg (game/welcome-to-bloxburg/):
  - hero button "Buy Now" -> "Play Now", linking to the game on Roblox,
  - "Developed By" section gets a separate Entrival tile next to the studio tile.

The "Part of Entrival" badge is styled in entrival.css but not placed yet.

Usage:
    python3 tools/brand.py [docs-dir]      (default: docs)
"""

import os
import posixpath
import re
import sys

ASSET_DIR = "assets/entrival"
BLOXBURG = "game/welcome-to-bloxburg/index.html"
BLOXBURG_PLAY_URL = "https://www.roblox.com/games/185655149/Welcome-to-Bloxburg"


def prefix_for(rel_file):
    """Relative prefix from a page file to the site root ('' / '../' ...)."""
    depth = rel_file.count("/")
    return "../" * depth


def add_stylesheet(html, root):
    if 'data-entrival="css"' in html:
        return html
    tag = (f'\t<link rel="stylesheet" data-entrival="css" '
           f'href="{root}{ASSET_DIR}/entrival.css">\n')
    return html.replace("</head>", tag + "</head>", 1)


def add_header_mark(html, root):
    """
    Put the Entrival bar logo inside the top-bar logo pill.

    Both logos are wrapped in one .entrival-header-group so the hover effect
    scales them together (the theme's own effect scales only the Coffee Stain
    SVG, which would then overlap the Entrival logo).
    """
    if 'class="entrival-header-group"' in html:
        return html
    mark = (
        f'<span class="entrival-header-mark" data-entrival="header">'
        f'<img src="{root}{ASSET_DIR}/entrival-bar-light.webp" '
        f'alt="Entrival" width="784" height="800" decoding="async">'
        f'</span>'
    )
    # Pages branded by an earlier version: drop the old ungrouped mark first.
    html = re.sub(r'\s*<span class="entrival-header-mark" data-entrival="header"><img[^>]*></span>', "", html, count=1)
    html = html.replace(" data-entrival-header", "", 1)

    # <a ... class="header-logo ..."><span class="logo-wrap relative"><svg/></span></a>
    pattern = re.compile(
        r'(<a\b[^>]*class="header-logo[^"]*")([^>]*>)\s*(<span class="logo-wrap[^"]*">.*?</span>)',
        re.S,
    )
    html, n = pattern.subn(
        lambda m: (
            m.group(1) + " data-entrival-header" + m.group(2)
            + '\n\t\t\t<span class="entrival-header-group">'
            + m.group(3) + "\n\t\t\t" + mark + "</span>"
        ),
        html,
        count=1,
    )
    if n == 0:
        print("    (no header logo found)")
    return html


def add_footer_mark(html, root):
    """Place the Golden Division logo right after the footer logo link."""
    if 'data-entrival="footer"' in html:
        return html
    mark = (
        f'\n        <span class="entrival-footer-mark" data-entrival="footer">'
        f'<img src="{root}{ASSET_DIR}/golden-division-light.webp" '
        f'alt="Golden Division" width="800" height="712" loading="lazy" decoding="async">'
        f'</span>'
    )
    pattern = re.compile(r'(<a\b[^>]*class="footer-logo[^"]*".*?</a>)', re.S)
    html, n = pattern.subn(lambda m: m.group(1) + mark, html, count=1)
    if n == 0:
        print("    (no footer logo found)")
    return html


def brand_bloxburg(html, root):
    """Bloxburg page: 'Play Now' button and Entrival as co-developer."""
    # 1) Hero: the static "Buy Now" label becomes a "Play Now" link.
    if 'data-entrival="play-now"' not in html:
        pattern = re.compile(
            r'<div class="(hero-block platforms[^"]*)">\s*'
            r'<p class="([^"]*)">Buy Now</p>\s*</div>',
            re.S,
        )
        html, n = pattern.subn(
            lambda m: (
                f'<a class="{m.group(1)} hover:bg-white duration-200" data-entrival="play-now" '
                f'href="{BLOXBURG_PLAY_URL}" target="_blank" rel="noopener">\n'
                f'   <p class="{m.group(2)}">Play Now</p>\n</a>'
            ),
            html,
            count=1,
        )
        print("    play-now:", n)

    # 2) "Developed By": Entrival gets its own tile next to the studio tile.
    if 'data-entrival="dev-tile"' not in html:
        pattern = re.compile(
            r'(<div class="(more-content-block[^"]*)">\s*'
            r'<h2[^>]*>Developed By:</h2>.*?</a>\s*</div>)',
            re.S,
        )

        def repl(m):
            return (
                m.group(1)
                + f'\n                    <div class="{m.group(2)}" data-entrival="dev-tile">'
                + '\n                        <div class="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center gap-2 text-secondary">'
                + '\n                            <div class="studio-logo duration-200 h-full flex w-full items-center justify-center text-center max-h-44 md:max-h-none p-8 lg:px-14 lg:py-12 text-secondary">'
                + f'\n                                <img src="{root}{ASSET_DIR}/entrival-network-group-light.webp" '
                  'alt="Entrival Network Group" width="747" height="800" '
                  'class="studio-logo w-full h-full block align-middle object-contain" loading="lazy">'
                + '\n                            </div>'
                + '\n                        </div>'
                + '\n                    </div>'
            )

        html, n = pattern.subn(repl, html, count=1)
        print("    dev-tile:", n)
    return html


def patch_hls_script(docs):
    """
    The homepage slider streams HLS video from a root-relative path
    (/hls2/...), which does not exist on GitHub Pages. Point it at the
    original server instead. The origin sends no CORS headers, so playback
    works where the browser plays HLS natively (Safari, iOS); hls.js-based
    playback (Chrome/Firefox) is blocked by the browser and the slide falls
    back to its static state.
    """
    path = os.path.join(docs, "wp-content/themes/csg/src/js/hls-video.js")
    with open(path, encoding="utf-8") as fh:
        js = fh.read()
    patches = [
        (
            "return `/hls2/${this.hlsFolder}/master.m3u8`;",
            "// [entrival] Sandbox: videos are streamed from the original server.\n"
            "    return `https://coffeestain.com/hls2/${this.hlsFolder}/master.m3u8`;",
        ),
        # Prefer native HLS (no CORS needed) over hls.js (needs CORS).
        (
            "  initVideo() {\n    if (typeof Hls !== 'undefined' && Hls.isSupported()) {",
            "  initVideo() {\n"
            "    // [entrival] Native HLS first: it is not subject to CORS.\n"
            "    const nativeHls = this.video.canPlayType('application/vnd.apple.mpegurl');\n"
            "    if (!nativeHls && typeof Hls !== 'undefined' && Hls.isSupported()) {",
        ),
        # The <video> tags use preload="none", so 'loadedmetadata' never fires
        # on its own in the native path. Start playback explicitly instead.
        (
            "      this.video.src = this.videoSrc;\n\n"
            "      this.video.addEventListener('loadedmetadata', () => {\n"
            "        this.play();\n"
            "      });\n",
            "      this.video.src = this.videoSrc;\n"
            "      // [entrival] preload=\"none\" blocks metadata loading: start playback directly.\n"
            "      this.video.preload = 'auto';\n"
            "      this.play();\n",
        ),
    ]
    changed = False
    for old, new in patches:
        if old in js:
            js = js.replace(old, new, 1)
            changed = True
    if changed:
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(js)
        print("Patched hls-video.js")


def main():
    docs = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "docs")
    patch_hls_script(docs)
    count = 0
    for dirpath, _dirs, files in os.walk(docs):
        rel_dir = os.path.relpath(dirpath, docs)
        if rel_dir.split(os.sep)[0] in ("wp-content", "wp-includes", "assets"):
            continue
        for name in files:
            if not name.endswith(".html"):
                continue
            rel_file = posixpath.normpath(posixpath.join(rel_dir.replace(os.sep, "/"), name))
            path = os.path.join(dirpath, name)
            with open(path, encoding="utf-8") as fh:
                html = fh.read()
            if "site-header" not in html:
                continue  # redirect stubs
            # 404.html resolves links through <base>, so it uses the root prefix.
            root = "" if rel_file == "404.html" else prefix_for(rel_file)
            new = add_stylesheet(html, root)
            new = add_header_mark(new, root)
            new = add_footer_mark(new, root)
            if rel_file == BLOXBURG:
                print("  Bloxburg:")
                new = brand_bloxburg(new, root)
            if new != html:
                with open(path, "w", encoding="utf-8") as fh:
                    fh.write(new)
                count += 1
    print(f"Branded {count} pages.")


if __name__ == "__main__":
    main()
