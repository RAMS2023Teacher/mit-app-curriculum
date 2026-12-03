# Class Screen (projector display): spec

A description of AppVenture's Class Screen, written so it can be rebuilt in another version of the
course (for example, a Scratch version). Swap in your own lessons where it says *[your lessons]*.

Files: `src/pages/ClassScreen.tsx` (page), `src/components/ScreenReview.tsx` (review dialog),
`src/lib/screen.ts` (all the rules below as pure functions), `src/styles/screen.css` (`.cs-*`).
Tests: `npx tsx --test tests/screen.test.ts` and `tests/browser/screen-demo.cjs`.

## Purpose
The page the teacher projects during the work period. In one glance students see how long is left
in class, what to work on, a question to talk about, where every team is, recent wins, and who to
ask for help. The teacher can also clear the review queue and answer help requests from it.
It only shows positive information: no grades, failed quizzes, or returned work.

## Access and layout
- Teacher-only, at `/class/:id/screen`. Hides the normal site menu.
- **It never scrolls.** The screen is drawn on a fixed logical stage, **1600 × 900**, and scaled
  with one CSS transform to fit the window (`stageFit`). Re-fit on window resize, on
  `fullscreenchange`, and when the fonts have loaded. Sizes inside the stage are in px, so the
  text-size setting cannot break the fit.
  - Taller windows (4:3, 16:10) get a taller stage (up to 1600 × 1200) instead of empty bars.
  - Test at 1280×720, 1366×768 and 1920×1080, with 5 teams and with 12.
- **Below 900 px wide** (a phone) it is a normal scrolling single column instead.
- Stage layout: a **header bar**, then **three columns**: left 410 px (clock, mission, question),
  centre (race), right 390 px (needs help, recent wins). The right column goes away when it has
  nothing to show.
- Lists drop **whole items** that do not fit (never half a row): wins, the help list (with
  "+N more"), and the partner-talk line of the question. Help does not push wins off the screen:
  wins give up their space first (wins keep a small minimum; help rows beyond that become "+N more").

## Header bar (dark blue)
1. **Class name** (one line, ellipsis).
2. **Pills**, each hidden at zero:
   - **✋ N need help** (red button). Pulses for a few seconds when a new request arrives.
     Clicking it flashes and focuses the help card.
   - **💤 N idle** (not shown when idle markers are hidden).
   - **📥 N to review** (gold button): opens the review dialog.
3. **Buttons:** 🔔 test sound, ⚙ **Setup**, ⛶ **Full screen** / **Exit full screen**, ✕ **Exit**.
   - 🔔 turns sound **on** if it was off, rings the doorbell, and shows the note "This is the sound
     when a student asks for help". While sound is off, "🔇 Sound is off" shows next to the bell.
   - If the browser refuses full screen (it does inside an embedded frame), show "Press F11, or the
     full-screen key on a Chromebook". Exit also leaves full screen.
4. **Offline banner** under the header while the server cannot be reached: "Can't reach
   AppVenture. Retrying…" (window event `appventure-online`, `detail: boolean`).

## Left column

### Card 1: the one clock (time to the end of class)
There is one timer: when class ends. Saved as `timerEnd` (a timestamp, so it survives a refresh and
is the same on every computer) and `timerStart` (when it was set, for the progress bar).

| State | When | Shows |
| --- | --- | --- |
| none | no end time, or the end time is **more than 3 hours** in the past | "🕐 Time now", big `2:18 PM`, the date, a **Class ends at [time] Start** form, chips **10 / 15 / 20 / 30 / 45 min** |
| counting | more than 5 min left | "⏳ Time left in class", big countdown (`m:ss`, or `h:mm:ss` from one hour), "Now 2:18 PM · Class ends 2:55 PM", a thin bar of the period used, chips **+5 min**, **Change**, **Clear** |
| warn | 5 min or less | the same, on orange |
| save note | 3 min or less | adds "💾 Save your work" |
| over | 0 | red: "🔔 Class is over", "Save and export your .aia", same chips |

