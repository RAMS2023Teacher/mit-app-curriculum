import type { Lesson } from '../types'

// Optional side quests that branch off the trunk. They are not required to
// progress, but they earn XP and build skills every studio uses.
// Nothing on the required path depends on these lessons.

export const SIDE_LESSONS: Lesson[] = [
  {
    id: 'side-design',
    title: 'Design Studio',
    subtitle: 'Side quest: make apps that look professional',
    icon: '🖌️',
    track: 'side',
    concepts: ['Layout arrangements', 'Sizing', 'Alignment', 'Visual design'],
    periods: 2,
    xp: { quiz: 30, build: 70, bonus: 30 },
    mission: 'Design a Profile Card for your company that looks neat on any phone.',
    bigQuestion: 'How do you place things side by side on a phone screen?',
    talk: 'Think of an app you like to look at. What makes it easy to read? Tell your partner one thing about its colors, its text size or its spacing.',
    project: {
      name: 'Profile Card',
      description:
        'An "about us" card for your company: a logo, team names side by side, a tagline and contact buttons. It looks neat on any screen size.',
    },
    objectives: [
      'Use HorizontalArrangement and VerticalArrangement to position components',
      'Size components with Automatic, Fill parent, pixels, and percent',
      'Center content with AlignHorizontal and AlignVertical',
      'Choose readable fonts, colors, and spacing',
    ],
    intro:
      'App Inventor stacks every component down the screen. Real apps put things **side by side** and center them. **Arrangements** are invisible boxes that line up the components inside them. Today your company designs a Profile Card. It is an "about us" page you can reuse in every app.',
    vocab: [
      { term: 'Arrangement', icon: '📦', def: 'An invisible box that lines up the components inside it, in a row or column.' },
      { term: 'Fill parent', icon: '↔️', def: 'A size setting that stretches a component to fill its box.' },
      { term: 'Percent size', icon: '📐', def: 'A size as a percent of the screen, so it fits any phone.' },
      { term: 'Alignment', icon: '🎯', def: 'Where things sit inside a box: left, center or right; top, center or bottom.' },
    ],
    steps: [
      {
        title: 'Plan your card',
        short: 'Sketch your card on paper and draw boxes around the rows and the columns.',
        body:
          'Work with your partner. Decide where the logo, the company name and your names go.\n\nDraw a box around things that sit in a **row** (horizontal). Draw a box around things that stack in a **column** (vertical). Each box becomes an arrangement in App Inventor.',
        frames: ['These things sit in a row: ___.', 'These things stack in a column: ___.'],
      },
      {
        title: 'Build the outer frame',
        editor: 'designer',
        short: 'Make a project called `ProfileCard`, center the screen, and add a VerticalArrangement that is 90 percent wide.',
        body:
          'Select **Screen1** and set **AlignHorizontal** to `Center`.\n\n**Your choice:** pick a **BackgroundColor** for the screen and a different one for the card.\n\nFrom the **Layout** drawer, drag in a **VerticalArrangement** and name it `CardBox`. Set its **Width** to `90 percent` and **AlignHorizontal** to `Center`. Everything else goes inside this box.',
        check: 'Test now: on your phone, a colored box sits in the middle of the screen with space on both sides.',
        newBlocks: [
          { name: 'VerticalArrangement', where: 'Palette → Layout', what: 'Stacks the parts inside it from top to bottom.' },
          { name: 'Width: percent', where: 'Properties panel → Width', what: 'Sets the width as a part of the screen, like 90 percent.' },
        ],
      },
      {
        title: 'Logo and name',
        editor: 'designer',
        short: 'Put your logo picture, your company name and your tagline inside the card.',
        body:
          'Inside `CardBox`, add an **Image** named `LogoImage`. Upload your company logo in the Media panel with **Upload File**. Then set it as the **Picture**. Set Width and Height to `120 pixels`.\n\nBelow it, add a Label `NameLabel` with your company name. Set **FontSize** `26`, check **FontBold**, and set **TextAlignment** to center. Add a second Label for your tagline. Make it smaller, in a softer color.',
        check: 'Test now: your logo and company name show in the middle of the card.',
        stuck: [
          'Picture not showing? Upload the file first (Media panel), then pick it in the Image Picture property.',
          'Use a small image file. Big pictures make the project slow.',
        ],
        newBlocks: [{ name: 'Image', where: 'Palette → User Interface', what: 'Shows a picture on the screen.' }],
      },
      {
        title: 'Side by side',
        editor: 'designer',
        day: 2,
        short: 'Put your two names side by side in one HorizontalArrangement and two buttons side by side in another.',
        body:
          'Add a **HorizontalArrangement** inside `CardBox`. Set **Width** to **Fill parent** and **AlignHorizontal** to `Center`. Put two Labels in it, one for each teammate\'s name and role, such as *Lead Developer*.\n\nAdd a second HorizontalArrangement with two Buttons: `WebsiteButton` and `ContactButton`. Give each Button **Width** `45 percent`. Then they share the row evenly.',
        check: 'Test now: the two names sit in one row, and the two buttons share another row evenly.',
        stuck: ['Drop the labels ON the arrangement box. If they land below it, drag them into it.'],
        newBlocks: [{ name: 'HorizontalArrangement', where: 'Palette → Layout', what: 'Puts the parts inside it side by side in a row.' }],
      },
      {
        title: 'Make it interactive',
        editor: 'blocks',
        short: 'Show a pop-up message when the Contact button is tapped.',
        body:
          'A card should do something. Add a **Notifier** from the User Interface drawer. It shows a short pop-up message.\n\nBuild these blocks so a tap on `ContactButton` calls the Notifier. **Your choice:** write your own message.',
        blocks: ['when ContactButton.Click do', '  call Notifier1.ShowAlert', '    notice: "Email us at our school address!"'],
        check: 'Test now: tap Contact. A small message pops up on the phone.',
        newBlocks: [{ name: 'Notifier.ShowAlert', where: 'Palette → User Interface → Notifier', what: 'Shows a short pop-up message.' }],
      },
      {
        title: 'Design check, remix, submit',
        editor: 'phone',
        short: 'Check your card on the phone, turn the phone sideways, and fix any squished parts.',
        body:
          'If something is squished, change pixel sizes to **percent** or **Fill parent**.\n\nDesign checklist:\n\n- No text touches the screen edge\n- At most 2 or 3 colors\n- You can read the text with the phone at arm\'s length\n\nDo the **Remix**. Then export your `.aia` and submit it.',
        frames: ['One design change we made after testing was ___.'],
      },
    ],
    remix: {
      title: 'Remix: Fun facts row',
      spec: 'Add a third row to the card with three small buttons side by side, one for each fun fact about your company. When a fact button is tapped, the tagline label changes to that fun fact.',
      hints: [
        'A HorizontalArrangement can hold three buttons. Try Width 30 percent for each.',
        'Each button needs its own Click handler with set TaglineLabel.Text to …',
      ],
    },
    challenge: {
      title: 'Bonus: Dark mode',
      body:
        'Add a `ThemeButton` that switches the card between light and dark colors with set blocks (Screen1.BackgroundColor, CardBox.BackgroundColor, and each Label\'s TextColor). Use a global variable `isDark` (true or false) to remember which mode you are in.',
    },
    quiz: [
      {
        q: 'You want three buttons in one row across the screen. What should you put them in?',
        options: ['A VerticalArrangement', 'A HorizontalArrangement', 'A Notifier', 'A Label'],
        answer: 1,
        explain: 'A HorizontalArrangement lines components up left to right in a row.',
      },
      {
        q: 'A HorizontalArrangement is Fill parent wide. Inside are two buttons, each Width 45 percent. You add a third button that is also 45 percent. What happens?',
        options: [
          'All three fit perfectly',
          'The third button goes on a new row by itself',
          'The app will not open',
          'The row is too wide (135 percent), so buttons get squished or cut off',
        ],
        answer: 3,
        explain: '45 + 45 + 45 = 135 percent, more than the screen. Use about 30 percent each for three buttons.',
      },
      {
        q: 'How do you center everything on the screen left to right?',
        options: ['Set Screen1.AlignHorizontal to Center', 'Add spaces before the text', 'Make every component 100 pixels wide', 'Use a Clock'],
        answer: 0,
        explain: 'AlignHorizontal controls where components sit inside the screen or an arrangement.',
      },
      {
        q: 'Which is a good design choice for a readable app?',
        options: [
          'Eight different bright colors',
          'Tiny text so more fits',
          'A few colors with strong contrast and space around the edges',
          'Text right against the screen edge',
        ],
        answer: 2,
        explain: 'A few colors, strong contrast, and empty space make apps easier to read and use.',
      },
    ],
    reflect: [
      { q: 'Which arrangement did the most work in your card, and why?', frame: 'The ___ arrangement did the most work because …' },
      { q: 'Where do you see rows and columns in an app you use?', frame: 'In ___ I see a row of … and a column of …' },
    ],
    checks: [
      { kind: 'component', type: 'VerticalArrangement', label: 'Uses a VerticalArrangement' },
      { kind: 'component', type: 'HorizontalArrangement', label: 'Uses a HorizontalArrangement' },
      { kind: 'component', type: 'Image', label: 'Has an Image (your logo)' },
      { kind: 'component', type: 'Label', label: 'Has at least 3 Labels', min: 3 },
      { kind: 'method', method: 'ShowAlert', label: 'Shows a Notifier alert' },
    ],
    teacherNotes:
      'Good early-finisher work after Events & Properties. HorizontalArrangement and Fill parent are now also taught in core Lists, so this side quest goes deeper (nesting, percent sizes, alignment, Image, Notifier) rather than being a prerequisite. Students can download their company logo from the company page and upload it as an App Inventor media file. Uploaded media count toward the project size limit, so remind them to use small images.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'side-debug',
    title: 'Debug Detective',
    subtitle: 'Side quest: find and fix bugs step by step',
    icon: '🔍',
    track: 'side',
    concepts: ['Debugging', 'Warnings & errors', 'Do It', 'Inspecting values'],
    periods: 2,
    xp: { quiz: 30, build: 70, bonus: 30 },
    mission: 'Find and fix three hidden bugs in a broken Snack Shop app.',
    bigQuestion: 'How do you find a bug without guessing?',
    talk: 'Think of a time something did not work, like a game or a bike. How did you find out what was wrong? Tell your partner what you checked first.',
    project: {
      name: 'Bug Hunt',
      description:
        'Rebuild a broken "Snack Shop" app from the case file. Find its three bugs with real debugging tools. Write how you solved each one.',
    },
    objectives: [
      'Read the warning (yellow) and error (red) markers on blocks',
      'Use "Do It" with the Companion to test a block and see its value',
      'Use Notifier.ShowAlert to look inside your app while it runs',
      'Recognize common bugs: text vs. number, wrong component, loose blocks, disabled blocks',
    ],
    intro:
      'Every programmer writes bugs. Great programmers are good at **finding** them. They do not guess. They look for clues and test one idea at a time. Today your company gets a case file: a broken Snack Shop app with **three hidden bugs**. Find and fix all three.',
    vocab: [
      { term: 'Bug', icon: '🐞', def: 'A mistake in code that makes an app act differently than you wanted.' },
      { term: 'Warning', icon: '⚠️', def: 'A yellow triangle on a block. Something might be wrong.' },
      { term: 'Error', icon: '❌', def: 'A red X on a block. This code cannot run as written.' },
      { term: 'Do It', icon: '🔎', def: 'A right-click option that runs one block on the connected phone and shows the result.' },
    ],
    steps: [
      {
        title: 'Open the case file: build the app',
        editor: 'designer',
        short: 'Make a project called `BugHunt` and add a number box, a Buy button, two labels and a Notifier.',
        body:
          'The Snack Shop sells chips for $2 each. Add:\n\n- A TextBox `QtyBox` (Hint `How many chips?`, **NumbersOnly** checked)\n- A Button `BuyButton` (Text `Buy`)\n- A Label `TotalLabel` (Text `Total: $0`)\n- A Label `StockLabel` (Text `In stock: 10`)\n- A **Notifier** (User Interface drawer)',
        newBlocks: [{ name: 'Notifier', where: 'Palette → User Interface', what: 'Shows pop-up messages. It has nothing to show on the screen until you call it.' }],
      },
      {
        title: 'Copy the buggy blocks EXACTLY',
        editor: 'blocks',
        short: 'Copy these blocks exactly, with the mistakes, then leave the last block loose and disable the `StockLabel` block.',
        body:
          'The mistakes are the case, so build them too.\n\nThe last block is **not inside any event**. Leave it loose on the workspace.\n\nThen right-click the `set StockLabel.Text` block and choose **Disable Block**. A disabled block turns gray.',
        blocks: [
          'initialize global stock to: "ten"',
          'when BuyButton.Click do',
          '  set TotalLabel.Text to: join("Total: $", QtyBox.Text × 2)',
          '  set global stock to: (get global stock) - QtyBox.Text',
          '  set StockLabel.Text to: join("In stock: ", get global stock)   ← disabled',
          'set TotalLabel.Text to: "Thanks for shopping!"   ← loose, outside any event',
        ],
        stuck: ['"ten" must be a TEXT block (Text drawer), not the number 10. That is one of the bugs.'],
      },
      {
        title: 'Clue #1: warnings and errors',
        editor: 'blocks',
        short: 'Click Show Warnings, find the loose block and the gray disabled block, and write both clues down.',
        body:
          'Look at the bottom-left corner of the Blocks editor. It counts warnings ⚠️ and errors ❌. Click **Show Warnings** to see them on the blocks.\n\n- The **loose block** has a warning. Blocks outside an event never run.\n- **Disabled blocks** are gray. The app skips them when it runs.\n\nDo not fix them yet.',
        frames: ['Clue #1: the block ___ has a warning because ___.'],
      },
      {
        title: 'Clue #2: inspect values',
        editor: 'phone',
        short: 'Connect the Companion, buy 3 chips, then right-click `get global stock` and choose Do It to see its value.',
        body:
          'When you buy, the app shows an error about subtracting. **Do It** shows a bubble with the value `"ten"`. You cannot subtract a number from the word "ten".\n\nA Notifier alert is another way to look inside a running app. Add these blocks to the top of `BuyButton.Click` for now. Remove them after the bug is fixed.',
        blocks: ['call Notifier1.ShowAlert', '  notice: join("stock is: ", get global stock)'],
        stuck: ['Do It only works while the Companion is connected.'],
        frames: ['Clue #2: Do It showed that stock was ___, so ___.'],
      },
      {
        title: 'Fix all three bugs',
        editor: 'blocks',
        day: 2,
        short: 'Fix the three bugs one at a time, test after each fix, then add an if block that stops buying too many chips.',
        body:
          '1. **Text vs. number:** change `"ten"` to the number `10`.\n2. **Disabled block:** right-click and choose **Enable Block**, so the screen updates.\n3. **Loose block:** move it to the end of the Click handler, or delete it.\n\nThen add a guard. If the quantity is more than the stock, show `"Not enough chips!"` and do not sell. **Fill the blank** with the comparison that means "more than".',
        blocks: [
          'when BuyButton.Click do',
          '  if QtyBox.Text ___ get global stock',
          '    call Notifier1.ShowAlert(notice: "Not enough chips!")',
          '  else',
          '    set TotalLabel.Text to: join("Total: $", QtyBox.Text × 2)',
          '    set global stock to: (get global stock) - QtyBox.Text',
          '    set StockLabel.Text to: join("In stock: ", get global stock)',
        ],
        check: 'Test now: buy 3 chips. Total shows $6 and stock shows 7. Then try to buy 20: you see "Not enough chips!"',
        stuck: [
          'Changed two things and now it is worse? Undo one change and test again. Change one thing at a time.',
          'An empty QtyBox still causes an error? Add an "is empty" check first, like in Guess My Number.',
        ],
      },
      {
        title: 'Write the case report and submit',
        short: 'Finish the Remix, write a short case report in the note box, then export your fixed `.aia` and submit it.',
        body:
          'The case report goes in the **note** box when you submit. For each of the 3 bugs, say:\n\n- **what went wrong**\n- **how you found it**\n- **how you fixed it**\n\nYour teacher reads the report to see your evidence, so name the tool you used.',
        frames: [
          'Bug 1: The app ___. We found it by ___. We fixed it by ___.',
          'Bug 2: The app ___. We found it by ___. We fixed it by ___.',
          'Bug 3: The app ___. We found it by ___. We fixed it by ___.',
        ],
      },
    ],
    remix: {
      title: 'Remix: Restock',
      spec: 'Add a Restock button. When it is tapped, stock goes back to 10, the stock label updates, and a pop-up says "Restocked!".',
      hints: [
        'Set the stock variable, then set the label, then call the Notifier.',
        'Test: buy 4 chips, tap Restock, and check the label says In stock: 10.',
      ],
    },
    challenge: {
      title: 'Bonus: Plant a bug',
      body:
        'Make a copy of a working app (**Projects → Save project as** makes a copy with a new name). Secretly plant ONE bug in the copy. Trade with another company and try to find each other\'s bug first. Describe the bug you solved in your notes.',
    },
    quiz: [
      {
        q: 'A block sits on the workspace but is not inside any "when" event. What happens to it?',
        options: ['It runs when the app starts', 'It never runs', 'It runs every second', 'It runs after every click'],
        answer: 1,
        explain: 'Blocks only run when an event starts them (except initialize global). Loose blocks get a warning.',
      },
      {
        q: 'stock is 10. The user types 4 and taps Buy (your fixed blocks). Then types 7 and taps Buy again. What does StockLabel show?',
        options: ['In stock: 6', 'In stock: -1', 'In stock: 3', 'In stock: 10'],
        answer: 0,
        explain: 'First buy: 10 − 4 = 6. Second buy: 7 is more than 6, so the guard shows "Not enough chips!" and stock stays 6.',
      },
      {
        q: 'A variable starts as "ten" and the app crashes when you subtract from it. What kind of bug is this?',
        options: ['A wrong component', 'A layout bug', 'A Companion bug', 'A text vs. number (data type) bug'],
        answer: 3,
        explain: 'Math needs numbers. Use the number block 10, not the text "ten".',
      },
      {
        q: 'What is the BEST debugging strategy?',
        options: [
          'Change lots of blocks at once and hope',
          'Delete the project and start over',
          'Test one idea at a time and check values as the app runs',
          'Ask your partner to fix it',
        ],
        answer: 2,
        explain: 'Change one thing, test, and collect evidence. Then you know which change fixed it.',
      },
    ],
    reflect: [
      { q: 'Which debugging tool helped you most today, and what did it show you?', frame: 'The tool ___ helped most because it showed …' },
      { q: 'Where could you test one idea at a time in real life?', frame: 'I could test one idea at a time when …' },
    ],
    checks: [
      { kind: 'component', type: 'Notifier', label: 'Has a Notifier' },
      { kind: 'method', method: 'ShowAlert', label: 'Calls Notifier.ShowAlert' },
      { kind: 'block', type: 'controls_if', label: 'Guards with an if block' },
      { kind: 'block', type: 'global_declaration', label: 'Has the stock variable' },
      { kind: 'event', component: 'Button', event: 'Click', label: 'Uses BuyButton.Click' },
    ],
    teacherNotes:
      'Best right after Conditionals, when students have enough code to make interesting bugs. The three planted bugs are the most common ones in student projects all year: type mismatch, disabled or loose blocks, and missing screen updates. Do It requires a live Companion connection. The case report in the submission notes is the real assessment; look for evidence-based reasoning ("we used Do It and saw...") rather than guessing. The .aia checker cannot tell whether bugs were fixed, so test the app or read the blocks when you review.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'side-market',
    title: 'Know Your Customer',
    subtitle: 'Side quest: find out who you build for',
    icon: '🎯',
    track: 'side',
    concepts: ['Target market', 'Customer interviews', 'Surveys', 'Counting with variables'],
    periods: 1,
    xp: { quiz: 30, build: 70, bonus: 30 },
    mission: 'Build a survey app that counts which feature your customers want most.',
    bigQuestion: 'How do you find out what your customers really need?',
    talk: 'Think of an app you stopped using. What did its makers not understand about you? Tell your partner one question they should have asked you first.',
    project: {
      name: 'Customer Survey',
      description:
        'A voting app for your target market. Customers tap one of three feature ideas, the app counts every vote, and a text box collects one wish.',
    },
    objectives: [
      'Choose a target market and describe its customers',
      'Interview two customers and write their problem in one sentence',
      'Count votes with one variable for each feature idea',
      'Use survey results to start your pitch card',
    ],
    intro:
      'Investors ask one question first: **who is this for?** The group of people a company builds for is its **target market**. Good companies ask customers before they build. Today your company picks its market, interviews two customers, and builds a **survey** app that counts their votes.',
    vocab: [
      { term: 'Target market', icon: '🎯', def: 'The group of people your company builds for.' },
      { term: 'Customer', icon: '🧑', def: 'A person who would use or buy your product.' },
      { term: 'Survey', icon: '📋', def: 'The same question asked to many people, so you can count the answers.' },
      { term: 'Feature', icon: '⭐', def: 'One thing your app can do for its user.' },
    ],
    steps: [
      {
        title: 'Pick your target market',
        short: 'Open the **Pitch Day** page and pick the one market your company will build for.',
        body:
          'Click **Pitch Day** in the menu at the top. Under **Our market** you see eight markets, such as Students, Pet owners and Local shops. Click one to read who the customers are and what they need.\n\nAgree with your partner on ONE market. Choose people you can talk to this week. Your company can add a second market later.',
        check: 'Done when your market shows under Our market on the Pitch Day page.',
        frames: ['Our target market is ___ because ___.'],
        stuck: [
          'No Pitch Day link in the menu? Ask your teacher, and choose your market on paper for today.',
          'Cannot agree? Each partner names one market. Pick the one with more customers in this room.',
        ],
      },
      {
        title: 'Interview two customers',
        short: 'Interview two classmates who fit your market. Ask each one three questions and write down their words.',
        body:
          'Your market card on the Pitch Day page lists three questions under **Ask them**. Use those, or write your own. Good questions ask about a real day, not about your app.\n\nNo real customer in the room? A classmate can pretend. Tell them who they are, such as "You own two dogs."\n\nListen more than you talk. Write the exact words they say.',
        check: 'Done when you have notes from two customers, with three answers each.',
        frames: ['Customer 1 said: "___".', 'Customer 2 said: "___".', 'Both customers have trouble with ___.'],
        stuck: [
          'Short answers? Ask "Can you tell me about the last time that happened?"',
          'Do not ask "Would you use our app?" People say yes to be kind.',
        ],
      },
      {
        title: 'Write the problem',
        short: 'Write the problem your customers have in one sentence. Then list three feature ideas that could help.',
        body:
          'Read your notes with your partner. Find one thing that **both** customers said was hard. That is the **problem**. Write it in one sentence. Do not name your app in it.\n\nThen list three **features**. A feature is one thing an app could do about the problem. Give each feature a short name, one or two words long.',
        check: 'Done when you have one problem sentence and three feature names on paper.',
        frames: ['Right now ___ is hard because ___.', 'Feature A: ___. Feature B: ___. Feature C: ___.'],
      },
      {
        title: 'Design the survey app',
        editor: 'designer',
        short: 'Start a project named `CustomerSurvey`. Add a question label, three vote buttons, three count labels and a wish box.',
        body:
          'Add these parts:\n\n- A Label `QuestionLabel` (Text `Which would help you most?`, FontSize `22`)\n- Buttons `FeatureAButton`, `FeatureBButton`, `FeatureCButton` (Width **Fill parent**, Text is your feature name)\n- Labels `ALabel`, `BLabel`, `CLabel` (Text is the feature name and `: 0`)\n- A TextBox `WishBox` (Hint `One thing you wish an app did`)\n- A Button `WishButton` (Text `Send`) and a Label `WishLabel`',
        check: 'Test now: your phone shows the question, three wide buttons and three labels that end in 0.',
        stuck: ['Rename each part right after you add it. Names like Button3 are hard to find in Blocks.'],
      },
      {
        title: 'Count the votes',
        editor: 'blocks',
        short: 'Make one variable for each feature. Then build three Click handlers that each add 1 and show the count.',
        body:
          'Each feature needs its own counter, so make three global variables that start at `0`.\n\nThe handler for button A is shown in full. It uses "Reminders" as the feature name. Use your own feature names.\n\n**Fill the blanks** for button B. Then build the handler for button C with no picture. It follows the same pattern.',
        blocks: [
          'initialize global votesA to: 0',
          'initialize global votesB to: 0',
          'initialize global votesC to: 0',
          'when FeatureAButton.Click do',
          '  set global votesA to: (get global votesA) + 1',
          '  set ALabel.Text to: join("Reminders: ", get global votesA)',
          'when FeatureBButton.Click do',
          '  set global votesB to: (get global ___) + 1',
          '  set ___.Text to: join("Checklist: ", get global votesB)',
        ],
        check: 'Test now: tap A twice and C once. A shows 2, B shows 0 and C shows 1.',
        stuck: [
          'Tapping B changes the count for A? Check which variable and which label the B handler uses.',
          'A label never changes? Each handler needs its own set Label.Text block.',
        ],
      },
      {
        title: 'Collect one wish (words only)',
        editor: 'blocks',
        short: 'Build the `WishButton` handler with no picture: show the typed wish in `WishLabel`, then empty the box.',
        body:
          'When **WishButton** is clicked, do two things in this order:\n\n1. Set `WishLabel.Text` to a **join** of `"Last wish: "` and `WishBox.Text`.\n2. Set `WishBox.Text` to an empty text block, so the next customer starts with a clean box.\n\nYou read `TextBox.Text` the same way in Talk To Me.',
        check: 'Test now: type a wish and tap Send. The wish shows in the label and the box is empty.',
        stuck: ['The label is empty too? The order matters. Set the label first, then empty the box.'],
      },
      {
        title: 'Run your survey',
        editor: 'phone',
        short: 'Ask five or more classmates to vote on your phone. Then write down the three counts and the best wish.',
        body:
          'Read your problem sentence to each customer. Then hand over the phone and let them tap ONE feature. Do not tell them which one you like.\n\nWrite the counts on paper before you close the app. A variable forgets its value when the app closes.\n\nThe feature with the most votes is what your customers want first.',
        check: 'Done when five or more people have voted and the counts are on paper.',
        frames: ['The winner was ___ with ___ votes.', 'One customer wished for ___.'],
      },
      {
        title: 'Start your pitch card',
        short: 'Fill in the first lines of your pitch card with what you learned. Then finish the Remix and submit.',
        body:
          'Open the **Pitch Day** page and find **Our pitch card**. Fill in **One line** and **The problem** with your customer and your problem sentence. Use the winning feature in **With funding**. Click **Save pitch**. You can change the card later.\n\nDo the **Remix**. Then export your `.aia` and upload it in Ship it. Put your survey counts in the note box.',
        check: 'Done when your pitch card shows One line and The problem, and your counts are in the note box.',
        frames: ['People who ___ need ___.', 'Right now ___ is hard because ___.', 'With funding we will build ___ first.'],
      },
    ],
    remix: {
      title: 'Remix: Total and reset',
      spec: 'Add a variable `total` that counts every vote from all three buttons. Show "Total votes: N" in a new label. Then add a Reset button that sets all four variables and all four labels back to their starting values.',
      hints: [
        'Each of the three Click handlers needs one more set block that adds 1 to total, and one more set block for the new label.',
        'Reset is like Reset in Tap Tycoon: set each variable to 0, then set each label.',
      ],
    },
    challenge: {
      title: 'Bonus: A second market',
      body:
        'Companies grow when they reach new customers. Pick a second market your company could add later. Interview one person from it. Then add a second question to your app, with two new buttons and two new counters. In your notes, say which market liked your idea more and how you know.',
    },
    quiz: [
      {
        q: 'What is a target market?',
        options: ['Everyone who owns a phone', 'The group of people a company builds for', 'The store where apps are sold', 'The price of an app'],
        answer: 1,
        explain: 'A company cannot build for everyone. It picks one group of customers and learns what they need.',
      },
      {
        q: 'votesA is 2 and votesB is 5. A customer taps FeatureAButton twice and FeatureBButton once. Feature A is named Reminders. What does ALabel show?',
        options: ['Reminders: 2', 'Reminders: 3', 'Reminders: 8', 'Reminders: 4'],
        answer: 3,
        explain: '2 + 1 + 1 = 4. The tap on button B only changes votesB.',
      },
      {
        q: 'A survey app has only one variable, votes. All three feature buttons add 1 to it. What is the problem?',
        options: [
          'You know how many people voted, but not which feature they chose',
          'The app will not open',
          'A variable can only count to 3',
          'Nothing. One variable is enough',
        ],
        answer: 0,
        explain: 'One box holds one number. To count three things, you need three variables.',
      },
      {
        q: 'Two pet owners say they forget if the dog was fed. One also likes purple. Which is the best problem sentence?',
        options: ['Pet owners want a purple app.', 'Everyone needs our app.', 'Pet owners forget if the dog was already fed.'],
        answer: 2,
        explain: 'A good problem sentence names the customer and the thing that is hard for them. Both customers said it.',
      },
    ],
    reflect: [
      { q: 'What did a customer say or choose that surprised you?', frame: 'I was surprised that …' },
      { q: 'Where could a company in real life ask its customers before it builds something?', frame: 'A company that makes ___ could ask its customers …' },
    ],
    checks: [
      { kind: 'component', type: 'Button', label: 'Has 3 vote Buttons and a Send Button', min: 4 },
      { kind: 'component', type: 'Label', label: 'Has a question, 3 count Labels and a wish Label', min: 5 },
      { kind: 'component', type: 'TextBox', label: 'Has a TextBox for the wish' },
      { kind: 'block', type: 'global_declaration', label: 'Creates a variable for each feature', min: 3 },
      { kind: 'block', type: 'lexical_variable_set', label: 'Adds to a variable in each vote handler', min: 3 },
      { kind: 'block', type: 'math_add', label: 'Uses the + math block' },
      { kind: 'block', type: 'text_join', label: 'Uses join to show each count' },
      { kind: 'event', component: 'Button', event: 'Click', label: 'Uses Button.Click' },
    ],
    teacherNotes:
      'Open after Variables. It uses only Buttons, Labels, a TextBox, global variables, + and join, so there is no if block: the app counts votes but cannot name the winner, and students read the counts themselves. One period is tight. Give the interviews and the problem sentence about 15 minutes with a timer, then move everyone to the build; slower companies can finish the pitch card next class. The market choice and the pitch card are saved on the Pitch Day page, so that page must be turned on for the class. Students can change both later, and the Pitch Day lesson at the end of the course builds the full pitch on top of these first lines. Role-played customers are fine today; real customer testing comes in the capstone and on Pitch Day. The .aia checker cannot see the interviews or the pitch card, so look at the notes and the card when you review.',
  },
]
