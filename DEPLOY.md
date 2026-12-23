# Deploying AppVenture in your school Google account

AppVenture runs as a **Google Apps Script web app** in your school Google account.
All class data is saved in a Google Sheet in your school Drive. Nothing is sent to
any other company, so student data stays under your district's existing Google
Workspace agreement.

Setup takes about 15 minutes, once.

## 1. Create the script

1. Go to <https://script.google.com> signed in with your **school** account.
2. Click **New project**. Rename it **AppVenture** (top left).
3. Delete everything in `Code.gs`, then paste in the contents of
   [`apps-script/Code.gs`](apps-script/Code.gs) from this repository. Click **Save** (💾).

You do **not** need to paste the app itself. `Code.gs` loads it from this GitHub
repository (`apps-script/index.html` on the `main` branch), so updates arrive on their own.

## 2. Allow it to run

1. In the function dropdown at the top, choose **clearAppCache**, then click **Run**.
2. Google asks you to authorize. Choose your school account and click **Allow**.
   It asks for three things:
   - **See, edit, create and delete your spreadsheets**: to save class data in the "AppVenture Data" sheet.
   - **Connect to an external service**: to load the app's page from GitHub. No student data is sent there.
   - **See your primary email address**: to know who is signed in.

   If your district blocks this step, ask IT to allow Apps Script for teachers.

## 3. Publish it as a web app

