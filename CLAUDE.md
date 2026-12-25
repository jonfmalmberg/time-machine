# World Music Time Machine: working rules

Read this before changing anything. The owner is Jon (GitHub `jonfmalmberg`).

**The purpose:** spin the globe, pick a year, and hear it; ask for a playlist for someone, judge it by ear, and send it back until it is right. Work that serves none of the three (exploring by place and time, making a playlist with an agent, understanding where music came from) does not belong.

## Start here
1. `docs/vision/`: dated records of what the owner wants and why. Read `2026-12-23-listen-and-agent.md` for the purpose, and `2026-12-24-whole-songs-and-own-assistant.md`, `2026-12-24-together.md` and `2026-12-24-earning.md` for what he asked since. Their text is not rewritten; a change of direction is a new file, and an error gets a dated correction inline.
2. `docs/ROADMAP.md`: the plan. Admin, Plan is drawn from it, so keep the form `- [x] 1.2 **Title.** Detail.` (x done, ~ partly, blank to do, - dropped).
3. `docs/ARCHITECTURE.md`: how it is built, for the owner. Change it in the same commit as the shape it describes.
4. `docs/DECISIONS.md`: standing choices with their reasons. Add an entry when later work will depend on a choice. If you cannot say why something is as it is, find out or write that it is not known.
5. `docs/PRINCIPLES.md`: how to judge when no rule covers it.
6. `docs/WORKLOG.md`: an entry at the end of every session: what was done, what is untested.

Then read what waits in Admin, Inbox, in both databases (`problems`, `reports`, `suggestions` with status `open`): what agents ran into, mistakes, songs asked for. Act on what is worth it and settle each one.

## Commands
- `python3 serve.py` runs the site on this computer and rebuilds on every change.
- `python3 build.py` builds into `dist/` (never committed). `--dev` leaves the script readable.
- `python3 tests/run.py` runs every check. All must pass before a push; `quick` is enough while working.
- `npm run format` lays out the code. Run it before a commit.
- `npx wrangler dev` offers to install another tool, `cf`. That needs the owner's yes; ignore it.

## Branches and releases
- `main` is the live site and moves only when the owner approves a release. `dev` is the test site and must always run. `checkpoint/2026-12-23` is the first version, kept as it was.
- Push to `dev` whenever something is worth seeing. Builds are not scarce (3,000 minutes a month, about two each).
- Each push that shows him something new gets a round in `docs/releases/notes.json`: what he asked, what was done, what to try, what could not be checked. He marks the items in Admin, Review on the test site; read his marks (`review_marks` in the dev database) before the next round.
- What the site publishes (pages, plan, release notes) does not name who hosts it or keeps its accounts. A test checks.

## The databases
- Two projects, dev and live. `db/NNN_name.sql` are run in number order, on dev first.
- What people stored in the live database is never deleted or rewritten without the owner's explicit yes. Changes there only add.
- Every table: `revoke all`, row-level security on, and only the grants the site uses. `db/test.sh` proves it.
- Nobody but the owner can read usage; nobody but the person can read what they heard, loved or made.
- A listening room (`src/worker/party.js`) lets in whoever has its address. Its key makes a host. How somebody voted is told to nobody else.
- A playlist opens for whoever holds its key, and for others as far as its maker has shared it. Every way into a room goes through `ask` in `src/worker/room.js`; nothing hands out the key, the request or the conversation to anyone else.
- A check never writes into the dev or live database: `tests/run.py` starts one of its own (`tests/stand/accounts.py`).
- Only publishable keys in the repository. Free plans, no payment card.
- Call them "dev database" and "live database".

## The library
- **No made-up data.** Songs come from open catalogues by script (`tools/library/README.md`). A chart entry names its page, and `tools/charts/check_evidence.py` finds its words there. A model never writes a song, a year or a credit.
- One record per line; records point at each other by key, never by name or position.
- What the data says is said plainly: an estimate is called one, a thin year is shown as thin.

## The app
- It should feel like an app Apple made: quiet, quick, one clear action on a screen, real artwork, motion that explains. Build from the parts in `src/app/ui/kit.jsx` and the tokens in `src/app/styles/base.css`; do not draw a new control for a job that has one.
- Works at 360 px without sideways scrolling, in light and dark, with a keyboard and a screen reader.
- Look at every screen you change, on a phone and a desktop, in both themes, before you call it done.
- Words are plain and few. No praise, no exclamation marks, no word a visitor has to learn.

## The agent
- The model never writes a song into a list. For a life it picks from candidates the engine found; for a theme it may also propose songs, and only what a catalogue has is offered (`docs/DECISIONS.md` D82, D96). Change the engine first and the prompt second.
- After a change to `src/shared/cook.js` or `src/worker/agent.js`, make at least four playlists on the test site, for lives and for themes, and read every line. Each costs 200 to 500 units, and a test site stops at 2,500 in 24 hours (`docs/DECISIONS.md` D129), so count them.

## Working with the owner
- Write to him as to a manager: the outcome, what needs his decision, what is blocked. Few words. Open questions in one numbered list.
- He judges by four stages (purpose, structure, form, texture) and four faults (amount, error, gap, cost), with a feel from 0 to 10 where 8 is work he would share unprompted. Rate your own work that way before handing it over, and fix the weakest stage first.
- When he asks for something to be removed, remove it. Keep no old path alive.
- His email address is private: never in the repository, never sent to a service.
- Issues from other people need his approval before work starts.
