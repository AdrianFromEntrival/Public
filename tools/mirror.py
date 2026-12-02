#!/usr/bin/env python3
"""
Static mirror builder for the Coffee Stain sandbox.

What it does
------------
1. Collects every public page of https://coffeestain.com from the WordPress
   sitemaps and by following internal links found on those pages.
2. Saves each page as static HTML (``<path>/index.html``) in the output folder,
   so the copy can be hosted on GitHub Pages.
3. Downloads the site *code* (theme / WordPress CSS and JS) plus the web fonts
   into the same relative paths (``wp-content/...``, ``wp-includes/...``).
   Fonts must be local because the origin does not send CORS headers.
4. Leaves all *media* (images, video, PDFs, ...) hot-linked to the original
   server, as requested - nothing of that kind is copied into the repository.
5. Rewrites links between mirrored pages to relative URLs, so the copy works
   under any base path (e.g. https://<user>.github.io/<repo>/).

Pages that are intentionally NOT copied (see EXCLUDED_PREFIXES) keep pointing
to the original website.

Usage
-----
    python3 tools/mirror.py <output-dir>

The script only produces a pristine copy. Sandbox-specific changes (Entrival
branding etc.) are applied afterwards by ``tools/brand.py``.
"""

import os
import posixpath
import re
import sys
import time
import urllib.parse
from collections import deque

import requests

ORIGIN = "https://coffeestain.com"
HOST_RE = r"https?:(?://|\\/\\/)(?:www\.)?coffeestain\.com"

# Sitemaps listing all published content types.
SITEMAP_INDEX = ORIGIN + "/wp-sitemap.xml"

# Paths that must not be mirrored (they keep linking to the live site).
EXCLUDED_PREFIXES = (
    "/careers",          # "Jobs" page - deliberately left out of the sandbox
    "/wp-admin",
    "/wp-json",
    "/wp-login",
    "/xmlrpc",
    "/feed",
    "/comments/feed",
    "/cdn-cgi",
)

# File extensions treated as code that is copied locally.
CODE_EXT = (".css", ".js")
# Font extensions copied locally (cross-origin fonts are blocked by browsers).
FONT_EXT = (".woff2", ".woff", ".otf", ".ttf", ".eot")

# Safety cap for the crawler.
MAX_PAGES = 600

session = requests.Session()
session.headers["User-Agent"] = "Mozilla/5.0 (static-mirror; sandbox build)"


def fetch(url, retries=4):
    """GET a URL with a few retries; returns the Response or None."""
    for attempt in range(retries):
        try:
            resp = session.get(url, timeout=60)
            if resp.status_code == 429:  # rate limited: back off and retry
                wait = int(resp.headers.get("retry-after", "0") or 0) or 10 * (attempt + 1)
                print(f"  ~ 429 on {url}, waiting {wait}s")
                time.sleep(wait)
                continue
            return resp
        except requests.RequestException as exc:
            print(f"  ! {url}: {exc} (retry {attempt + 1})")
            time.sleep(2 ** attempt)
    return None


def norm_page_path(path):
    """Normalise a page path to the '/a/b/' form used as the mirror key."""
    path = urllib.parse.unquote(path or "/")
    if not path.startswith("/"):
        path = "/" + path
    if not path.endswith("/"):
        path += "/"
    return re.sub(r"/{2,}", "/", path)


def is_asset_path(path):
    return path.startswith("/wp-content/") or path.startswith("/wp-includes/")


def is_page_candidate(path):
    """True if a same-site path looks like an HTML page worth crawling."""
    if is_asset_path(path):
        return False
    if any(path.startswith(p) for p in EXCLUDED_PREFIXES):
        return False
    last = path.rstrip("/").rsplit("/", 1)[-1]
    # Anything with a file extension (pdf, xml, jpg ...) is not a page.
    return "." not in last


def sitemap_urls():
    """Return all page URLs listed in the WordPress sitemaps."""
    urls = []
    index = fetch(SITEMAP_INDEX)
    for sm in re.findall(r"<loc>([^<]+)</loc>", index.text):
        resp = fetch(sm)
        if resp is not None and resp.ok:
            urls += re.findall(r"<loc>([^<]+)</loc>", resp.text)
    return urls