1. Click **Deploy → New deployment**.
2. Click the gear ⚙ next to "Select type" and choose **Web app**.
3. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone within *Holliston Public Schools* (your district's name appears here)
4. Click **Deploy** and copy the **Web app URL**. It looks like `https://script.google.com/a/macros/holliston.k12.ma.us/s/…/exec`.

## 4. Set up your class

1. Open the Web app URL yourself first. Type your name, choose **I'm a teacher**, and create a class.
   The teacher role is only available to the account that owns the script, plus anyone you add in step 6.
2. Post the Web app URL and the class join code in Google Classroom.
3. Students open the link (already signed in to Chrome with their school account), type their
   **first name and last initial**, choose **Student**, and enter the join code.

## 5. Connect Google Classroom (optional)

This lets you import classes and students, create a Classroom assignment for each lesson,
and send grades back to Classroom (and from there to PowerSchool).

1. In the script editor, click **Services (+)** in the left sidebar, choose **Google Classroom API**, and click **Add**.
2. Run **clearAppCache** once more and **Allow** the new Classroom permissions:
   - see your courses and their rosters, including student emails (to match students to their sign-ins)
   - create assignments and grade them (only assignments AppVenture creates)
   - create the "AppVenture" topic
3. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.** The URL stays the same.

Then in AppVenture:

- **My classes → Import from Google Classroom:** choose a course. AppVenture makes the class and adds every
  student as *first name + last initial*. Students open the link and land straight in the class, with no join code.
- **Class → 📅 Assignments tab → Post to Classroom:**
  - **Sync roster** adds students who joined the course later.
  - **Create assignments:** tick lessons (or "Select core lessons"), set points, and create. Each assignment has the
    lesson summary and an **Open in AppVenture** link straight to that lesson, under an **AppVenture** topic. They're
    saved as drafts unless you tick "Publish now". You can also create one from a lesson's teacher panel.
  - **Send draft grades:** for every lesson with an assignment, each student gets
    **30% × their own best quiz score + 70% when the build is approved (+10% extra credit for an approved bonus quest)**.
    Students who haven't started are left blank. Grades go in as **drafts**: open the assignment in Classroom,
    check them, and click **Return**. Returned grades go to PowerSchool through your normal Classroom sync.

Good to know:
- Classroom only lets AppVenture grade assignments AppVenture created. Assignments you made by hand can't receive grades.
- Only the account that owns the script can use the Classroom features (co-teachers can't).
- Imported students' emails are stored only in the teacher-only rows, the same as for students who joined by code.
- To change the grade formula, edit `src/lib/grades.ts`.

## 6. Updating

- **App changes** (lessons, screens): once they are on the `main` branch on GitHub, they appear
  within 10 minutes. To see them right away, run **clearAppCache** in the script editor.
- **Server changes** (`apps-script/Code.gs`): paste the new file, then **Deploy → Manage deployments →
  ✏️ Edit → Version: New version → Deploy**. The URL stays the same.

## 7. Optional settings

In the script editor: **Project Settings (⚙) → Script properties → Add script property**

| Property | Value |
|---|---|
| `TEACHER_EMAILS` | Co-teachers allowed to choose the teacher role, comma-separated, e.g. `jsmith@holliston.k12.ma.us` |

## After a big update

When `apps-script/Code.gs` changes (the release notes say so), do this once:

1. Paste the new `Code.gs` over the old one and **Save**.
2. Run **clearAppCache**. If Google asks you to approve again, click **Allow**. (The translate feature uses Google's
   own translation service inside your account.)
3. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.**

Until you do, the new page still works, but new features show "This needs the newer server file".

## The 10-class unit

New classes start on it, with the Skill Check open and required. For a class you already have, tap **Switch to 10 classes** on its
Overview, or use **Settings → How long is the unit?** Nobody loses work or XP, and you can switch back. Then on **Assignments** tap
**Spread**, tick the lessons in the unit, and pick the first day.

The rule that students finish the Skill Check first is checked in the page, not on the server, so treat it as a reminder, not a lock.

## Assignments, due dates and tracking

**Class → 📅 Assignments tab** (works without Google Classroom too):

- **Plan:** tick lessons to assign them and give each a due date. Drag lessons onto the calendar, or use **Spread**
  to lay out due dates across your class days. Students see "My assignments" on their home page, soonest first.
- **Post to Classroom:** creates the Classroom assignments with the same due dates. **Check Classroom** picks up
  changes you made there.
- **Tracking:** a student-by-lesson grid of who is done, late or missing. It opens at once from AppVenture's own
  data. **Compare with Classroom** adds what Classroom says was turned in.
- **Grades:** see the grade each student would get, pick how grades are worked out, and send them as drafts.

## Markets and Pitch Day

- Each company picks a **target market** (who they build for) on the **Pitch Day** page. Capstone idea cards change to
  fit that market. After their first product, a company can **diversify** into a second market.
- Each company fills in a short **pitch card**.
- On Pitch Day, open a **funding round**. Every student gets the same play money ($1,000 unless you change it) to
  invest in other companies, never their own. You are the lead Shark with a bigger budget.
- Totals can stay secret until you close the round. Closing it pays **company XP and badges only**: reached the goal
  +100, most raised +150, the Shark's pick +50. Grades are never touched.
- The Class Screen shows the round while it is open and the results after.

## The arcade

- Students bank 5 minutes of play time for every finished lesson (up to 15 minutes). High scores win avatar parts
  that cannot be bought.
- **You decide when.** Nobody can race until you **open the arcade** (10 or 30 minutes) from the class page or the
  Class Screen's Edit panel. While it is open, each race uses the student's own banked time. You can close it early,
  or give everyone 5 more minutes as a reward.
- The server keeps the clock and refuses scores that are too high or races that end too early.

## Using AppQuest instead of MIT App Inventor

AppQuest is the teacher's own App Inventor site. It has its own sign-in (class code, username, PIN) and is not linked to Google.

1. Open your class, then **Settings**. Under "Where students build", pick **AppQuest**.
2. Type the class code students use there. Never type PINs. AppVenture does not store usernames or PINs.
3. Save. Every "Open AppQuest" button now goes to the AppQuest sign-in with the class code filled in.

On a build lesson, students paste their AppQuest share link (it looks like `https://your-site/s/...`). Only share links from your AppQuest address are accepted in that box. In **Review**, press "View the project here" to open it in the page, or "Open in a new tab".

The in-page viewer needs AppQuest to allow it: the share page must load inside a frame, and if it needs sign-in, the sign-in cookie must work inside a frame. If the viewer shows a sign-in page or stays blank, use "Open in a new tab".

## Skill Check and the Growth report (for a Student Learning Goal)

The Skill Check is the same 24 questions before and after the unit. Each question is tied to one Massachusetts DLCS standard (11 standards, at least 2 questions each). It is never a grade. Students get 40 XP for finishing, whatever they score.

1. Open your class, then **📈 Growth**. Press **Open it** under "Before the unit". Students see a Skill Check card on their home page.
2. When everyone is done, press **Close it**. Students do not see their before score or the right answers.
3. At the end of the unit, open "After the unit". Students see how much they grew.

The Growth tab shows the class average before and after, how many students met their growth target (80% or higher on the after check, or 30 percentage points of growth), results by standard (weakest first, with the lessons that teach it), the most missed questions with the most picked wrong answer and a reteaching idea, each student's scores, and the DLCS standards the unit does not teach. **Print this report** or download the spreadsheet for your SLG evidence.

Growth only counts students who took both checks. "Reset" lets one student take a check again. The questions are in `src/curriculum/diagnostic.ts`. Do not change a question's `id` after students have answered.

## Display settings

The **Aa** button in the top bar lets each student choose a font (including Lexend and Atkinson Hyperlegible), text
size, wider spacing, a light, dark, cream or blue theme, high contrast, less motion, read-aloud speed, and
Portuguese. Choices are saved in that browser only.

## Speed

- The first page arrives with the student's class data already inside it, so it needs no extra trip to the server.
- Requests made at the same moment travel together, and small answers are kept for up to two minutes.
- The app's code is sent compressed.

## Personal XP, levels, badges and the shop

Each student has their own XP on top of their company's XP:

| Earned for | XP |
|---|---|
| Starting a mission | 10 |
| Each build step (after ticking "I tested it" where there is a test) | 10 |
| Passing the quiz | 30 |
| A perfect quiz / perfect on the first try | +20 / +10 |
| Build approved by you | 50 |
| Bonus quest approved by you | 25 |
| Whole lesson complete (their own quiz passed and the build approved) | 50 |
| Every badge | 25 |

- **Levels** (12 of them, Intern to Founder Legend) count all XP ever earned and never go down.
- **The shop** spends "XP to spend" on App Buddy parts. Spending never lowers a level.
- **The server decides.** It marks each quiz from the answer key, pays each award only once, and checks every price
  and balance. Build and bonus XP are paid only when you approve.
- **Students tab:** see each student's XP and level, and give the 🍎 Teacher's Pick badge.
- Company XP (the tree and leaderboard) is separate and works as before; you can still adjust it in Settings.

The rules live in `src/game/rules.js` and are copied into `Code.gs` by `npm run build:appsscript`. Lessons, answer
keys and prices are in `apps-script/manifest.json`, which the server loads from GitHub, so lesson changes need no
re-paste. Changes to the rules themselves do: paste the new `Code.gs` and deploy a new version.

## Help requests and idle hints

- **✋ I'm stuck.** Every lesson has an "I'm stuck: ask for help" button. The student can add a short note. Their box
  turns yellow ("Help is on the way!") until you mark it helped or they press "I figured it out".
- **On the Class Screen:** a doorbell rings twice for each new request, a red "✋ 2 need help" button pulses in the
  header, the student's buddy gets a red outline and a ✋, and a **Needs help** list shows who, exactly where they are
  (lesson and step), their note, and a **✓ Helped** button. Press 🔔 once on the projector computer to test the bell
  and turn sound on. Requests expire after an hour.
- **Idle hints.** After 45 quiet seconds, the next thing to do glows and a 👉 bubble says what it is. After 2 minutes
  the hint gets stronger and points at the ✋ button too. It never asks for help on the student's behalf. Time spent in
  another tab (such as App Inventor) does not count as idle.
- **💤 on the Class Screen.** After 2 quiet minutes a student's buddy turns grey with 💤 and the header counts them.
  This is kept only in a short-lived cache: nothing is saved, and it is forgotten after 5 minutes.

## Keeping student work safe

The server follows these rules, and `npm test` checks each one:

- **Nothing is ever replaced or reset.** If Google is too busy to open the data sheet, the request stops with a
  "very busy, your work is safe" message. The app never makes a new, empty sheet in its place. A data sheet is created
  only the very first time the app runs.
- **A damaged record is reported, never treated as empty** and never overwritten.
- **A busy class is fine.** Each student's page sends one request at a time and quietly retries when Google is busy,
  showing "⏳ Busy… saving your work". A student's click reads only that student's records; the class summary is built
  once and shared for up to a minute.
- **Daily backups.** Once a day, while you use the app, every record is copied to a dated tab in a second spreadsheet,
  **AppVenture Backups**, in your Drive. The last 8 days are kept.
- **My classes → 🗄️ Your data** shows where the data is, how many students and classes it holds, whether today's
  backup is done, links to both spreadsheets, and a **Back up now** button. It warns you if the app has ever used more
  than one data sheet.

To restore from a backup: open **AppVenture Backups**, find the dated tab, and ask for help copying it back. Don't
edit the data sheet by hand.

## What is stored, and who can see it

Everything is in one Google Sheet in your Drive called **AppVenture Data** (tab `data`).
Don't edit it by hand. Delete it at the end of the year to remove all student data.

| Data | Who can see it in the app |
|---|---|
| Student school email | Only you (on the Students tab). Classmates never see it. |
| Display name the student types (first name + last initial) | Classmates and you |
| Company name, logo, slogan, path choices, plans | Classmates and you |
| Quiz scores, XP, badges | Classmates see XP/levels; individual scores are shown to the company and you |
| Build submissions, notes, "who did what", your feedback | The student's company and you |
| Rubric scores on a build | The student's company and you |
| 🤔 Confusing flags, notes, lesson ratings, first quiz answers | The student and you. The report you copy has no names |
| Simple mode | The student and you. Classmates never see it |
| 🐞 Problem reports: the text, page, screen size, browser, last errors, display name | Teachers who use this copy of the app |
| Uploaded `.aia` files | **Not stored.** They're checked in the student's browser; only the check results are saved |

Not collected: addresses, phone numbers, birthdays or photos. If you connect Google Classroom, AppVenture reads
only course names and student names and emails (stored as first name + last initial). It writes draft grades only
to assignments it created.
Students are identified in class data by an anonymous ID. The ID-to-email link lives only in rows you can see.

## For district IT

- **Hosting:** Google Apps Script web app owned by the teacher, restricted to the district domain.
- **Data storage:** a Google Sheet in the teacher's school Drive. There are no other databases or vendors.
- **Outbound requests from the script:** `raw.githubusercontent.com`, to fetch the app's own HTML/JS
  from the public repository (no student data included), and, if the teacher connects it, the Google Classroom
  API inside the district's own Google Workspace.
- **Sites students' browsers load:** `script.google.com`, `*.googleusercontent.com` (Apps Script),
  `fonts.googleapis.com` / `fonts.gstatic.com` (fonts). MIT App Inventor (`ai2.appinventor.mit.edu`) and the
  MIT AI2 Companion app are used separately for building apps. If a teacher adds a lesson video, the student's browser also loads
  `drive.google.com`, `www.youtube-nocookie.com` or `player.vimeo.com`, after the student presses Play.
- **Sign-in:** Google Workspace sign-in. Accounts outside the domain are refused by both the deployment
  setting and the script.

## Limits to know

- Pages refresh about every 20 seconds, not instantly. Arcade leaderboards can lag by up to a minute.
- Apps Script handles a class of 30 comfortably. Run one deployment per teacher.
- If the page says "Please use your @holliston.k12.ma.us account", the student is signed in to Chrome
  with a personal account. Have them switch profiles.
