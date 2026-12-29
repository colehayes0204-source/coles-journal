# Cole's Journal (v1.11.0)

A futures trading journal for colehys. The title screen puts the rule streak first. Today is a gated daily flow. Trades stay on this computer.

## What's new in 1.11.0
- The moving background is gone. The title screen is a plain terminal, with a glow on the rule streak that grows with the streak.
- Screens, stages, lessons, and dialogs move with short transitions. Numbers count when they change.
- Several accounts can be current at once. History holds only the past ones.

## What's new in 1.10.0
- Teaching content is only from the three Accurate Tradez videos. Other built-in checklists and suggested models are gone.
- The title screen keeps the looping terminal motion visible, with the rule streak as the focal point.
- Accounts can use static drawdown, trailing drawdown, or no drawdown type. Expenses and payouts have separate forms.

## What's new in 1.9.0
- Title screen shows rule streak, winning-day streak, and month R, with one next action. A looping canvas sits behind the screen. It is decoration, not a market.
- Today is gated: prep, then trade or no trade, then log, then review. A trade taken before prep is marked off plan.
- Accounts tracks funded accounts, expenses, monthly fees, and payouts. Cash totals stay separate from trading P&L.
- Education is a set of short lessons from the three Accurate Tradez videos, with diagrams inside the lessons they explain. My Rules holds the editable plan. Rule checks on a trade start unanswered.
- Built-in teaching comes only from those Accurate Tradez videos.
- XP, levels, and achievements are gone.
- On first launch of this rebuild, the old journal is copied to a dated backup and verified before the live folder starts empty. Settings can restore that backup or open its folder. The app never deletes the backup.
- The app still opens in light mode, even if dark was saved.

## What's new in 1.8.0
- Rebuilds the journal around the daily plan, with a verified backup before the fresh start.

## What's new in 1.7.0
- Office is the home screen: routes to the daily checklist, the playbook, the trade log, and the calendar.
- Playbook holds the Accurate Tradez notes, with video timestamps, diagrams, and room for your own notes, setups, and chart screenshots.
- The daily checklist saves per day and starts empty the next day. A trade can keep that day's checklist, the sequence, whether the plan was followed, and screenshots.
- A saved dark theme stays dark. A fresh install opens in the light office.

## What's new in 1.6.0
- A gated checklist lived here in earlier builds. It is no longer part of the app.

## What's new in 1.5.0
- **Gym** is a month calendar next to the P&amp;L calendar. A day with hours is tinted the same pastel green.
- Each day stores hours (or a start and end time that fills the hours), a list of meals, and notes. The month header shows hours, sessions, average hours, and meals. Gym data lives in `gym.json`, apart from the trade log.

## What's new in 1.4.1
- Positive P&amp;L, wins, and R are a light pastel green. Losses are a light pastel red. The rest of the app stays black, white, and grey.
- The equity curve is green above zero and red below it, with a faint fill under the line. Calendar days get a very light tint.

## What's new in 1.4.0
- The whole app is restyled in black, white, and grey. Headlines are large. Data is set in a small mono face. Green and red are gone except for a quiet white-versus-grey P&L.
- The trade log uses the same fields, laid out as a clean editorial form.

## What's new in 1.3.0
- Opens straight into a trading dashboard. The entrance screen is gone.
- Accounts for Topstep and Tradovate, with daily loss, trailing drawdown, and consistency meters.
- Futures P&L from point value, playbook stats, reports, a daily journal, and CSV import/export.

## What's new in 1.2.7
- Clicking the entrance opens Home again. The full-screen photo is taken down before the window fades in, and a graphics crash no longer closes the app.

## What's new in 1.2.6
- Custom start-screen photos stay at full resolution. A 4K image is copied as-is and is not scaled or blurred behind the clock.
- Dark mode is a neutral dark grey. The sky blue accent stays on buttons and active states.
- The Mentors feed and Hunter License card are gone. Profile is just your name, handle, and account.
- **Motivation**: quotes and videos, with pins and drag to reorder. A pinned quote can sit on Home.
- **Education** is sorted by mentor, with colors, rename, and a move menu on each video.
- **P&L** days can hold video recaps. A dot marks a day that has one.

## What's new in 1.2.5
- **Start screen library**: add images and videos in Settings. Random picks a different one each time the start screen opens, or pin one tile. Each video has its own speed. The dock video stays in the library.
- **Close journal** in the top bar (also Esc, and Ctrl/Cmd+W) fades back to the start screen without quitting. An unsaved trade draft is still there when you enter again.

## What's new in 1.2.4
- The dock entrance shows again on every launch and stays until you click or press a key.

## What's new in 1.2.3
- The app opens again. 1.2.2 could sit on a white screen because two scripts both declared the same name.

## What's new in 1.2.2
- Theme songs play. An uploaded mp3 is copied into the app data folder and streamed from there, including when that folder is named Cole's Journal.

## What's new in 1.2.1
- The entrance clock and name sit directly on the video. The white panels are gone.

## What's new in 1.2.0
- **Entrance**: Cole's dock video loops at half speed, with the local clock, New York time, and Asia / London / New York session pills (ET hours, including the weekend close). It stays until you click. "colehys" sits at the bottom.
- **Theme song**: choose an audio file in Settings. It plays on the entrance and fades out when you enter. Nothing is bundled.
- **Home** fills the window. **Light, dark, and system** themes, with a sun/moon toggle in the top bar.
- **P&L calendar**: net dollars and R by day, weekly totals, and a click-through to that day's trades.
- **Education**: videos grouped by mentor. Local files play in the app; YouTube links embed; other links open outside.

