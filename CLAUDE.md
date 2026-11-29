# World Music Time Machine: working rules

Read this before changing anything. The owner is Jon (GitHub `jonfmalmberg`).

## Start here, every session
1. `docs/vision/` holds dated records of what the owner wants and why. Their text is not rewritten: a change of direction is a new dated file, and anything in a record later found wrong gets a dated correction added inline at that spot. Errors are never left standing uncorrected. Read the newest, and the two founding ones if you have not: `2026-11-23-origins.md` (where the app came from and what it is) and `2026-11-23-direction.md` (where it is going). `2026-11-23-positioning.md` says how people should meet the app: a way to explore the world's music, not a prompt generator.
2. `docs/PRINCIPLES.md`: how to judge a choice when no rule covers it.
3. `docs/ARCHITECTURE.md`: how the site is built and why, written for the owner. Update it in the same change as any work that alters the data model, the database, the tests or how the parts fit.
4. `docs/ROADMAP.md`: the plan and its order. GitHub milestones and issues track the same items; keep the two in step.
5. `docs/DECISIONS.md`: the lead's standing choices with their reasons and what is not known. Add an entry whenever a choice is made that later work depends on (a rule, an ordering, a grouping, a method). If you cannot say why something is the way it is, find out or record that it is not known.
6. `docs/WORKLOG.md`: add an entry at the end of every session (what was done, what was decided and why, what is untested).
The app only succeeds if it feels good to use. Rules here are a floor; the vision record is the intent.

## Run, build, test (all local, no Cloudflare build used)
- `python3 serve.py` builds, serves http://localhost:8000 and rebuilds on every change to `src/` or `data/`.
- `python3 build.py` writes `dist/index.html` (never committed).
- `python3 tests/smoke.py` and `python3 tests/account.py` need Python Playwright with Chromium.
- `python3 tests/data.py` checks the music data against the data model's rules (standard library only).
- `python3 tests/layout.py` checks the stored tree layout with the layout method (`tools/layout/optimise.py`; standard library only).
- `python3 tests/links.py` checks shareable links: opening an address puts the app in its state, the address follows the state, Copy link (Python Playwright with Chromium).
- `bash db/test.sh` checks the database access rules on a throwaway local Postgres.
- `python3 tests/evidence.py` checks the evidence-check script against pages the owner has looked at himself. It needs web access; run it after any change to `tools/check_evidence.py`.
- All tests must pass before anything is pushed.

## Branches and approval
- `main` is the live site and changes only when the owner explicitly approves a release; `dev` is where testing goes: it holds what is ready for the owner to try, and he tests it at dev's preview address.
- The lead works on local branches that are never pushed, shows layout changes as screenshots made locally, then merges into `dev` and pushes `dev` once per review round. There is no `review` branch.
- `dev` must always run: all tests pass before it is pushed. A release is `main` moved forward to `dev`.
- Helper branches (`helper/...`) touch `work/` alone and do not build.
- Owner, 28 Nov: "You can make as many branches as is appropriate for a good and efficient and long lasting workflow, we just want to avoid unnecessary cloudflare builds." Other branches may therefore be pushed when they serve the work; a push that changes `src/`, `data/`, `build.py` or `wrangler.jsonc` on any branch spends a build, so such pushes stay rare.
- Work that is held back from the site lives in `paused/` on `dev` (see `paused/README.md`); the build does not read it.

## Cloudflare builds are a limited free allowance
- Every push that changes `src/`, `data/`, `build.py` or `wrangler.jsonc` builds. Work and test locally; push `dev` only when there is something for the owner to review, once per review round.
- Batch data updates (`data/`) into one push.
- A change to how something looks goes to the owner first as before-and-after screenshots (phone width), made locally. It is pushed only after he has reacted to the pictures. A build is not spent on a first impression of a layout.
- One demo per review round: everything waiting for the owner goes onto `dev`, pushed once. Not one branch and one build per feature.

## How the owner and the lead work (owner, 28 Nov)
- A comment from the owner goes onto the roadmap where it belongs, by the lead's judgement, unless he says he wants it done right away. The lead then keeps working the roadmap, most valuable first, with the resources it has.
- When the owner asks the lead to work on outstanding items on its own, stopping and starting is not the target: he is not always at the computer. The lead goes from one item to the next and does not end a session while it has work it can do.
- When the two are working together on something, the lead answers what he is commenting on.
- The site is updated in significant chunks, perhaps once or twice a day or less, to save Cloudflare builds. The lead presents what it has done clearly for the owner to review and approve; a release to `main` follows his approval.
- Large runs are staged: a pilot, read in full, the brief adjusted, then a few in parallel, checked before the next few. Never the whole job at once.