- A typed time that has already passed today is refused: "That time has passed today. Pick a later time."
- **+5 min** counts from `max(end, now)`.
- Timer changes save **only** the timer fields (the current board with `timerEnd` / `timerStart`
  replaced), never half-typed text from Setup, and paint at once (optimistic).
- The clock ticks in its own small component, so the rest of the screen is not redrawn each second.
- The ticking number is **not** a live region. Only state changes are announced politely:
  "5 minutes left", "Class is over". One soft chime at each of those two moments (if sound is on).
  Nothing is announced or chimed on first load.

### Card 2: 🎯 Today's mission (soft yellow)
- The teacher's mission text, large (smaller type for long text, 4 lines at most). Empty:
  "Keep building! Finish your current lesson, then try the Remix."
- Under it, an **agenda** of up to 3 short lines, numbered 1–3, big.

### Card 3: ❓ Question of the day
A **discussion** question. Never a quiz item (students are graded on those), so no A–D options.
- **Teacher's own question** if one is saved **and it was typed today** (`questionDay` = today's
  local `YYYY-MM-DD`). Yesterday's question never lingers.
  If it has an answer, a **Reveal answer** button shows it in a green box. The answer hides again
  whenever the question text changes.
- Otherwise the **big question of the focus lesson**, with "From 📦 [Lesson]" and, when there is
  room, the lesson's partner prompt under "👥 Talk with your partner".
- **Focus lesson** = the lesson the teacher pinned in Setup, else the lesson the most teams are on
  now. Ties go to the **earliest lesson in course order** (never by XP, so it does not flip during
  class). Teams at a fork, or at an unknown place, are not counted. Nobody anywhere: the first lesson.
- A lesson with no big question: "What is one thing your app will do by the end of class?"
- Long questions use smaller type (by length: ≤60, ≤110, ≤170 characters, longer), balanced lines.
- 🔊 reads the question aloud.

## Centre column: 🏁 Race to Launch Day
- **Milestone strip:** one emoji per required lesson (AppVenture: 👋 ⚡ 📦 🔀 🧪 🔁 📋 🧩 🏢 🏢 🏢 🏆
  🚀 🧗; use *[your lessons]*). The number of markers and of track segments comes from the team's
  required-lesson count, not a fixed 14.
- **One row per team, sorted by XP** (then name). Each row: level shield, **team name**, what they
  are **working on now** (lesson title, or "🔀 [choice]" at a fork), a row of member avatars; the
  **track** with a green fill (completed ÷ required) and the team logo at the end; "⭐ XP".
- **Markers on members:** ✋ (red outline) for a student who asked for help, 💤 (greyed) for an
  idle one. With no avatars available, small initials chips are used instead. When rows are too
  small for the member row, ✋ / 💤 show next to the team name.
- **Rows shrink to fit** (`raceLayout`): row height and logo size come from the space; the member
  row is hidden under 74 px per row, the "working on" line under 42 px. **More than 8 teams: two
  columns** (no shields or strip, side columns a little narrower). Names use smaller type before
  they ellipsise.
- When a team **moves forward** since the last update its logo hops twice with a ⭐ (not on first
  load, not with reduced motion).
- A **🏙️ skyline** toggle swaps the rows for the street of headquarters. A Pitch Day funding board
  shows above the race while a round exists.
- No teams yet: "Companies show up here when students make them."

**🙋 Stuck? Ask an expert** (under the race, dashed line): for each lesson a team is on now, the
teams that already finished it, as chips (up to 3 per lesson; 4 lessons, or 2 when there are more
than 6 teams; the focus lesson first). Hidden when empty or switched off.

## Right column