## What's new in 1.1.0
- **Updates**: the installed app checks GitHub Releases on launch and every 4 hours, downloads in the background, and shows an **Update ready** pill. It installs only when you click **Restart**. Settings shows the current version and **Check for updates**.
- **Windows** is now a per-user NSIS installer (`ColesJournal-Setup-1.1.0.exe`, no admin). Portable builds cannot auto-update. Journal files stay in `%APPDATA%\Cole's Journal` across updates. See `RELEASING.md`.

## What's new in 1.0.3
- Renamed from Gon Journal to **Cole's Journal**. On first launch, data in the old `Gon Journal` folder is copied over automatically, and the old folder is left untouched.
- Entrance: the Gon rod GIF fills the whole window edge to edge, with a small "colehys" in the bottom-left corner that reveals letter by letter with a shimmer, and a small COLE'S JOURNAL line under it. It then blur-fades into the app. Click or press any key to skip.
- 1.0.3: removed every terminal-style prompt line (entrance prompt and progress bar, the status line under the tabs, the Log-a-trade card label, the wizard's step prompt). The wizard now shows a plain "Step 2 of 8".
- Home: an animated "Hello, Cole." greeting and a large **Log a trade?** prompt that opens an 8-step guided wizard (when/what → direction & setup → levels → result → rules → feelings → screenshots → review).
- **Rule streak**: consecutive logged trading days on which every trade kept every rule, with current and best counts, an animated flame and the last 14 days as dots. One broken rule resets it. Calendar days show ✓ or ✕ rule marks. Rules are editable in Settings and default to the 4 mental rules from the Notion journal.

## Tabs
- **Title**: rule streak, winning-day streak, month R, and the next action for today.
- **Today**: prep checklist, trade or no trade, log, and review. Each step waits for the one before it.
- **Log**: trade list and month calendar. Click a day to filter. A trade records instrument, direction, prices, size, P&L, R, setup, session, screenshots, account, and an explicit followed/broken check for each rule.
- **Accounts**: funded accounts, expenses, monthly fees, payouts, and cash totals by account and by month.
- **Education**: Accurate Tradez lessons, timestamps, and diagrams.
- **My Rules**: the editable plan, suggestions from the notes, and the most broken rule.
- **Settings**: backup restore, data folder, theme, and animation (`full`, `calm`, or `off`).

Shortcuts: `Ctrl/Cmd+N` new log, `Ctrl/Cmd+1..6` switch tabs, `Esc` close.

## Mentors / X API
Uses only the official X API v2: `GET /2/users/by/username/:handle`, then `GET /2/users/:id/tweets?expansions=attachments.media_keys&media.fields=url,preview_image_url&tweet.fields=created_at` (excluding retweets and replies). No scraping.
You need your own **Bearer Token** from the X Developer Console (console.x.com). As of late 2026, X has no free read tier. Reads are prepaid pay-per-use: about **$0.005 per post returned** and **$0.010 per user lookup**, and repeat reads of the same post within a UTC day are free. To keep costs low, the app looks up each handle once (cached), pulls 20 posts the first time, and after that asks only for posts newer than the last one it has (`since_id`). Rate limits (429) back off until `x-rate-limit-reset`. 401, 402, and 403 errors appear in plain English on the Mentors tab.

## Data location
`settings.json`, `logs.json`, `education.json`, `motivation.json`, `recaps.json`, `screenshots/`, `videos/`, `thumbs/`, `theme/`, `backgrounds/`, `motivation/`, and `recaps/` live in the OS app-data folder:
- Windows: `%APPDATA%\Cole's Journal`
- macOS: `~/Library/Application Support/Cole's Journal`
- Linux: `~/.config/Cole's Journal`
The installer and later updates use this same folder and do not delete it. To back up, copy that folder.

## Install / run
- **Windows**: run `ColesJournal-Setup-1.6.0.exe`. It installs for the current user (no admin) and adds a desktop shortcut and a Start menu shortcut named Cole's Journal. The app is unsigned, so SmartScreen will show "Windows protected your PC". Click **More info → Run anyway**. After that, updates download in the background; click **Restart** on the Update ready pill to install them.
- **macOS**: unzip `ColesJournal-1.6.0-mac-arm64.zip` (Apple Silicon) or `-mac-x64.zip` (Intel) and drag **Cole's Journal.app** to Applications. The app is unsigned and not notarized, so Gatekeeper blocks the first launch. Right-click the app, choose **Open**, then **Open** again, or go to System Settings → Privacy & Security → **Open Anyway**. If macOS says the app "is damaged", run `xattr -cr "/Applications/Cole's Journal.app"`.
- **Linux**: `chmod +x ColesJournal-1.6.0-linux-x86_64.AppImage && ./ColesJournal-1.6.0-linux-x86_64.AppImage` (needs FUSE; otherwise add `--appimage-extract-and-run`).
- **From source (any OS)**: install Node 18+, then `npm install && npm start`.

## Develop / build
`npm test` runs the unit tests (logs CRUD, stats, rules and rule streak, mocked X API). `test/e2e-ui.js` drives the real UI and the wizard (see `test/e2e-result.json`), and `test/migration.sh` checks the old-folder migration. `test/screenshots.sh` captures every tab under Xvfb. `build/build-all.sh` rebuilds icons and local artifacts from Linux without wine (the Windows file it produces is portable and does not auto-update). The release installer is built on Windows by GitHub Actions; see `RELEASING.md`. Put the supplied images in `build/source-images/` first (see the README there).

## Credits
Cole supplied the Gon images (portrait, banner, GIF) for his personal use. This app is not affiliated with Hunter x Hunter or its rights holders. Do not redistribute it with those images. Fonts: Inter and JetBrains Mono (SIL OFL, bundled).