## Reporting to the owner
- Release notes, not chat (owner, 28 Nov): every push to `dev` adds a round to `docs/releases/notes.json`, one item per thing he asked for: what he asked, what was done, what to look at and test, and what the lead could not verify. He reads them in Admin, Review on the test site and marks each item (OK, needs work, later) with a comment. The lead reads his marks from the dev database (`review_marks`) at the start of every session and before each push, and acts on them. The chat is for important questions and for what he asks there; a push is announced in one or two lines, not explained again.
- When the owner asks for something to be removed or replaced, remove it. No compatibility cases kept alive for old behaviour unless he asks for them.
- Write to the owner as to a manager: the outcome, what needs his decision, what is blocked. No account of each run, rerun or count unless it changes a decision.
- Open questions are kept in one numbered list and re-presented whole until answered.
- Next steps are reported in two separate lists: what the lead can do now on its own, and what is blocked, each blocked item with what it waits for and the time the lead will check back. The lead schedules that check so the work resumes without the owner having to ask.
- When a piece of work keeps failing or stops paying for its cost, the lead decides to put it on hold and moves on, and says so in one line. Do not rerun what has already agreed.

## Database (Supabase)
- Two projects: dev and prod. Addresses and public keys are in `src/mods/04_config.js`. The prod address uses prod; every other address, including localhost, uses dev.
- Work freely in dev. Change prod only with the owner's approval, by running the numbered files in `db/` in order.
- User data in prod is immutable without the owner's explicit approval: no change may delete, rewrite or break it.
- Every table: `revoke all` first, row-level security on, explicit grants for exactly what the site uses. Nothing is readable by visitors who are not signed in; the only things they can do are add rows to `anon_events` and file a request through `request_add()` or `request_many()`.
- Never commit a secret key. Only publishable keys appear in the repository.
- Stay on free plans with no payment card, so no bill is possible.

## Data and profiles
- **No made-up data.** Nothing enters `data/` as sourced unless `python3 tools/check_evidence.py` finds its recorded string on its recorded page. A claim that cannot be checked (the site refuses scripts, the page is gone) stays out, or is stored marked unverified and is never shown as sourced. A model's reading of a page is not evidence: quotes are copied from the raw page text.
- A profile holds the minimum. Saved history points at site data by stable key (country code, city key `ISO:name`, region id, genre id), never by copied name or list position.

## Look and feel
- Clean, minimal, modern native iOS feel on phone and desktop: grouped inset lists, segmented controls, sheets. Not generic or older-Android styling.
- Works at 400px wide with no sideways page scroll, in light and dark themes. Use the colour tokens in `src/mods/95_app.css`.
- One place per function: do not add a second permanent control for something that already has one.

## Code layout
- `src/template.html`: markup, core styles, core script. `src/mods/NN_name.js|css`: feature modules, joined in file-name order; each script module runs in its own function and reaches the page's top-level names directly.
- `src/worker/`: the only Worker code. It runs for the page address alone and writes a shared view's description into the title and link-preview tags (`title.js` is shared with the page). `src/static/`: the icon and the preview image, copied to `dist/`.
- `data/`: the music data in the model described in `docs/proposals/2026-11-23-schema.md` and `docs/ARCHITECTURE.md`. Songs, artists and evidence are central files with standalone keys; `data/scopes/` holds research state and `data/links/` says which songs belong to which genre or country-year. One record per line. Only the lead's master-table step adds songs, artists or evidence.
- The page still reads the old data shape, which `tools/legacy_data.py` rebuilds from the new files at build time. `data/legacy-order.json` exists only for that.
- A synthetic-listener test that has been run is recorded in its scope file under `tests` (use `python3 tests/listener/run.py record --apply`).

## Helpers
- A daily scheduled run works as a helper: it takes one assignment from `work/QUEUE.md`, writes only inside `work/`, pushes one `helper/<date>-<id>` branch and reports on the run log issue. Rules, roles and which model does which work are in `work/README.md`.
- The session the owner talks to is the lead: it is responsible for the project, writes the queue, reviews helper branches at the start of each session, and moves accepted work into `data/`, `src/` or `docs/`.
- The lead is the editor of everything a helper or sub-agent writes. It reads every piece in full before the owner sees it, sends back or rewrites what does not sit right, and does not present work with a caveat in place of fixing it. A sentence that leaves the reader asking "which one?" or "says who?" is not finished. A script check proves a quote is on a page; it does not prove the writing is good or that the sentence says only what the quote says.
- Cloudflare builds only when `src/`, `data/`, `build.py` or `wrangler.jsonc` change (build watch paths), so helper branches and documentation do not use builds.

## People
- Issues the owner raises can be worked on directly. Issues from other users need the owner's approval first.
- The owner's email address is private: it must not appear in the repository or be sent to any service.
