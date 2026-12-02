# Promo video (2 Dec)

A 21-second portrait video (1080×1920, 30 frames a second, silent) filmed from the real app.

- `film_app.py <folder>`: opens `dist/index.html` at phone size with the page's clock stopped and saves one picture per 1/30 s: the landing page, Sign in, Home, Surprise me (fixed to Japan 1985 for the film), arrival, the playlist, three more places as stills, then the tree zoomed to Baroque. Needs Python Playwright and web access for the map outline and imagery. Run from the repository root after `python3 build.py`.
- `comp.html`, `comp.py`: put those pictures (in a folder `app/` beside them) into the phone frame with the captions and save the final frames to `fr/`; `ffmpeg -framerate 30 -i fr/%04d.jpg -c:v libx264 -crf 19 -pix_fmt yuv420p out.mp4` joins them.
- Three things in the film are not what the app does on its own: the shuffle's destination is fixed; the Google sign-in screen cannot be filmed, so after the tap on Sign in the film goes on from Home as a visitor without an account sees it; and the playlist is held shut for 0.9 s after arrival, against the app's 0.5 s.
