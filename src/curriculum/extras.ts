import type { Lesson } from '../types'

/**
 * Short extras for every lesson, kept in one place so they are easy to read and change:
 *  - apply:  the lesson's idea used somewhere that is not an app the student built (shown on "Ship it", never graded)
 *  - warmup: a quiz question from an earlier lesson, shown on the Mission stage (never graded)
 *  - card:   the step whose finished blocks go on the lesson's block card
 * `npm run validate` checks all of them (see docs/LESSON_SPEC.md).
 */
export const EXTRAS: Record<string, Pick<Lesson, 'apply' | 'warmup' | 'card'>> = {
  'core-hello': {
    apply: {
      q: 'An automatic door opens when someone walks up to it. What is the EVENT?',
      options: ['The door opening', 'Someone walking up', 'The glass in the door'],
      answer: 1,
      explain: 'The event is what happens first. The door opening is what the event makes happen.',
    },
    card: { step: 3, title: 'Make the phone talk', what: 'When the button is tapped, the phone says what is in the text box.' },
  },
  'core-events': {
    apply: {
      q: 'A crosswalk button and a car sensor both control one traffic light. Why does each one need its own instructions?',
      options: ['They are two different events, and each one should make something different happen', 'Lights can only do one thing', 'So the button works faster'],
      answer: 0,
      explain: 'Each event needs its own handler, just like each of your mood buttons.',
    },
    warmup: { from: 'core-hello', q: 1 },
    card: { step: 1, title: 'One tap, two changes', what: 'When the button is tapped, two properties change: the screen color and the label text.' },
  },
  'side-design': {
    apply: {
      q: 'A poster has twelve colors and words that touch the edges. What change makes it easiest to read?',
      options: ['Add one more color', 'Make every word a different size', 'Use fewer colors with strong contrast and leave space at the edges'],
      answer: 2,
      explain: 'Contrast and empty space help people read a poster, a slide, or an app screen.',
    },
    warmup: { from: 'core-events', q: 0 },
    card: { step: 4, title: 'Show a message', what: 'When the button is tapped, a short message pops up on the screen.' },
  },
  'core-variables': {
    apply: {
      q: 'A scoreboard shows 12. The home team scores 3 more. What must the scoreboard remember to show the right number?',
      options: ['The name of the player', 'The old score, so it can add 3 to it', 'Only the number 3'],
      answer: 1,
      explain: 'New score = old score + 3. A variable remembers the old value so you can change it.',
    },
    warmup: { from: 'core-events', q: 1 },
    card: { step: 1, title: 'Make variables', what: 'Make two variables and give each one a starting value.' },
  },
  'side-market': {
    apply: {
      q: 'The cafeteria wants one new lunch that students will buy. What should it do first?',
      options: ['Ask students what they want and count the answers', 'Pick what the cook likes', 'Make ten lunches and throw away the extras'],
      answer: 0,
      explain: 'Ask the people you are making it for before you build anything.',
    },
    warmup: { from: 'core-variables', q: 0 },
  },
  'core-conditionals': {
    apply: {
      q: 'A ride rule says: under 48 inches, no ride. 48 to 54 inches, ride with an adult. Taller, ride alone. Kai is exactly 48 inches. What happens?',
      options: ['No ride', 'Kai rides alone', 'Kai rides with an adult'],
      answer: 2,
      explain: '48 is not under 48, so the first test is false. The second test, 48 to 54, is true.',
    },
    warmup: { from: 'core-variables', q: 3 },
    card: { step: 4, title: 'Check what was typed', what: 'Check what the player typed before you use it: empty, not a number, or out of range.' },
  },
  'side-debug': {
    apply: {
      q: 'A lamp will not turn on. Which plan finds the problem fastest?',
      options: ['Change the bulb, the plug, and the lamp all at once', 'Try a new bulb. If it is still dark, try another outlet', 'Buy a new lamp'],
      answer: 1,
      explain: 'Change one thing, then test. If you change everything at once, you never learn what was broken.',
    },
    warmup: { from: 'core-conditionals', q: 0 },
    card: { step: 3, title: 'Look inside a variable', what: 'Show the value of a variable while the app runs, so you can see what is wrong.' },
  },
  'mini-quiz': {
    apply: {
      q: 'You stop a video and come back tomorrow. It starts at the same place. What did the app remember?',
      options: ['How many minutes you had watched', 'The color of the play button', 'Every video ever made'],
      answer: 0,
      explain: 'The app stored one value, your place in the video. Your quiz stores the question number the same way.',
    },
    warmup: { from: 'core-conditionals', q: 2 },
    card: { step: 3, title: 'Check an answer', what: 'If the answer is right, add 1 to the score. If not, show the right answer.' },
  },
  'mini-sound': {
    apply: {
      q: 'You press a light switch 3 times. The light started OFF. What is it now?',
      options: ['Off', 'On', 'It depends on the bulb'],
      answer: 1,
      explain: 'Off, on, off, on. A true or false value flips each time, just like your mute button.',
    },
    warmup: { from: 'core-conditionals', q: 3 },
    card: { step: 2, title: 'Play a sound', what: 'Pick a sound file, then play it.' },
  },
  'mini-convert': {
    apply: {
      q: 'A website asks for your age. You type "twelve". What should it do?',
      options: ['Guess a number for you', 'Stop working', 'Ask you to type a number'],
      answer: 2,
      explain: 'Good software checks the input first and says how to fix it.',
    },
    warmup: { from: 'core-conditionals', q: 3 },
    card: { step: 3, title: 'Check for a number', what: 'Check the input first. If it is a number, do the math and show the answer.' },
  },
  'core-loops': {
    apply: {
      q: 'A microwave counts down from 30 and beeps at 0. What tells it to stop counting?',
      options: ['A test that checks if the number is 0', 'The food', 'Nothing, it always stops by itself'],
      answer: 0,
      explain: 'Every loop needs a way to stop. Here it is the test for 0.',
    },
    warmup: { from: 'core-conditionals', q: 0 },
    card: { step: 4, title: 'Repeat with a loop', what: 'Repeat the blocks inside once for each number from 1 to 10.' },
  },
  'core-lists': {
    apply: {
      q: 'A music app has a playlist of 8 songs. You add 1 and remove 2. What does the playlist length say?',
      options: ['8', '9', '7'],
      answer: 2,
      explain: '8 + 1 - 2 = 7. A list keeps track of how many items it has as it changes.',
    },
    warmup: { from: 'core-loops', q: 2 },
    card: { step: 2, title: 'Show a list', what: 'Show every item of a list on the screen, and show how many there are.' },
  },
  'core-procedures': {
    apply: {
      q: 'A cookbook says "make the pizza dough, page 12" in five recipes. Why not print the dough steps five times?',
      options: ['Dough is a secret', 'If the dough recipe changes, you fix it on only one page', 'Five recipes is too many'],
      answer: 1,
      explain: 'Write it once, give it a name, and use the name. That is a procedure.',
    },
    warmup: { from: 'core-lists', q: 3 },
    card: { step: 3, title: 'Make a procedure', what: 'Put blocks in one procedure with a name, so any button can use them.' },
  },
  'games-sprites': {
    apply: {
      q: 'In a movie theater, seat (5, 1) is in the front row. Seat (5, 9) is in the back. What does the second number tell you?',
      options: ['How far across the seat is', 'How far from the front the seat is', 'How much the ticket costs'],
      answer: 1,
      explain: 'Two numbers give an exact place: one for across, and one for up and down or front and back.',
    },
    warmup: { from: 'core-procedures', q: 1 },
    card: { step: 5, title: 'Win the game', what: 'When the score is 20, show "You win!" and hide the bug.' },
  },
  'games-motion': {
    apply: {
      q: 'A robot vacuum hits a chair and turns. Which part of your game works the same way?',
      options: ['The bounce when a ball reaches an edge', 'The start screen', 'The name of the game'],
      answer: 0,
      explain: 'Both wait for a touch, and then change direction.',
    },
    warmup: { from: 'games-sprites', q: 1 },
    card: { step: 2, title: 'Bounce off the edge', what: 'When the ball reaches an edge of the Canvas, it bounces off.' },
  },
  'games-state': {
    apply: {
      q: 'You erase the class whiteboard but keep the record book. What is the record book like in your game?',
      options: ['The score label', 'The lives variable', 'The high score saved in TinyDB'],
      answer: 2,
      explain: 'The whiteboard is like variables, which are cleared. TinyDB is like the record book, which stays.',
    },
    warmup: { from: 'core-loops', q: 0 },
    card: { step: 6, title: 'Save a high score', what: 'Stop the game, then save the score only if it beats the old high score.' },
  },
  'games-capstone': {
    apply: {
      q: 'You have one hour to plan a birthday party. Which is a MUST, not a NICE?',
      options: ['A balloon animal for each guest', 'A place to have the party', 'Matching hats'],
      answer: 1,
      explain: 'Without a place there is no party. MUST means it does not work without it.',
    },
    warmup: { from: 'games-motion', q: 0 },
    card: { step: 3, title: 'Know what was touched', what: 'Do something different for each thing the player touches.' },
  },
  'media-camera': {
    apply: {
      q: 'A digital photo frame shows picture 10 of 10, and then picture 1. What is this called?',
      options: ['Wrap-around', 'An error', 'A list with no end'],
      answer: 0,
      explain: 'After the last item, the index goes back to 1.',
    },
    warmup: { from: 'core-lists', q: 0 },
    card: { step: 2, title: 'Show one photo from a list', what: 'Show the photo at the current place in the list, and say which one it is.' },
  },
  'media-paint': {
    apply: {
      q: 'A map app saves your walk as many points and joins them with lines. What happens if it saves only 2 points?',
      options: ['The map is more exact', 'The walk looks like one straight line', 'The app plays a sound'],
      answer: 1,
      explain: 'Many short lines make a smooth path. Two points can only make one straight line.',
    },
    warmup: { from: 'media-camera', q: 1 },
    card: { step: 4, title: 'Save a drawing', what: 'Save the drawing as a picture and show where it was saved.' },
  },
  'media-sound': {
    apply: {
      q: 'Names are on one sheet and lunch orders are on another, in the same order. You cross out name 3 only. What goes wrong?',
      options: ['Nothing', 'Only name 3 is hungry', 'Everyone after number 3 gets the wrong lunch'],
      answer: 2,
      explain: 'Two lists that match by place must always change together.',
    },
    warmup: { from: 'core-variables', q: 0 },
    card: { step: 1, title: 'Start with empty lists', what: 'Make one true or false variable and two empty lists.' },
  },
  'media-capstone': {
    apply: {
      q: 'A shoe company lets 5 runners try a new shoe before it makes 10,000. Why?',
      options: ['To find problems while they are still cheap to fix', 'To sell 5 shoes', 'Because runners are fast'],
      answer: 0,
      explain: 'Test early with real users, then improve. It is the same for shoes and for apps.',
    },
    warmup: { from: 'core-procedures', q: 3 },
    card: { step: 4, title: 'Refresh the screen', what: 'One procedure updates the whole screen, even when the list is empty.' },
  },
  'tools-forms': {
    apply: {
      q: 'A paper form is sent back because the date is missing. What should the note say?',
      options: ['"Wrong"', '"Please write the date in box 4"', '"Try again"'],
      answer: 1,
      explain: 'A useful message says what is missing and where to fix it.',
    },
    warmup: { from: 'core-procedures', q: 1 },
  },
  'tools-tinydb': {
    apply: {
      q: 'You put your coat in locker 214. What is the number 214 like in TinyDB?',
      options: ['The value', 'The variable', 'The tag'],
      answer: 2,
      explain: 'The tag is how you find it again. The coat is the value. A wrong number finds the wrong locker.',
    },
    warmup: { from: 'core-lists', q: 3 },
    card: { step: 2, title: 'Load saved data', what: 'When the app opens, load the saved list. Use an empty list if nothing is saved.' },
  },
  'tools-sensors': {
    apply: {
      q: 'A flashlight app asks to use your location. What is the best thing to do?',
      options: ['Say no, because a flashlight does not need your location', 'Say yes to everything', 'Share your address too'],
      answer: 0,
      explain: 'Share a sensor only when the app needs it to do its job.',
    },
    warmup: { from: 'tools-tinydb', q: 0 },
    card: { step: 3, title: 'Open another screen', what: 'When the button is tapped, open another screen of the app.' },
  },
  'tools-capstone': {
    apply: {
      q: 'Which request is easiest to check when the work is done?',
      options: ['"Make the garden nice"', '"Plant 6 tomato plants in the sunny corner"', '"Do something with plants"'],
      answer: 1,
      explain: 'A good requirement says exactly what done looks like, so anyone can check it.',
    },
    warmup: { from: 'tools-tinydb', q: 1 },
    card: { step: 3, title: 'Add an item and save it', what: 'Load what was saved, check the input, then add it to the list and save again.' },
  },
  'launch-day': {
    apply: {
      q: 'You want a longer recess. Which sentence would convince the principal most?',
      options: ['"Recess is fun"', '"Everyone says so"', '"We asked 60 students, and 48 said they focus better after moving"'],
      answer: 2,
      explain: 'Proof with real numbers convinces people, in a pitch or anywhere else.',
    },
    warmup: { from: 'core-variables', q: 3 },
  },
  'solo-build': {
    apply: {
      q: 'You get a shelf with a parts list and a picture, but no steps. What should you do first?',
      options: ['Break it into small parts and pick one to start with', 'Glue everything together', 'Wait for someone to do it'],
      answer: 0,
      explain: 'Big jobs get easier when you split them into small parts and check each one.',
    },
    warmup: { from: 'core-lists', q: 0 },
  },
}
