# Casino Night Derby

A projector-friendly horse racing simulator for a student casino night. Students wager **physical tickets** at the betting windows; the site posts fixed odds, runs the race on the big screen, and gives the cashier a quick payout table. There are no accounts, no backend, and no real-money handling.

**Live site:** [mrmartellato.github.io/casino-night-derby](https://mrmartellato.github.io/casino-night-derby/)

![The betting board](docs/betting.jpg)

| The race | The result |
| --- | --- |
| ![Animated race](docs/race.jpg) | ![Official result and quick pay table](docs/results.jpg) |

## The short version

1. Open the site on the laptop connected to the projector.
2. Click **Race Office** → **Open display window**. Drag that window to the projector and press `F` for fullscreen.
3. Set up the event name and race card, then print a copy of the card for the betting windows if you want one.
4. Students wager physical tickets on one horse to win.
5. Click **Start Race**. Betting closes, the countdown runs, and the field races.
6. Pay winning tickets from the multiplier on the result screen. Press `O` on the laptop to reopen the Race Office, then **Next Race**.

Everything is keyboard-friendly: `O` office, `F` fullscreen, `M` sound, `Esc` close.

## What it does

- **Eight-runner card** with gate numbers, jockey silks, fixed whole-ticket multipliers capped at ×12, and a big-screen tote board.
- **Animated race** with a starting countdown, starting lights, live race call, dust, and a checkered finish line. Race outcomes include the occasional photo finish.
- **Official result** with the winner, full order of finish, margins, the winning multiplier, and a quick-pay table for 1, 2, 5, 10, and 20-ticket stakes.
- **Race Office** for running the night: start/cancel, card editor, shuffle, print, event branding, countdown length, sound, fullscreen, race log, and CSV export.
- **Same-browser second window** so the operator can keep the office on the laptop while the projector shows a clean display. The display window hides the office button and opens muted to avoid doubled audio.
- **No network dependency** after the page loads. Fonts and assets are local and embedded; there is no analytics or external request.
- **Persistence** in browser `localStorage`, so a refresh during the event does not lose the card, race log, or current result.

## How a race becomes a payout

The board uses **fixed, whole-ticket multipliers**. The multiplier is the total return per 1 ticket wagered, including the stake.

| Posted multiplier | 1 ticket returns | 3 tickets return | 10 tickets return |
| --- | ---: | ---: | ---: |
| ×3 | 3 | 9 | 30 |
| ×5 | 5 | 15 | 50 |
| ×12 | 12 | 36 | 120 |

Every card caps the maximum multiplier at **×12**. That limits the return per ticket, but it is not a cap on the total payout if a student wagers a large number of tickets. If your event wants a maximum payout per bet slip, enforce that rule at the betting window; the site does not track wager amounts.

Only **win betting** is supported. The race result screen shows the winner's multiplier and a quick table; for any other stake, multiply the number of tickets by the posted multiplier. This site does **not** take or track wagers — volunteers at the windows handle the physical tickets.

The finish order is simulated when the race starts, seeded by the card's odds and a stored seed. Both windows and any page reload show the same result for that race.

## Running a smooth night

Before the doors open:

- [ ] Open the live site and run one practice race. Use **Event → Reset the night** afterward.
- [ ] Open the display window and put it on the projector. Check that the full track and the bottom race call are visible.
- [ ] Set the event name and tagline in **Event** if you want something other than “Casino Night Derby.”
- [ ] Decide your ticket buy-in/payout policy and brief the volunteers.
- [ ] Print the race card for the betting windows if your volunteers want a paper reference.
- [ ] Test the sound level, or mute it for a quiet room.
- [ ] Make sure the laptop will not sleep during the event.

Race rhythm:

1. **Betting open** — the board is on screen. Students pick a horse and hand over tickets at the windows.
2. **Start race** — the office closes and the countdown begins.
3. **Race** — the live call updates through the race.
4. **Official result** — the winner and quick-pay table stay on screen while the cashier pays out.
5. **Next race** — reopen the office with `O`, press Next Race, and the next card opens for betting.

The Race Office automates the transitions; you do not have to time anything. The result appears on its own.

## The Race Office

| Tab | What it is for |
| --- | --- |
| **Control** | Start the race, start immediately, cancel a start, abort a race, or move to the next race. Also opens the display window, fullscreen, sound, and the pay-card printer. |
| **Card** | Change the race title, distance, runner names, and odds. Shuffle the whole field or reroll one name. Print the card. Editing locks when the countdown starts. |
| **Event** | Event name and tagline, countdown length, sound/fullscreen, and **Reset the night**. |
| **Log** | Completed races (winner, second, odds, photo finish) and a CSV export. |

The race log is written when you press **Next Race**, not the moment the result appears. That gives you a chance to read the result and pay out before it is filed.

### Changing the card fairly

Set names and odds **before the betting windows open**. Once students have wagers written, changing the posted multiplier is unfair. The card is locked as soon as the countdown begins; it reopens with a fresh card after the result when you press Next Race. The UI warns about this in the Card tab.

## Two screens

The intended setup is:

- **Operator window** on the laptop: the Race Office stays here.
- **Display window** on the projector: clean race board, no office button.

Open the display from **Race Office → Control → Open display window**. Press `F` in that window for fullscreen. Both windows use the same browser storage and sync through `BroadcastChannel`; they must be on the **same machine and browser profile**.

Notes:

- If the display window opens without sound, that is intentional. The operator window carries the audio. You can unmute the display from its own sound button if the projector has the speakers.
- The display window hides the Race Office button, but pressing `O` still opens the office there if you ever need it.
- If your browser blocks the popup, allow popups for the site and try again.
- On a single screen, the office closes automatically when the race starts. Press `O` to reopen it for the next race.

## Print and export

**Print race card:** Race Office → Card → **Print card**, or the quick-print button on Control. The print stylesheet hides the app and produces a clean one-page A4/Letter card with gate numbers, horse names, jockeys, silks, odds, and the payout explanation.

**CSV:** Race Office → Log → **Export race log (CSV)**. The file includes race, title, distance, winner gate/name, odds, second, photo-finish flag, and timestamp. It is a record of results, not of individual wagers.

## Offline / venue Wi-Fi

The site is a plain static page with no build step. If venue Wi-Fi is uncertain, download or clone the repository in advance.

**Best for two windows (Windows):**

```powershell
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

This starts a local server at `http://127.0.0.1:8765/` and opens it. Keep that terminal open during the event. On macOS/Linux:

```bash
python3 -m http.server 8765
```

Then open `http://127.0.0.1:8765/` in the browser.

**Single-screen fallback:** open `index.html` directly. The page and fonts work from disk. Browser privacy rules can prevent `BroadcastChannel`/storage sync between two `file://` windows, so use a local server if you need the second display window.

## Customize it

Most event-night changes can be made in the Race Office:

- **Event name/tagline:** Event tab. It updates the header, document title, and printed card.
- **Countdown:** Event tab. `0` starts the race immediately; `3`, `5`, and `10` are offered.
- **Race schedule:** Card tab. Eight runners, whole-number odds from ×3 to ×12, distance from 5 furlongs to 1 mile.
- **Sound:** Header speaker button or `M`. The tones and crowd are synthesized with Web Audio; there are no audio files.

For deeper changes:

- `assets/js/data.js` — horse-name pool, jockeys, race titles, silk colors, distance presets, and odds profiles.
- `assets/js/sim.js` — seeded outcome model, finish times, race-call generation, photo-finish threshold.
- `assets/js/track.js` — canvas racetrack, horse/jockey drawing, tote labels.
- `assets/js/app.js` — screens, office, results, printing, CSV, and sync.
- `assets/css/main.css` — the whole visual system.
- `assets/fonts/fonts.css` — self-hosted, base64-embedded Playfair Display and Barlow Condensed. Regenerate with `node tools/embed-fonts.js` after replacing the WOFF2 files.

The simulation is deliberately transparent: odds affect the hidden win probabilities, but upsets happen. The field and odds are generated locally and the race is not connected to any betting pool. If you want a specific result for a rehearsal, use the Card tab to shuffle until you get a card you like, or write a fixed seed into the state if you are comfortable editing the JSON.

## Deployment

The site is hosted with GitHub Pages from the `main` branch root. There is no build step and no package manager required.

To redeploy, commit and push the files; Pages picks up the change. The `.nojekyll` file keeps GitHub from processing the assets with Jekyll. All paths are relative, so the site works from a repository subpath.

## Safety and common sense

- **For entertainment only. No real money.** Physical event tickets have no cash value.
- Check your school's event and gambling policies before the night. This simulator displays odds and results but does not accept, hold, or redeem anything.
- The site runs entirely in the browser: no accounts, no database, no network calls, no analytics.
- The event state lives in that browser's local storage. A different browser, device, or private window starts with a fresh board. Use one browser for the whole event and reset before the doors open.

## Credits

- Design, code, and horse/jockey artwork: made for this project.
- Typefaces: **Playfair Display** and **Barlow Condensed**, SIL Open Font License. License texts are in `assets/fonts/`.
- Code license: MIT — see [LICENSE](LICENSE).
