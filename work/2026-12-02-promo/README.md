# Promo video (2 Dec)

A 21-second portrait video (1080×1920, 30 frames a second, silent) filmed from the real app.

- `film_app.py <folder>`: opens `dist/index.html` at phone size with the page's clock stopped and saves one picture per 1/30 s: the landing page, Sign in, Home, Surprise me (fixed to Japan 1985 for the film), arrival, the playlist, three more places as stills, then the tree zoomed to Baroque. Needs Python Playwright and web access for the map outline and imagery. Run from the repository root after `python3 build.py`.
- `comp.html`, `comp.py`: put those pictures (in a folder `app/` beside them) into the phone frame with the captions and save the final frames to `fr/`; `ffmpeg -framerate 30 -i fr/%04d.jpg -c:v libx264 -crf 19 -pix_fmt yuv420p out.mp4` joins them.
- Three things in the film are not what the app does on its own: the shuffle's destination is fixed; the Google sign-in screen cannot be filmed, so after the tap on Sign in the film goes on from Home as a visitor without an account sees it; and the playlist is held shut for 0.9 s after arrival, against the app's 0.5 s.

## Cut on the beat (2 Dec, later)

The owner chose "The World We Knew (Over and Over)" (Frank Sinatra, 1967) as the track, starting in the phrase where the voice enters. Measured from his audio file with `beats.py` and `beats2.py` (the file itself is not in the repository): 62 beats a minute, beats at 0.197 s + 0.9677 s × k, the voice enters at about 9.1 s. The film starts at 8.907 s into that file and every event sits on a beat counted from there: Sign in on beat 3, Surprise me on beat 5, arrival on beat 8, the playlist on beat 9, the three places on beats 13, 14 and 15, the tree on beat 16, the tap on Baroque on beat 19, the closing card on beat 21, the end on beat 26 (25.17 s). The song's stronger beats are the odd ones.

## Cut on the phrases (2 Dec, later still)

The owner asked for the sequence to follow the song's phrasing, a breather at the start, and the end on "when we two were in love" near 0:37. The voice's phrases in his file each last eight beats and begin at 8.91, 16.65, 24.39 and 32.13 s; the last word fades by about 38.2 s. The video now starts at 6.972 s into the file (two beats of guitar before the voice) and lasts 32 beats, 30.97 s. Video beats: 0 the opening line alone, 2 the landing page as the voice enters, 5 Sign in, 7 Surprise me, 10 arrival in Japan (second phrase), 11 the playlist, 14, 15 and 16 the three places, 18 the tree (third phrase), 19 to 22 the zoom, 23 the tap on Baroque, 26 the closing card (fourth phrase), 32 the end. This replaces the beat list in the section above.

## No lead-in (2 Dec, last)

Instagram's music picker snaps to beats near popular start points, so the owner could not start two beats early. The video now starts at 8.907 s into his file, the first beat of the phrase where the voice enters, and lasts 30 beats, 29.03 s. Every beat number in the section above is two lower: Sign in on 3, Surprise me on 5, arrival on 8, the playlist on 9, the places on 12, 13 and 14, the tree on 16, the tap on Baroque on 21, the closing card on 24, the end on 30.

## One beat before the voice; hard cuts (2 Dec, after the owner tried Instagram)

Instagram's picker allows 30 s of a song. The video starts at 7.939 s into the owner's file, on count 4 of the bar before the voice (the guitar riff into the "one"), and lasts 29.93 s. Beats are counted from the voice's first beat: -1 the opening line alone, 0 the landing page cuts in, 3 Sign in (cut to Home), 5 Surprise me (cut to the map), 8 arrival, 9 the playlist, 12, 13, 14 the places, 16 the tree, 21 the tap on Baroque, 24 the closing card. To make the early changes land hard on the beat, the film removes the landing page at once on beat 3 (the app fades it over 0.45 s) and runs the page's clock at 0.94 speed during the flight so it leaves on beat 5 and arrives on beat 8. Captions switch on the beat in about a tenth of a second.

## The result on the beat, not the tap (2 Dec, owner's correction)

The hard cuts are gone: the app's own fades are back and captions fade over a third of a second. What sits on the beat is the visible change, so each tap comes early by the length of what it starts: Sign in 0.22 s before beat 3 (the middle of the landing page's 0.45 s fade is on the beat), the playlist button 0.2 s before beat 9 (the sheet is up on the beat), Surprise me on beat 5 itself (the map appears at once). The flight is still run at 0.94 speed to arrive on beat 8. Each caption and card fade has its middle on its beat.

## Major changes on counts 1 and 3 (2 Dec, owner)

Counting each bar 1 2 3 4 from the voice's first beat, every screen change now falls on a 1 or a 3: bar 1: the landing page on 1, Home on 3; bar 2: the map on 1, the flight arrives on 4 (the end of a movement, not a screen change); bar 3: the playlist on 1, Brazil on 3; bar 4: France on 1, the United States on 3; bar 5: the tree on 1, then the zoom; bar 6: Baroque lights up on 1; bar 7: the closing card on 1. This replaces the earlier beat lists.

## The owner's bar-by-bar layout (2 Dec)

Bars are counted 1 2 3 4 from the voice's first beat. Bar 1: the landing page on 1, Home on 3. Bar 2: the globe on 1 (a tap on Home's "The world map"), the shuffle button and take-off on 2, landing in Japan on 4. Bar 3: the playlist on 1 with all 30 songs shown, the list scrolls to its last song from 2 to 4. Bar 4: Brazil on 1, France on 2, the United States on 3. Bar 5: the tree, zooming for the whole bar. Bar 6: Baroque selected on 1, its card in the List on 3. Bar 7: the closing card. In the film the shuffle button starts the trip directly (in the app it first opens a sheet of four choices) and the flight is run at 1.24 speed to last exactly two beats. This replaces the earlier layouts.

## Intro re-timed; a trimmed copy for Instagram (2 Dec)

Bar 1 is now: the opening line on 1, the landing page on 2, Home on 4 (the first beat of the video, the 4 before the voice, is black). The rest is as in the layout above. Instagram plays the music about three quarters of a beat early once a story is posted, whatever its editor shows, so a second file has the first 22 frames (0.73 s) cut: `ffmpeg -i promo.mp4 -vf "trim=start_frame=22,setpts=PTS-STARTPTS" ...`. That copy is the one to post; the full one is the reference.

Later the same day: the landing page is built afresh as it comes into view, so its globe swings round to the first place (Japan 1983) and settles, with the page's clock at 0.62 speed so the slowing takes the two beats; and the List card's arrival highlight is left out.

Final lengths: the full video is 922 frames (30.73 s) so that the Instagram copy, with its first 22 frames cut, is exactly 900 frames (30.00 s) and the closing card lasts to the end of the last phrase.
