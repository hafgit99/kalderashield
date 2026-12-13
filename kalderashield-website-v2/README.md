# kalderashield-website-v2

The public site: twelve locales, nine routes each, plus a 404 page. Static
output, zero runtime dependencies, no build step on the server.

```
site.config.json        the facts the site publishes (domain, versions, claims)
i18n/                   twelve dictionaries + the legal pages' long copy
templates/              layout.cjs owns <head>, JSON-LD, hreflang and the shell
                        render-home.cjs / render-pages.cjs build the bodies
scripts/build-v2.cjs    writes the 109 pages and sitemap.xml
scripts/check-v2.cjs    nine gates: syntax, licence, RTL, SEO, links, sitemap,
                        live HTTP + headers, v1 URL continuity
scripts/check-claims.cjs compares site.config.json's test counts with the suite
scripts/legacy-redirects.cjs  v1 -> v2 redirect table; generates the nginx block
deploy/                 nginx config and the deployment guide (Turkish)
assets/                 CSS, JS, fonts, images, video
```

## Commands

```bash
node scripts/build-v2.cjs          # regenerate pages + sitemap
node scripts/build-redirects.cjs   # regenerate deploy/nginx/redirects.conf
node scripts/check-v2.cjs          # all gates (starts its own preview server)
node scripts/check-claims.cjs      # published test counts vs the real suite
node preview.cjs                   # development preview on :4173
```

`preview.cjs` is a development server: no TLS, no compression, no caching. The
public site runs on nginx; see `deploy/README.md`.

## Facts and copy

Anything that changes between releases lives in `site.config.json`. The
dictionaries refer to `{{VERSION}}`, `{{TESTCOUNT}}`, `{{RUSTTESTS}}`,
`{{FUZZTESTS}}` and `{{COVERAGE}}`; `applyClaims()` resolves them while the page
is rendered, so a release is one file and the twelve languages cannot disagree.
A placeholder that reaches the output is a failed gate.

## Why the generator is not a framework

The site is a marketing page for a password manager, served from a single VPS.
A framework would add a dependency tree, a build toolchain and a supply-chain
surface for output that changes when someone edits a sentence. Plain Node
scripts keep the build inspectable: `check-v2.cjs` starts the same server the
reader would run, fetches every URL it can find, and fails if a header, a
hreflang or a redirect is wrong.
