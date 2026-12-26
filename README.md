# World Music Time Machine

Spin the globe, pick a year, and hear it. Ask for a playlist for someone, judge it by ear, and send it back until it is right.

The site holds 780,000 songs by 118,000 artists from 220 countries and territories, with the charts of 53 countries. Songs play in the page. A playlist is made by the agent that comes with the site, or by your own assistant through a connector, and both work on the same list you see.

## Run it on your computer

You need Python 3.10 or later and Node 20 or later.

```
npm ci
python3 serve.py            # then open http://localhost:8000
```

It rebuilds when a file changes. A local copy uses the test accounts, keeps its playlists on your computer, and makes them by rule, because the language model runs on the site only.

## Test it

```
python3 tests/run.py        # everything, about ten minutes
python3 tests/run.py quick  # without the browser and the database
```

The browser checks need Playwright for Python with Chromium. The database checks need a local Postgres server and are left out without one.

## Where things are

| Path | What it is |
| :- | :- |
| `src/app/` | The app: `core/` what it knows, `ui/` the pieces, `views/` the screens, `styles/` the look |
| `src/shared/` | What the app and the server must agree on, the playlist engine among it |
| `src/worker/` | The server: playlists, the site's agent, the connector for outside agents |
| `src/widget/` | The playlist player that opens inside a chat |
| `data/` | The library: songs, artists, charts, genres and places, one record per line |
| `tools/` | Scripts that collect songs and charts from open sources, and cut the library into files for the page |
| `db/` | The rules of the accounts database, as numbered files |
| `docs/` | The plan, how it is built and why, and what was decided |

Start with [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how it works, and [`docs/ROADMAP.md`](docs/ROADMAP.md) for what is next.

## Connect an assistant

The connector's address is the site's own with `/mcp` at the end. It speaks the Model Context Protocol. It works without an account; signed in, it puts playlists into the person's list and finds the ones they have. The tools are described in [`src/worker/mcp.js`](src/worker/mcp.js).

## Sources

Songs, artists and years: [MusicBrainz](https://musicbrainz.org) (core data CC0; tags CC BY-NC-SA). Years and videos: [Discogs](https://www.discogs.com) monthly data (CC0), [Wikidata](https://www.wikidata.org) (CC0) and the Internet Archive. Listening counts: [ListenBrainz](https://listenbrainz.org) and [Deezer](https://www.deezer.com); how often people look a song up: Wikimedia's [page views](https://dumps.wikimedia.org/other/analytics/) (CC0). Charts: Wikipedia and the pages it cites, each named beside its entry. Previews and artwork: Apple Music, provided courtesy of iTunes, and Deezer; streamed, never stored. Earth: NASA Blue Marble and Black Marble. Borders: Natural Earth.

## Licence

The code is under the MIT licence, see [`LICENSE`](LICENSE). The data keeps the terms of its sources.