def page_links(html):
    """Yield same-site page paths referenced from a piece of HTML."""
    for m in re.finditer(HOST_RE + r"(/[^\s\"'<>)\\#?]*)?", html):
        path = m.group(1) or "/"
        if is_page_candidate(path):
            yield norm_page_path(path)
    for m in re.finditer(r"(?:href)=\"(/[^/\"#?][^\"#?]*)", html):
        if is_page_candidate(m.group(1)):
            yield norm_page_path(m.group(1))


def crawl():
    """Crawl the site. Returns {page_path: html} and {alias_path: page_path}."""
    pages, aliases = {}, {}
    queue = deque()
    seen = set()
    for url in sitemap_urls():
        path = norm_page_path(urllib.parse.urlparse(url).path)
        if is_page_candidate(path):
            queue.append(path)
    queue.appendleft("/")

    while queue and len(pages) < MAX_PAGES:
        path = queue.popleft()
        if path in seen:
            continue
        seen.add(path)
        resp = fetch(ORIGIN + path)
        if resp is None or not resp.ok or "text/html" not in resp.headers.get("content-type", ""):
            print(f"  - skip {path} ({resp.status_code if resp is not None else 'error'})")
            continue
        final = norm_page_path(urllib.parse.urlparse(resp.url).path)
        if urllib.parse.urlparse(resp.url).netloc.replace("www.", "") != "coffeestain.com":
            print(f"  - skip {path} (redirects off-site to {resp.url})")
            continue
        if final != path:
            # Redirected (e.g. /about/ -> /welcome-to-the-family/).
            aliases[path] = final
            if not is_page_candidate(final):
                continue
            if final not in seen:
                queue.appendleft(final)
            continue
        pages[path] = resp.text
        print(f"  + {path}  ({len(pages)})")
        for link in page_links(resp.text):
            if link not in seen:
                queue.append(link)
    return pages, aliases


def rel(from_dir, to_path):
    """Relative URL from a page directory to another site path."""
    r = posixpath.relpath(to_path, from_dir)
    if to_path.endswith("/") and not r.endswith("/"):
        r += "/"
    return "./" if r in (".", "./") else r


class AssetStore:
    """Downloads code and font files into the output folder (once each)."""

    def __init__(self, out_dir):
        self.out_dir = out_dir
        self.done = set()

    def local(self, path):
        """Download ORIGIN+path into out_dir/path; returns True on success."""
        path = urllib.parse.unquote(path)
        if path in self.done:
            return True
        resp = fetch(ORIGIN + path)
        if resp is None or not resp.ok:
            print(f"  ! asset failed {path}")
            return False
        dest = os.path.join(self.out_dir, path.lstrip("/"))
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        if path.endswith(".css"):
            text = self.rewrite_css(resp.text, posixpath.dirname(path))
            with open(dest, "w", encoding="utf-8") as fh:
                fh.write(text)
        else:
            with open(dest, "wb") as fh:
                fh.write(resp.content)
        self.done.add(path)
        print(f"  * asset {path}")
        return True

    def rewrite_css(self, css, css_dir):
        """Fonts stay relative (copied locally); every other url() -> origin."""

        def repl(m):
            quote, raw = m.group(1), m.group(2).strip()
            if raw.startswith("data:") or raw.startswith("#"):
                return m.group(0)
            absolute = urllib.parse.urljoin(ORIGIN + css_dir + "/", raw)
            parsed = urllib.parse.urlparse(absolute)
            if parsed.netloc.replace("www.", "") != "coffeestain.com":
                return m.group(0)
            if parsed.path.lower().endswith(FONT_EXT):
                if self.local(parsed.path):
                    target = posixpath.relpath(parsed.path, css_dir)
                    suffix = ("?" + parsed.query if parsed.query else "") + (
                        "#" + parsed.fragment if parsed.fragment else "")
                    return f"url({quote}{target}{suffix}{quote})"
            return f"url({quote}{absolute}{quote})"

        return re.sub(r"url\(\s*(['\"]?)([^'\")]+)\1\s*\)", repl, css)