### ✋ Needs help (soft red; only while someone is waiting)
- Oldest first. Each row: avatar (or initials), **name**, the exact place ("Loops & Timers · Step
  3: …"), the student's note in quotes, the wait, and a green **✓ Helped** button.
- **Wait:** "just now", "3 min"; **amber** from 5 minutes ("waiting 6 min"); **red** from 10.
- **Peer helpers:** "🙋 Ask: [Team A], [Team B]" = up to 2 **other** teams that have completed the
  lesson the request is about. The place text starts with the lesson title; the longest matching
  title wins.
- **✓ Helped is instant:** the row goes at once and stays hidden for 20 s even if a slow update
  still lists it. If saving fails it comes back with a short note.
- **New request:** doorbell (ding-dong twice), the card flashes red, the header pill pulses. Never
  on first load.
- A student who was removed shows as "Student", never "undefined".

### 🎉 Recent wins
- Only the **last 7 days**, newest first, at most **6**, and at most **2 per student and 2 per
  team** so more of the class is celebrated. New wins pop in.
- **Approved build:** 🚀 "[Team] shipped [Project]" (⭐ and "+ bonus quest" with the bonus; the
  student's name on solo lessons). **Passed quiz:** 🧠 "[Student] passed the [Lesson] quiz", 💯
  for a perfect score. **Never:** failed or excused quizzes, returned or pending work.
- Empty: "🌱 The first win of the week is coming. Will it be yours?"

## Work review dialog (📥)
- Rows are the pending submissions, **oldest first**: team logo and name, lesson title, the
  auto-check summary ("7 of 8 checks passed"), "⭐ Bonus claimed", and **🔗 Open link** when the
  work has an http(s) link.
- **✓ Approve** (with a "+ bonus" tick only when the bonus was claimed) and **↩ Send back**, which
  opens four ready-made reasons as buttons: "Test it again and fix the bug", "A required part is
  missing", "Add the remix", "Show me in person". Nothing is typed on the projector.
- **Instant:** the row leaves and the header count drops at once. Reviewed rows stay hidden for
  30 s so a slow update cannot bring them back. If saving fails the row returns with a short note.
- Footnote: "Only company names and lesson titles show here. Feedback goes to the company's own
  screen." Esc and a click outside close it; focus stays inside while it is open.

## Setup dialog (⚙)
- Today's mission; up to 3 agenda lines; question of the day (placeholder "Blank uses: [the
  lesson's big question]") and its answer; lesson select ("Automatic: the lesson most companies are
  on", then every lesson); switches: hide recent wins / ask an expert / 💤 idle markers / help
  notes; arcade controls.
- **✓ Done** saves and closes. ✕, Esc and a click outside close without saving.
- Saving a typed question sets `questionDay` to today; a blank question clears it. A question from
  another day is not carried into the box.
- With **hide help notes** the public list shows only name and place. With **hide idle** there is
  no 💤 anywhere. Hidden wins / experts give their space to the race.

## Data the page needs
- **Class board:** `{ goal, agenda[≤3], question, answer, questionDay, lessonId, timerEnd,
  timerStart, hide: { wins, experts, idle, helpNotes } }`. Saving replaces the whole board, so
  always start from the current one.
- **Each team:** name, logo, members; XP and level; lessons completed and required; current
  position (a lesson, or the fork being chosen); completed lessons; each member's quiz results.
- **Approvals**, **pending submissions** (with auto-check results, link, bonus claim), the **help
  desk** (requests with name, place, note, time; idle students), and member avatars if there are any.
- **Lessons:** title, icon, project name, big question, partner-talk prompt.
- **Updates:** live, or polled (help every 10 s, the rest every 20 s or so). Only the clock ticks
  every second.

## Look and feel
- Bright game style: sky-blue dotted background, panels with thick navy outlines and a hard drop
  shadow, rounded corners, chunky buttons that press down. Works in the dark theme.
- Fonts: **Lilita One** for headings and big numbers, **Nunito** for text. Evenly spaced digits so
  the clock does not jiggle.
- Motion: wins pop in, fills slide, logos hop, the help card flashes. All off with reduced motion.

## Privacy rules
- Students appear only by the name they typed (first name + last initial) or team name. No emails.
- Never show grades, failed or excused attempts, returned work, or who is behind.
- Review feedback is never shown on the projector; help notes can be hidden.
