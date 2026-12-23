# 23 December 2026: listen in the page, and an agent that makes the playlist with you

A dated record of what the owner asked for when he took the project up again, and what the lead made of it. Records are not rewritten; a later correction is added inline with its date.

## What the owner asked (his words)

- "I want you to pick it back up and finish it. … keep going until it is done, the whole roadmap."
- "I want max quality meaning purpose, structure form and detail." The measure is his Task Alignment Skill: four stages (purpose, structure, form, texture), four faults (amount, error, gap, cost), and a feel from 0 to 10, where 8 is work he would put his name on and share unprompted.
- "If you think something in the repo is dumb for the desired result, feel free to change it. If you think something is missing from the roadmap feel free to add it."
- "We want our song data up to date. We want strong and complete song library."
- "I want MCP option direct connect to an agent. The agent can do database lookup and recommend a custom playlist."
- "see if on any platform … there is some way that we can play on the users device the songs without leaving the webpage."
- "My vision is the agent cooks a starting playlist from user request. The UI lets the user browse the generated list from our database songs directly in app and listen to see what they like, and the UI gives the user buttons to approve or reject individual songs on that list, recomment their thoughts and send back response request to agent for playlist edits. Also allows agent to enter suggestions for missing songs."
- "We keep music history aspect and globe."
- "fix all the broken and lazy user dashboards in admin and the logbook and journey and data tabs especially and UI and make it freaking beautiful, modern app. I'm talking full Apple aesthetic level quality."
- "Zero restraints on codebase and database. Keep a commit checkpoint in git that's all."
- "message me and build to site as you finish major features … so I can see progress as you go."

## What changed since the pause

On 15 December the owner paused because Spotify's own AI had become good enough for his everyday use and because collecting the remaining songs with helpers would cost too much. The same evening he and the lead made five playlists by hand in chat: one for a friend from the mainland, one for himself, one for his father, one for his mother. That evening is the product:

1. He described a person: a birth year, the places they lived, a job in Chile, children born from 1997.
2. The lead drafted a list in the order the life was lived.
3. He corrected it: the children were older than assumed, the work was in Antofagasta, his childhood section "doesn't feel right".
4. The list was changed, song by song, until it fitted.

Spotify's AI does the first step and none of the rest. It does not know what was on the radio in Antofagasta in 1999, it starts from the listener's own history, and it cannot be argued with song by song. What was missing in the chat was sound: he could not hear a song without leaving, so he judged titles.

## The purpose, stated

**Spin the globe, pick a year, and hear it. Ask for a playlist for someone, judge it by ear, and send it back until it is right.**

Everything on the site serves one of three things: exploring by place and time, making a playlist with an agent, or understanding where the music came from.

## What follows from it

- Sound first. Every song in the library should play in the page with one tap, on a phone and on a desktop, without an account.
- The playlist is the central object. It has a person it is for, chapters in the order they were lived, a reason beside each song, and a verdict from the listener.
- The agent is a guest in the app, not a separate product. It works through the same playlist the listener sees, whether it is Claude connected from outside or the small model built into the site.
- The song library comes from open data read by script, not from helpers reading pages one at a time.
- Words are cut. A visitor hears something within ten seconds and reads almost nothing before it.
