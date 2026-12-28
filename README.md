# Tom & Jerry Chase

An interactive **p5.js** + **p5.play** animation where Jerry teases Tom in the garden and Tom stalks across the path until he stops right in front of Jerry.

**Live demo:** https://jai2021.github.io/tom-and-jerry/

## Controls

| Action | Keyboard | Mouse / Touch |
| --- | --- | --- |
| Make Jerry tease Tom | `→` (Right Arrow) | Click **Tease** or left half of canvas |
| Send Tom chasing (hold to sprint) | `←` (Left Arrow) | Click **Chase!** or right half of canvas |
| Reset & replay | `R` or `Space` | Click **Reset** (or canvas after caught) |

## What Was Improved

- Matched canvas dimensions (`975×705`) to `garden.png` so the background fills cleanly with no cropped edges or white borders.
- Fixed collision spacing (using visible character sizes instead of unscaled image widths) so Tom stops face-to-face with Jerry instead of teleporting back to the start.
- Used all sprite frames in the right order: `cat1` (resting), `cat2`/`cat3` (walking), `cat4` (sitting innocently), `mouse1` (cheese gift), `mouse2`/`mouse3` (teasing), and `mouse4` (inspecting with magnifying glass).
- Registered animations once in `setup()` and stopped calling `keyPressed()` inside `draw()`.
- Added ground shadows, speech bubbles, responsive centered layout, on-screen controls, and replay support.

## Run Locally

Serve the folder with any static HTTP server (needed for loading local images) and open `index.html`:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.
