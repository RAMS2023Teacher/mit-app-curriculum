# AppVenture lesson spec

How every lesson is written. `npm run validate` checks each rule below and `npm test` runs it.
The rules come from the sibling courses (Maker Lab, Scratch Quest, Pixel Trail), tuned for 7th graders
with mixed reading levels, including English learners.

## Voice

- Talk to the student as "you". Use plain, concrete words. One idea per sentence.
- No idioms or figures of speech ("piece of cake", "under the hood", "nail it"). They stop English learners.
- Name a new idea in plain words first, then give its real name in **bold**.
- Component, block and property names exactly as App Inventor shows them, in `code`.
- No emoji in `mission`, `bigQuestion`, `talk`, `short` or quiz text. These are read aloud.
- Tie the app to the company story where it fits: your company, your customers, your product.

## Lesson fields and limits

| Field | Rule |
|---|---|
| `mission` | A command saying what the student builds. At most 14 words. |
| `bigQuestion` | At most 15 words. Ends with `?`. A real question the lesson answers. |
| `talk` | Partner talk question for the Mission stage. At most 40 words. Has no single right answer. |
| `project.description` | At most 30 words. |
| `intro` | At most 50 words, no sentence over 26 words. The story hook. |
| `vocab` | 3 to 5 terms. Each `def` at most 15 words. Each has an `icon` (one emoji). |
| `objectives` | 2 to 4, each at most 16 words, each starting with a verb. |
| `steps` | 5 to 9 steps. |
| `challenge.body` | At most 60 words. |
| `remix.spec` | At most 60 words. 2 or 3 hints, each at most 30 words. (Skill lessons.) |
| `quiz` | Exactly 4 questions, 3 or 4 options each. `explain` at most 25 words. At least one question asks the student to predict or trace what blocks will do. The right answer must not sit in the same position in all four. |
| `reflect` | 1 or 2 questions, each at most 30 words, each with a `frame` (sentence starter). At least one is a transfer question: it contains "outside this lesson", "in an app you use" or "in real life". |

## Extras (`src/curriculum/extras.ts`)

| Field | Rule |
|---|---|
| `apply` | One question about the same idea **outside App Inventor**. At most 40 words, exactly 3 options, `explain` at most 25 words. Not graded. |
| `warmup` | A quiz question from an earlier lesson: `{ from, q }`. A lesson in the 10-class unit only looks back at lessons in the unit. |
| `card` | The step whose finished blocks go on the block card, a short `title`, and `what` they do in at most 20 words. Never a step with blanks. |

## The 10-class unit (`src/curriculum/unit.ts`)

Each day's minutes add up to 42. A lesson's `starts` says which class each step begins. `extra` steps can be skipped, and step numbers never
change, because progress and feedback are saved by number. The Skill Check for the unit only asks what the unit teaches.

## Step fields and limits

| Field | Rule |
|---|---|
| `title` | At most 7 words. |
| `short` | **Required.** The one thing to do. At most 26 words. Starts with an action verb (Add, Drag, Click, Set, Test, Open, Type, Choose, Build, Change, Name, Make, Write, Pick, Plan, Draw, Ask, Show, Tell, Run, Go, Put, Snap, Fill, Find, Read, Fix, Try, Save, Export, Upload, Connect, Install, Turn, Play, Record, Share, Swap, Give, Decide, List, Sketch, Start, Use, Check, Move, Create, Delete, Copy, Look, Press, Tap, Watch, Trade, Explain, Finish, Rename, Remove, Scan, Sign, Compare, Match, Sort, Count, Keep, Let, Walk, Hold, Paste, Duplicate, Count, Join, Polish, Present, Practice, Interview, Invite). |
| `body` | The detail: why it works and exactly how. At most 75 words. No sentence over 26 words. Lists are fine. |
| `blocks` | Unchanged. `___` marks a slot the student fills in. |
| `check` | What they should see. At most 30 words. Starts with "Test now:" or "Done when". |
| `stuck` | At most 3 tips, each at most 25 words. |
| `newBlocks` | Each `what` at most 20 words. |
| `frames` | Each at most 15 words. |

Do not use `simple` any more. Its job is done by `short`.

## Fading

Early core lessons show full blocks. Middle lessons leave `___` blanks. Later lessons have steps with no
blocks at all, described in words. Every skill lesson ends with a `remix`.

## Markets

Capstone and Solo idea cards carry `markets: [...]` using the ids in `src/game/markets.ts`
(students, families, pets, athletes, gamers, creators, shops, community), so each company sees ideas for
the customers it chose.
