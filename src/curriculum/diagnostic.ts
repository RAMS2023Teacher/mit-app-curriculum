// 🧪 Skill Check: the same 24 questions before and after the unit, so growth can be measured.
// Every question is tied to one Massachusetts DLCS standard (grades 6-8). Two or more questions per standard.
// `tip` is for the teacher: what a wrong answer usually means and how to reteach it.
// Do not change a question's `id` once students have answered it: answers are saved by id.

export interface DiagQuestion {
  id: string
  standard: string
  /** Short student-friendly name of the skill. */
  skill: string
  q: string
  /** Optional pretend blocks, shown in a code box. */
  code?: string
  choices: string[]
  answer: number
  tip: string
}

/** Saved when a student picks "I don't know yet". Counts as not correct. */
export const DONT_KNOW = -1

export const DIAGNOSTIC: DiagQuestion[] = [
  // ---- 6-8.CT.d.4: looping, conditionals, expressions, variables
  {
    id: 'var-change',
    standard: '6-8.CT.d.4',
    skill: 'Variables',
    q: 'score starts at 10. The app runs this block 2 times. What is score now?',
    code: 'set score to score + 5',
    choices: ['5', '15', '20', '25'],
    answer: 2,
    tip: '15 means they see "set" as running once or replacing the value. Act it out with a number on the board that students update by hand.',
  },
  {
    id: 'var-why',
    standard: '6-8.CT.d.4',
    skill: 'Variables',
    q: 'Why would an app use a variable?',
    choices: ['To make the screen brighter', 'To remember a value that can change, like a score', 'To make the app open faster', 'To connect to Wi-Fi'],
    answer: 1,
    tip: 'Students who miss this do not have "a named box that holds a value" yet. Use the Tap Tycoon coin counter as the anchor example.',
  },
  {
    id: 'loop-total',
    standard: '6-8.CT.d.4',
    skill: 'Loops',
    q: 'total starts at 0. What is total when the loop ends?',
    code: 'for each number from 1 to 4\n    set total to total + number',
    choices: ['4', '5', '10', '14'],
    answer: 2,
    tip: '4 means they counted the loops and did not add the changing number. Trace the loop in a table: number, total.',
  },
  {
    id: 'list-item',
    standard: '6-8.CT.d.4',
    skill: 'Lists',
    q: 'An app has this list. It selects item 2. What does it get?',
    code: 'names = (Ava, Ben, Cam)',
    choices: ['Ava', 'Ben', 'Cam', 'The number 2'],
    answer: 1,
    tip: 'App Inventor lists start at 1. "Cam" may come from students who code in a language that starts at 0.',
  },

  // ---- 6-8.CT.b.1: repetition and conditionals
  {
    id: 'cond-need',
    standard: '6-8.CT.b.1',
    skill: 'If / then',
    q: 'You want the app to say "You win!" only when score is 10 or more. Which block do you need?',
    choices: ['A loop block', 'An if / then block', 'A set color block', 'A play sound block'],
    answer: 1,
    tip: 'The key word is "only when". Have students find the hidden "if" in everyday rules.',
  },
  {
    id: 'loop-need',
    standard: '6-8.CT.b.1',
    skill: 'Loops',
    q: 'Which block runs the same blocks 20 times without copying them 20 times?',
    choices: ['An if / then block', 'A variable block', 'A loop (repeat) block', 'A button click block'],
    answer: 2,
    tip: 'Students mix up "decide" (if) and "repeat" (loop). Sort example tasks into the two piles.',
  },

  // ---- 6-8.CT.b.2: predict outputs given inputs
  {
    id: 'predict-guess',
    standard: '6-8.CT.b.2',
    skill: 'Predict the output',
    q: 'secret is 50. The player types 50. What does the app say?',
    code: 'if guess > secret then say "Too high"\nelse if guess < secret then say "Too low"\nelse say "You got it"',
    choices: ['Too high', 'Too low', 'You got it', 'Nothing'],
    answer: 2,
    tip: 'Misses here mean students do not walk the branches in order. Practice with "be the computer" cards.',
  },
  {
    id: 'predict-switch',
    standard: '6-8.CT.b.2',
    skill: 'Predict the output',
    q: 'The switch is off. The player taps the button 2 times. What does the label show?',
    code: 'when Button1.Click\n    if Switch1 is on then set Label1 to "ON"\n    else set Label1 to "OFF"',
    choices: ['ON', 'OFF', 'ON then OFF', 'Nothing'],
    answer: 1,
    tip: '"ON then OFF" means they think a tap flips the switch. Ask: which block changes the switch? None does.',
  },

  // ---- 6-8.CT.b.5: boundaries
  {
    id: 'edge-test',
    standard: '6-8.CT.b.5',
    skill: 'Edge cases',
    q: 'A game should only take guesses from 1 to 100. Which guesses are the most important to test?',
    choices: ['50 and 51', '10, 20 and 30', '0, 1, 100 and 101', 'Only 100'],
    answer: 2,
    tip: 'Students test the middle, not the edges. Make "test the edges and just past them" a class habit on every build.',
  },
  {
    id: 'edge-compare',
    standard: '6-8.CT.b.5',
    skill: 'Edge cases',
    q: 'Players who are 13 or older should get in. A 13 year old is blocked. What is the bug?',
    code: 'if age > 13 then let the player in',
    choices: ['It should check age ≥ 13', 'It should check age < 13', 'age should be text', 'Nothing is wrong'],
    answer: 0,
    tip: 'Off-by-one with > and ≥. Have students say the rule out loud with the edge number plugged in.',
  },

  // ---- 6-8.CT.b.3: decompose a problem
  {
    id: 'split-first',
    standard: '6-8.CT.b.3',
    skill: 'Break it down',
    q: 'Your team is making a quiz game. What is the best first step?',
    choices: ['Pick the perfect colors', 'Build the whole game before testing', 'Break it into small parts: show a question, check the answer, keep score', 'Put every block in one event'],
    answer: 2,
    tip: 'Model a parts list before every mini-project. Students who skip this stall in the middle of a build.',
  },
  {
    id: 'split-team',
    standard: '6-8.CT.b.3',
    skill: 'Break it down',
    q: 'Two partners are building a drawing app. Which plan is best?',
    choices: ['Both build the same buttons', 'One builds the color buttons, one builds clear and save, then they join the parts and test', 'One partner does everything', 'They wait until the last day'],
    answer: 1,
    tip: 'Tie this to the "who did what" box students fill in when they ship a build.',
  },

  // ---- 6-8.CT.d.5: trace programs step by step
  {
    id: 'trace-xy',
    standard: '6-8.CT.d.5',
    skill: 'Trace the code',
    q: 'What are x and y at the end?',
    code: 'set x to 3\nset y to x × 2\nset x to x + 1',
    choices: ['x is 3, y is 6', 'x is 4, y is 6', 'x is 4, y is 8', 'x is 4, y is 7'],
    answer: 1,
    tip: '"y is 8" means they think y updates itself when x changes. A trace table fixes this fast.',
  },
  {
    id: 'trace-count',
    standard: '6-8.CT.d.5',
    skill: 'Trace the code',
    q: 'count starts at 0 and the label says "Go". The player taps the button 2 times. What does the label say?',
    code: 'when Button1.Click\n    set count to count + 1\n    if count = 3 then set Label1 to "Done"',
    choices: ['Go', 'Done', '2', '3'],
    answer: 0,
    tip: '"2" means they think the label shows the variable on its own. Nothing shows on screen until a block sets it.',
  },

  // ---- 6-8.CT.d.6: iterate and debug
  {
    id: 'debug-one',
    standard: '6-8.CT.d.6',
    skill: 'Debugging',
    q: 'Your app is broken. What is the smartest way to fix it?',
    choices: ['Change 10 things, then test', 'Change one thing, test, and repeat', 'Delete it and start over', 'Wait for a partner to fix it'],
    answer: 1,
    tip: 'Reward small test cycles in class. The Bug Hunt lesson is the place to reteach this.',
  },
  {
    id: 'debug-label',
    standard: '6-8.CT.d.6',
    skill: 'Debugging',
    q: 'The score variable goes up, but the score label always shows 0. What is the most likely bug?',
    choices: ['The phone is broken', 'Variables cannot hold numbers', 'No block sets the label text after the score changes', 'The app needs more buttons'],
    answer: 2,
    tip: 'The most common real bug in this unit. Same idea as the trace question: the screen only changes when a block changes it.',
  },

  // ---- 6-8.CT.d.2: functions hide detail
  {
    id: 'proc-why',
    standard: '6-8.CT.d.2',
    skill: 'Procedures',
    q: 'You use the same 6 blocks in three places. What is the best fix?',
    choices: ['Copy them a fourth time', 'Make a procedure and call it in each place', 'Delete two of the copies', 'Put them in a variable'],
    answer: 1,
    tip: 'Students see procedures as extra work. Show one change fixing three places at once.',
  },
  {
    id: 'proc-call',
    standard: '6-8.CT.d.2',
    skill: 'Procedures',
    q: 'The procedure resetGame sets score to 0 and lives to 3. What happens when the app calls resetGame?',
    choices: ['The procedure is deleted', 'Only the name shows on screen', 'The blocks inside it run: score is 0 and lives is 3', 'A new variable is made'],
    answer: 2,
    tip: 'Students who miss this need the "define once, call many times" picture. Compare it to a recipe card.',
  },

  // ---- 6-8.CT.d.3: create a program that reaches a goal (events)
  {
    id: 'event-what',
    standard: '6-8.CT.d.3',
    skill: 'Events',
    q: 'What is an event in an app?',
    choices: ['A color on the screen', 'Something that happens that the app can react to, like a button tap', 'A file you download', 'The name of the app'],
    answer: 1,
    tip: 'Everything in App Inventor starts with a "when" block. Have students name the event for each feature they plan.',
  },
  {
    id: 'event-start',
    standard: '6-8.CT.d.3',
    skill: 'Events',
    q: 'You want a sound to play as soon as the app opens. Which event do you use?',
    choices: ['when Button1.Click', 'when Screen1.Initialize', 'when Canvas1.Touched', 'when Button1.LongClick'],
    answer: 1,
    tip: 'Students default to Button.Click for everything. Make a class chart of events and what triggers each one.',
  },

  // ---- 6-8.CS.a.4: sensors
  {
    id: 'sensor-shake',
    standard: '6-8.CS.a.4',
    skill: 'Sensors',
    q: 'Which part of a phone can tell when you shake or tilt it?',
    choices: ['The speaker', 'The accelerometer', 'The battery', 'The flashlight'],
    answer: 1,
    tip: 'Vocabulary. Let students see live accelerometer numbers change on a phone.',
  },
  {
    id: 'sensor-input',
    standard: '6-8.CS.a.4',
    skill: 'Sensors',
    q: 'What does a sensor give an app?',
    choices: ['More battery life', 'Information about the world, like motion or location', 'A bigger screen', 'Extra storage space'],
    answer: 1,
    tip: 'Sort phone parts into "takes in information" (sensors) and "does something" (speaker, screen, buzz).',
  },

  // ---- 6-8.CS.a.7: troubleshooting steps
  {
    id: 'fix-connect',
    standard: '6-8.CS.a.7',
    skill: 'Troubleshooting',
    q: 'Your app will not show up on the test phone. What is a good first check?',
    choices: ['Delete the project', 'Check the connection, then connect again', 'Get a new phone', 'Add more blocks'],
    answer: 1,
    tip: 'Post a 3-step "before you raise your hand" checklist: connection, reconnect, read the message.',
  },
  {
    id: 'fix-error',
    standard: '6-8.CS.a.7',
    skill: 'Troubleshooting',
    q: 'A block shows a red error mark. What should you do first?',
    choices: ['Ignore it', 'Delete all your blocks', 'Read the error message', 'Restart the computer'],
    answer: 2,
    tip: 'Students skip the message. Read one error out loud together each week.',
  },
]

export const DIAG_STANDARDS = [...new Set(DIAGNOSTIC.map((q) => q.standard))]
export const DIAG_IDS = new Set(DIAGNOSTIC.map((q) => q.id))