def rewrite_html(html, page_path, pages, aliases, assets):
    """Rewrite one page so that it works as a static, relocatable copy."""
    page_dir = page_path

    def map_url(path, query, fragment):
        """Return a replacement for a same-site URL, or None to keep it."""
        if is_asset_path(path):
            if path.lower().endswith(CODE_EXT + FONT_EXT) and assets.local(path):
                return rel(page_dir, path) + ("?" + query if query else "")
            return None  # media -> keep hot-linked to the origin
        key = norm_page_path(path)
        key = aliases.get(key, key)
        if key in pages:
            return rel(page_dir, key) + ("#" + fragment if fragment else "")
        return None

    def repl_abs(m):
        full = m.group(0)
        if "\\/" in full:
            return full  # JSON-escaped URL inside a script: leave untouched
        parsed = urllib.parse.urlparse(full.replace("&#038;", "&").replace("&amp;", "&"))
        new = map_url(parsed.path or "/", parsed.query, parsed.fragment)
        return new if new is not None else full

    html = re.sub(HOST_RE + r"(?:/[^\s\"'<>)\\]*)?", repl_abs, html)

    # Root-relative links in attributes (href="/foo/").
    def repl_rootrel(m):
        attr, raw = m.group(1), m.group(2)
        parsed = urllib.parse.urlparse(raw)
        new = map_url(parsed.path, parsed.query, parsed.fragment)
        if new is None:
            new = ORIGIN + raw
        return f'{attr}="{new}"'

    html = re.sub(r"\b(href|src|action|poster)=\"(/(?!/)[^\"]*)\"", repl_rootrel, html)

    # Remove third-party analytics so the sandbox does not pollute live stats.
    html = re.sub(r"\s*<!-- Privacy-friendly analytics by Plausible -->", "", html)
    html = re.sub(r"\s*<script[^>]*plausible\.io[^>]*></script>", "", html)
    html = re.sub(r"\s*<script>\s*window\.plausible=.*?</script>", "", html, flags=re.S)
    html = re.sub(r"\s*<script[^>]*stats\.amanduswp\.com[^>]*></script>", "", html)

    # Keep the sandbox out of search engines (it is a copy of a live site).
    html = html.replace(
        "<meta name='robots' content='max-image-preview:large' />",
        "<meta name='robots' content='noindex, nofollow' />",
        1,
    )
    return html


def write(out_dir, path, text):
    dest = os.path.join(out_dir, path.lstrip("/"), "index.html")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "w", encoding="utf-8") as fh:
        fh.write(text)


def redirect_stub(target_rel):
    """Small HTML page used for old/alias URLs (e.g. /about/)."""
    return (
        "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
        "<meta name=\"robots\" content=\"noindex\">\n"
        f"<meta http-equiv=\"refresh\" content=\"0; url={target_rel}\">\n"
        f"<link rel=\"canonical\" href=\"{target_rel}\">\n<title>Redirecting</title>\n"
        f"</head>\n<body><a href=\"{target_rel}\">Continue</a></body>\n</html>\n"
    )


def main():
    if len(sys.argv) != 2:
        sys.exit("usage: mirror.py <output-dir>")
    out_dir = os.path.abspath(sys.argv[1])
    os.makedirs(out_dir, exist_ok=True)

    print("Crawling ...")
    pages, aliases = crawl()
    assets = AssetStore(out_dir)

    print("Writing pages ...")
    for path, html in pages.items():
        write(out_dir, path, rewrite_html(html, path, pages, aliases, assets))

    for alias, target in aliases.items():
        if alias not in pages and target in pages:
            write(out_dir, alias, redirect_stub(rel(alias, target)))

    # GitHub Pages: custom 404 page and no Jekyll processing.
    resp = fetch(ORIGIN + "/this-page-does-not-exist-404/")
    if resp is not None:
        html = rewrite_html(resp.text, "/", pages, aliases, assets)
        # 404.html is served at whatever URL was requested, so its relative
        # links need a <base>. On <user>.github.io/<repo>/ the site root is the
        # first path segment; on a custom domain it is "/".
        base_script = (
            "<script>(function(){var s=location.pathname.split('/')[1];"
            "var b=/\\.github\\.io$/.test(location.hostname)&&s?'/'+s+'/':'/';"
            "document.write('<base href=\"'+b+'\">');})();</script>"
        )
        html = html.replace("<head>", "<head>\n" + base_script, 1)
        with open(os.path.join(out_dir, "404.html"), "w", encoding="utf-8") as fh:
            fh.write(html)
    open(os.path.join(out_dir, ".nojekyll"), "w").close()

    print(f"Done: {len(pages)} pages, {len(aliases)} aliases, {len(assets.done)} code/font files.")


if __name__ == "__main__":
    main()
