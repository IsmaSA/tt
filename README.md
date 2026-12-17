# Ismael Soto, personal website

Live at https://ismasa.github.io/tt/

Built with [Astro](https://astro.build): plain HTML and CSS, with a little JavaScript for the river map and the publication search.

## Update the content

All content lives in `src/data/`. You should rarely need to touch anything else.

| To change | Edit |
| --- | --- |
| Papers | `publications.json` (one line per paper, newest first) |
| Positions, education, awards, talks, training | `cv.json` |
| Research lines, projects, code, preprints | `research.json` |
| Email, addresses, profiles, Scholar metrics, recent items | `site.json` |
| Main co-authors | `collaborators.json` |
| Co-authors' countries (map) | `countries.json` |

Notes for `publications.json`:

- `position` is your place in the author list. `1` marks a first-author paper.
- With more than nine authors, write the first six, then ` … `, then the last one. The page adds your name and the total.
- `themes` uses the keys in `themes.json`.
- New Latin names need adding to `TAXA` in `src/scripts/format.ts` to appear in italics.

## Run it

Needs Node 22.23.4 or newer.

```
npm install
npm run dev
```

Pushing to `master` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

## The river map

`public/data/rivers.json` is a graph of European rivers made by `tools/build-rivers.py` from Natural Earth 1:10m data (public domain) in EPSG:3035. Canals are schematic. `src/scripts/hero.ts` runs the spread model in the browser. It is illustrative and not fitted to any species: front speed has a mean near 50 km per year with lognormal variation, and a chance long-distance introduction occurs about every six years.

## Sources

Publication metadata: Crossref. Citation counts and co-author countries: OpenAlex, December 2026. Scholar metrics: Google Scholar, July 2026.
