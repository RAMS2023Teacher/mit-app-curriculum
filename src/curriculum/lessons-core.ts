import type { Lesson } from '../types'

// The trunk of the tree: core programming concepts every company learns.
// Scaffolding fades across the trunk:
//   hello, events      → full blocks shown
//   variables, conds   → some blocks have ___ blanks to fill in
//   loops, lists, procs→ blanks plus at least one "words only" step
// Every lesson ends with a required Remix (a new feature described in words only).

export const CORE_LESSONS: Lesson[] = [
  {
    id: 'core-hello',
    title: 'Hello, App Inventor',
    subtitle: 'Build your first app and run it on your phone',
    icon: '👋',
    track: 'core',
    concepts: ['Designer vs. Blocks', 'Components', 'Events'],
    periods: 2,
    xp: { quiz: 50, build: 100, bonus: 50 },
    mission: 'Build an app that says out loud whatever you type.',
    bigQuestion: 'How does an app know what to do when you tap a button?',
    talk: 'Think of an app you use every day. What is one thing you tap in it? What happens right after you tap?',
    project: {
      name: 'Talk To Me',
      description: 'Type anything into a text box, tap a button, and your phone says it out loud.',
    },
    objectives: [
      'Start a new App Inventor project and find the Designer and Blocks editors',
      'Connect a phone with the MIT AI2 Companion app and see live changes',
      'Add components (Button, TextBox, TextToSpeech) and change their properties',
      'Write your first event handler: when Button1.Click',
    ],
    intro:
      'Every app has two things: the **parts you can see** and the **instructions** that say what the parts do. In App Inventor, you place the parts in the **Designer**. You snap the instructions together in the **Blocks** editor. Today your company builds its first app. It talks!',
    vocab: [
      { term: 'Component', def: 'A building piece of an app, like a Button, Label, or TextToSpeech.', icon: '🧱' },
      { term: 'Property', def: 'A setting of a component, like its Text, Color, or Width.', icon: '🔧' },
      { term: 'Event', def: 'Something that happens in the app, like a tap on a button.', icon: '👆' },
      { term: 'Event handler', def: 'A "when ... do" block that runs its blocks every time its event happens.', icon: '👂' },
    ],
    steps: [
      {
        title: 'Start a project',
        editor: 'designer',
        short: 'Open App Inventor, sign in, and start a new project named TalkToMe.',
        body:
          '1. Click **Open App Inventor**. It opens in a new tab, so keep this lesson open next to it.\n2. Sign in with your school Google account.\n3. Choose **Projects → Start new project** and name it `TalkToMe` (no spaces).\n\nYou are now in the **Designer**. The middle is a picture of your phone screen. The left side is the **Palette** of components. The right side is the **Properties** panel.',
        stuck: [
          'Project names cannot have spaces. Use TalkToMe, not Talk To Me.',
          'Do not see the Designer? Click the Designer button in the top-right corner.',
        ],
      },
      {
        title: 'Connect your phone',
        editor: 'phone',
        short: 'Install MIT AI2 Companion on your phone, then connect it to App Inventor by scanning the code.',
        body:
          '1. On your phone, install **MIT AI2 Companion** from the Play Store or App Store.\n2. Put the phone and the computer on the **same Wi-Fi**.\n3. In App Inventor choose **Connect → AI Companion**. A QR code appears.\n4. Open the Companion on your phone and scan the code (or type the 6-letter code).\n\nYour blank app now shows on the phone. Every change you make shows there right away.',
        check: 'Test now: your phone shows a blank white screen with the title Screen1.',
        stuck: [
          'Stuck on "connecting"? Choose Connect → Reset Connection, close the Companion app, and try again.',
          'The Companion says it is out of date? Update it from the app store.',
          'Still not working? Look at the "If your device can\'t…" box for other ways to test.',
        ],
      },
      {
        title: 'Add the components',
        editor: 'designer',
        short: 'Drag a TextBox, a Button, and a TextToSpeech onto the screen, then change the Button text.',
        body:
          'Drag these from the Palette:\n\n- **User Interface → TextBox**: where the user types\n- **User Interface → Button**: what the user taps\n- **Media → TextToSpeech**: it has nothing to show, so it appears *below* the phone screen\n\n**Your choice:** select **Button1** and change its **Text** to a word you like, such as `Speak!`. Select **TextBox1** and set its **Hint** to `Type something...`.',
        check: 'Test now: your phone shows a text box and a button with your word on it.',
        stuck: ['Cannot find TextToSpeech? It is in the Media drawer, not User Interface.'],
        newBlocks: [
          { name: 'TextBox', where: 'Palette → User Interface', what: 'A box where the user can type.' },
          { name: 'TextToSpeech', where: 'Palette → Media', what: 'Reads text out loud.' },
        ],
      },
      {
        title: 'Snap together the blocks',
        editor: 'blocks',
        day: 2,
        short: 'Build a when Button1.Click block with call TextToSpeech1.Speak inside it and TextBox1.Text in the message socket.',
        body:
          'Click **Blocks** in the top-right corner. Click **Button1** in the left panel and drag out the gold `when Button1.Click` block. Click **TextToSpeech1** and drag `call TextToSpeech1.Speak` *inside* it. Then click **TextBox1** and snap its `TextBox1.Text` block into the `message` socket.\n\nThe gold block is an **event handler**. Its blocks run only when the button is tapped.',
        blocks: ['when Button1.Click do', '  call TextToSpeech1.Speak', '    message: TextBox1.Text'],
        stuck: [
          'The Speak block must click INTO the Click block. If it floats beside it, it never runs.',
          'Use the light green TextBox1.Text block (it reads the text), not the dark green "set" block.',
        ],
      },
      {
        title: 'Test it!',
        editor: 'phone',
        short: 'Type a sentence on your phone, tap your button, and listen.',
        body:
          'Turn your volume up. Try your company name or a long sentence. `TextBox1.Text` reads the box at the moment you tap. So new words work right away, with no change to your blocks.',
        check: 'Test now: the phone says the words you typed.',
        stuck: [
          'No sound? Check the phone is not on silent and the media volume is up.',
          'Nothing happens? Look for a yellow or red mark on your blocks. A block outside an event never runs.',
        ],
      },
      {
        title: 'Export and submit',
        short: 'Finish the Remix, then export your project as an .aia file and upload it in Ship it.',
        body:
          'Do the **Remix** below first. Then choose **Projects → Export selected project (.aia) to my computer**. Come back here, go to **Ship it**, and upload the `.aia` file. The checker looks inside the file. It checks that your app has the right components and blocks.',
      },
    ],
    remix: {
      title: 'Remix: Echo label',
      spec: 'Add a Label at the top of the screen. When the button is tapped, the app should still speak, AND the Label should show the same words the user typed.',
      hints: [
        'You need one more block inside the same when Button1.Click.',
        'Click the Label in the Blocks panel and look for a dark green "set Label1.Text to" block.',
        'Plug TextBox1.Text into it, the same way you did for Speak.',
      ],
    },
    devices: [
      { need: 'No phone in class', fallback: 'Pair with a partner who has one, or ask your teacher about Connect → Emulator.' },
      {
        need: 'iPhone',
        fallback: 'The MIT AI2 Companion is on the App Store. Most things work. If something does not, test on a partner\'s Android phone.',
      },
      {
        need: 'School Wi-Fi blocks the Companion',
        fallback: 'Use Build → Android App (.apk) and scan the code to install your app. Rebuild after each change. Or connect with a USB cable if your teacher has set it up.',
      },
    ],
    challenge: {
      title: 'Bonus: Make it yours',
      body:
        'Add a second button that says your **company slogan** out loud. Change the TextToSpeech **Pitch** or **SpeechRate** property so your app has its own voice. Add a Label at the top with your company name.',
    },
    quiz: [
      {
        q: 'Where do you drag Buttons and TextBoxes onto the screen?',
        options: ['The Designer', 'The Blocks editor', 'The AI Companion app', 'The Properties panel'],
        answer: 0,
        explain: 'The Designer is where you lay out what the app looks like. The Blocks editor is for instructions.',
      },
      {
        q: 'Your blocks are: when Button1.Click → call TextToSpeech1.Speak, message: TextBox1.Text. The user types "pizza" and taps the button. What happens?',
        options: ['The phone says "TextBox1"', 'The phone says "pizza"', 'Nothing, until the app restarts', 'The text box is cleared'],
        answer: 1,
        explain: 'TextBox1.Text reads whatever is in the box right now, and Speak says it.',
      },
      {
        q: 'TextToSpeech appears below the phone screen in the Designer. Why?',
        options: [
          'It is broken',
          'It only works on the emulator',
          'It does a job but has nothing to show on the screen',
          'It must be dragged into a box',
        ],
        answer: 2,
        explain: 'Non-visible components (sensors, sound, timers, speech) work without appearing on the screen.',
      },
      {
        q: 'Your phone shows the app but your changes are not appearing. What is the BEST first fix?',
        options: [
          'Rename the project',
          'Delete all your blocks',
          'Change the Button color',
          'Check both devices are on the same Wi-Fi, then Connect → Reset Connection and connect again',
        ],
        answer: 3,
        explain: 'The Companion needs the same network. Reset the connection, then connect again.',
      },
    ],
    reflect: [
      { q: 'Where is there a button in an app you use that makes something happen right away?', frame: 'In …, when I tap …, the app …' },
      { q: 'What was the hardest part of connecting or building today? How did you fix it?', frame: 'The hardest part was … I fixed it by …' },
    ],
    checks: [
      { kind: 'component', type: 'Button', label: 'Has a Button' },
      { kind: 'component', type: 'TextBox', label: 'Has a TextBox' },
      { kind: 'component', type: 'TextToSpeech', label: 'Has a TextToSpeech component' },
      { kind: 'event', component: 'Button', event: 'Click', label: 'Uses a "when Button.Click" event' },
      { kind: 'method', method: 'Speak', label: 'Calls TextToSpeech.Speak' },
    ],
    teacherNotes:
      'Day 1 is setup (accounts, Companion install, first connection); day 2 is blocks and the remix. Most first-day trouble is the Companion connection. School Wi-Fi with client isolation can block it; if so, use USB, the emulator, or have students install the built .apk. iOS Companion works but some components behave slightly differently. Pair students now; the second partner can be the "navigator" who reads steps aloud and checks each "Test now" box.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'core-events',
    title: 'Events & Properties',
    subtitle: 'Make your app react to taps, long presses, and startup',
    icon: '🎨',
    track: 'core',
    concepts: ['Events', 'Properties', 'Setter blocks', 'Screen.Initialize'],
    periods: 2,
    xp: { quiz: 50, build: 100, bonus: 50 },
    mission: 'Build a Mood Switcher that changes the screen color when you tap.',
    bigQuestion: 'How can one app react in different ways to different actions?',
    talk: 'Think of an app where the screen changes when you tap something. What changes? Why do you think the designers chose that change?',
    project: {
      name: 'Mood Switcher',
      description:
        'Tap a mood button and the whole screen changes color while a label shows how you feel. Long-press to reset.',
    },
    objectives: [
      'Explain the difference between setting a property in the Designer and changing it with a block',
      'Use set blocks to change BackgroundColor and Text while the app is running',
      'Respond to several different events: Click, LongClick, and Screen1.Initialize',
      'Predict which event handler runs when the user does something',
    ],
    intro:
      'Real apps react to many events: a tap, a long press, the app opening. When they react, they change **properties**, like a color or some text. The Designer sets how the app *starts*. **Set blocks** change it *while the app runs*. Today your company builds a Mood Switcher.',
    vocab: [
      { term: 'Setter block', def: 'A dark green "set" block that changes a property while the app runs.', icon: '🎨' },
      { term: 'Getter block', def: 'A light green block that reads the current value of a property, like Label1.Text.', icon: '👀' },
      { term: 'Screen1.Initialize', def: 'An event that runs once, right when the app opens.', icon: '🚀' },
      { term: 'LongClick', def: 'An event that happens when the user presses and holds a button.', icon: '⏳' },
    ],
    steps: [
      {
        title: 'Set up the screen (your moods!)',
        editor: 'designer',
        short: 'Start a project named MoodSwitcher, then add one Label and three Buttons for three moods you choose.',
        body:
          'Set the **Label** to FontSize `28` and Text `How do you feel?`.\n\n**Your choice:** type one mood on each button, such as `Happy`, `Calm`, `Excited`.\n\nRename the parts so your blocks are easy to read. Select a button, click **Rename** under the Components list, and use a name like `HappyButton`. Name the label `MoodLabel`.',
        check: 'Test now: your phone shows the label and your three mood buttons.',
        stuck: ['Rename changes the name in your blocks. Text changes the words people see. They are different.'],
      },
      {
        title: 'Your first setter blocks',
        editor: 'blocks',
        short: 'Build a Click handler for your first mood button that sets the screen color and the label text.',
        body:
          'Go to **Blocks**. Drag out `when HappyButton.Click`. Click **Screen1** in the left panel and find `set Screen1.BackgroundColor to`. Snap it in, then plug in a color from the **Colors** drawer. Click **MoodLabel** and add `set MoodLabel.Text to` with a text block (Text drawer). Type your own message in it.\n\nA **set block** changes a property while the app runs.',
        blocks: [
          'when HappyButton.Click do',
          '  set Screen1.BackgroundColor to: yellow',
          '  set MoodLabel.Text to: "Feeling happy!"',
        ],
        check: 'Test now: tap your first mood button. The screen changes color and the label changes.',
        stuck: ['Use the empty " " block from the Text drawer, then click inside it to type your message.'],
        newBlocks: [{ name: 'set … to (setter)', where: 'click a component in the Blocks panel', what: 'Changes a property while the app runs.' }],
      },
      {
        title: 'More moods',
        editor: 'blocks',
        short: 'Duplicate your first handler for the other two buttons, then change the button name, color, and message.',
        body:
          'Right-click a block and choose **Duplicate**. Use the dropdown on the copy to pick the other button. Then pick a new color and new text.\n\nEach event handler is separate. The app waits, and the button you tap decides which handler runs.',
        blocks: [
          'when CalmButton.Click do',
          '  set Screen1.BackgroundColor to: light blue',
          '  set MoodLabel.Text to: "Feeling calm..."',
          'when ExcitedButton.Click do',
          '  set Screen1.BackgroundColor to: red',
          '  set MoodLabel.Text to: "LET\'S GO!"',
        ],
        check: 'Test now: each button gives a different color and message.',
        stuck: [
          'Red error "duplicate event handler"? Two blocks say the same button. Change the dropdown on the copy.',
        ],
      },
      {
        title: 'Long-press to reset',
        editor: 'blocks',
        day: 2,
        short: 'Add a LongClick handler to the first button that sets the screen back to white.',
        body:
          'A quick tap and a press-and-hold are two *different* events on the same button. Drag out `when HappyButton.LongClick`. Set the background to **white** and the label to `How do you feel?`.',
        blocks: [
          'when HappyButton.LongClick do',
          '  set Screen1.BackgroundColor to: white',
          '  set MoodLabel.Text to: "How do you feel?"',
        ],
        check: 'Test now: hold the first button for about one second. The screen turns white again.',
        stuck: ['Labels have no Click or LongClick events. Use a Button.'],
      },
      {
        title: 'Run code when the app opens',
        editor: 'blocks',
        short: 'Add a Screen1.Initialize handler that shows a welcome message when the app opens.',
        body:
          'Click **Screen1** and drag out `when Screen1.Initialize`. Blocks inside it run once, at the moment the app starts. Use it to greet your customers with your company name.',
        blocks: ['when Screen1.Initialize do', '  set MoodLabel.Text to: "Welcome to the Mood Switcher!"'],
        check: 'Test now: use Connect → Refresh Companion Screen. You should see your welcome message.',
        stuck: [
          'Nothing changed? The app already started before you added the block. Refresh the Companion screen.',
        ],
      },
      {
        title: 'Test, remix, export',
        editor: 'phone',
        short: 'Ask your partner to predict each tap, then finish the Remix and export your project.',
        body:
          'Your partner says what each tap will do *before* you tap. Then you tap to check. Do the **Remix** below. Export your `.aia` (**Projects → Export selected project**) and upload it in Ship it.',
        frames: ['I predict that tapping ___ will ___.', 'I was right / wrong because ___.'],
      },
    ],
    remix: {
      title: 'Remix: Mystery button',
      spec: 'Add a fourth button with the text "?". When it is tapped, its own text changes to "Again?" and the screen turns a color you have not used yet. When it is long-pressed, its text goes back to "?".',
      hints: [
        'You need two new handlers: Click and LongClick for the new button.',
        'A button can change its own text: set MysteryButton.Text to …',
      ],
    },
    challenge: {
      title: 'Bonus: Shake for a surprise',
      body:
        'An **AccelerometerSensor** (Sensors drawer) notices when the phone moves. Add one, and use `when AccelerometerSensor1.Shaking` to pick a surprise mood: change the color AND set a button\'s **Visible** property to false so it disappears. Make the long-press bring it back with `set ... Visible to true`.',
    },
    quiz: [
      {
        q: 'You set a Button\'s BackgroundColor to blue in the Designer. A block later sets it to red. What color is it after that block runs?',
        options: ['Blue, because the Designer value stays', 'Red', 'Purple', 'It will crash'],
        answer: 1,
        explain: 'The Designer sets the starting value. A set block changes it while the app runs.',
      },
      {
        q: 'The app has: when Screen1.Initialize → set Label1.Text to "Hi", and when Button1.Click → set Label1.Text to "Bye". The app opens. Nobody taps anything. What does the label say?',
        options: ['"Hi"', 'Nothing', '"Bye"', 'The text from the Designer'],
        answer: 0,
        explain: 'Initialize runs once when the app opens. The Click handler waits for a tap.',
      },
      {
        q: 'What is the difference between "set Label1.Text to" and "Label1.Text"?',
        options: [
          'There is no difference',
          'The first changes the text; the second reads the current text',
          'The first is for buttons only',
          'The second deletes the text',
        ],
        answer: 1,
        explain: 'Dark green setter blocks change a property. Light green getter blocks read it.',
      },
      {
        q: 'A user quickly taps CalmButton. Which handler runs?',
        options: ['when CalmButton.LongClick', 'when Screen1.Initialize', 'when CalmButton.Click', 'All of them'],
        answer: 2,
        explain: 'Only the handler that matches both the component AND the event runs.',
      },
    ],
    reflect: [
      { q: 'Where does a long press do something different from a tap, in an app you use?', frame: 'In …, a long press … but a tap …' },
      { q: 'Why does each mood button need its own event handler?', frame: 'Each button needs its own handler because …' },
    ],
    checks: [
      { kind: 'component', type: 'Button', label: 'Has at least 3 Buttons', min: 3 },
      { kind: 'component', type: 'Label', label: 'Has a Label' },
      { kind: 'eventCount', min: 4, label: 'Has at least 4 event handlers' },
      { kind: 'event', component: 'Button', event: 'LongClick', label: 'Uses a LongClick event' },
      { kind: 'event', component: 'Form', event: 'Initialize', label: 'Uses Screen1.Initialize' },
      { kind: 'block', type: 'component_set_get', label: 'Uses set/get property blocks', min: 4 },
    ],
    teacherNotes:
      'Big idea: event-driven programming. Students coming from Scratch expect code to run top to bottom; stress that each "when" block is an independent listener. Common snag: Screen1.Initialize appears not to run in the Companion because the screen already loaded; have them use Refresh Companion Screen. Renaming components is a habit worth enforcing now; it makes every later lesson easier to read and to grade. The Screen event in .aia files is stored with component type "Form," which is what the checker looks for.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'core-variables',
    title: 'Variables',
    subtitle: 'Give your app a memory',
    icon: '📦',
    track: 'core',
    concepts: ['Variables', 'Get & set', 'Math', 'Numbers vs. text'],
    periods: 2,
    xp: { quiz: 50, build: 100, bonus: 50 },
    mission: 'Build a clicker game that remembers your coins in a variable.',
    bigQuestion: 'How does an app remember a number that keeps changing?',
    talk: 'A game remembers your score. A shop app remembers your total. What else do apps need to remember while you use them? Name two things with your partner.',
    project: {
      name: 'Tap Tycoon',
      description:
        'A clicker game: every tap earns coins, an upgrade button costs coins but doubles your earnings, and a reset button starts over.',
    },
    objectives: [
      'Create a global variable with "initialize global ... to"',
      'Read a variable with get and change it with set',
      'Use math blocks to update a value based on its old value (count = count + 1)',
      'Explain the difference between a number and text, and why "5" + "5" can surprise you',
    ],
    intro:
      'Your apps so far forget everything right away. A game must remember a **score**. A shop app must remember a **total**. A **variable** is a named box that holds a value your app can read and change. Today your company builds **Tap Tycoon**, a clicker game.',
    vocab: [
      { term: 'Variable', def: 'A named storage box that holds a value, like a number or some text.', icon: '📦' },
      { term: 'Global variable', def: 'A variable made outside any event, so every block on the screen can use it.', icon: '🌍' },
      { term: 'Initialize', def: 'Give a variable its starting value.', icon: '🏁' },
      { term: 'Data type', def: 'The kind of value: a number (5), text ("five"), true/false, a list, and so on.', icon: '🔢' },
    ],
    steps: [
      {
        title: 'Design the game',
        editor: 'designer',
        short: 'Start a project named TapTycoon, then add a coins label, a big tap button, an upgrade button, and a reset button.',
        body:
          'Add these parts:\n\n- A Label `CoinsLabel` (FontSize `32`, Text `Coins: 0`)\n- A big Button `TapButton` (Width **Fill parent**, Height `200` pixels)\n- A Button `UpgradeButton` (Text `Upgrade (costs 10)`)\n- A Button `ResetButton` (Text `Reset`)\n\n**Your choice:** pick the TapButton text and what your game collects (coins, cookies, gems...).',
        check: 'Test now: the tap button stretches across the whole phone screen.',
        newBlocks: [
          { name: 'Width: Fill parent', where: 'Properties panel → Width', what: 'Makes a part as wide as the space it is in.' },
          { name: 'Height in pixels', where: 'Properties panel → Height', what: 'Sets an exact height, like 200 pixels.' },
        ],
      },
      {
        title: 'Make the variables',
        editor: 'blocks',
        short: 'Make two global variables: coins starts at 0 and perTap starts at 1.',
        body:
          'Open the **Variables** drawer and drag out `initialize global name to` **twice**. Click the word `name` and rename them `coins` and `perTap`. Plug in number blocks (Math drawer): `coins` starts at `0` and `perTap` starts at `1`.\n\nThese blocks stay outside any event. They run when the app starts.',
        blocks: ['initialize global coins to: 0', 'initialize global perTap to: 1'],
        newBlocks: [{ name: 'initialize global', where: 'Variables drawer', what: 'Makes a variable and gives it a starting value.' }],
      },
      {
        title: 'Earn coins (fill the blank)',
        editor: 'blocks',
        short: 'Build the tap handler: add perTap to coins, then show coins in the label. Fill the blank yourself.',
        body:
          'The new number of coins is the **old** number plus `perTap`. Hover over the word `coins` in your initialize block to find `get global coins` and `set global coins to`. Use the `+` block from the Math drawer.\n\n**Fill the blank** with the block that tells how many coins one tap is worth. Then **join** (Text drawer) puts text and numbers together into one text.',
        blocks: [
          'when TapButton.Click do',
          '  set global coins to: (get global coins) + ___',
          '  set CoinsLabel.Text to: join("Coins: ", get global coins)',
        ],
        check: 'Test now: each tap adds 1 to the label: Coins: 1, Coins: 2, Coins: 3.',
        stuck: [
          'Cannot find "get global coins"? Hover over the word coins in the initialize block, or pick coins in the Variables drawer.',
          'The label does not change? Changing a variable does not change the screen. You need the set CoinsLabel.Text block too.',
        ],
        newBlocks: [
          { name: 'get / set global', where: 'Variables drawer, or hover over the variable name', what: 'get reads the box; set puts a new value in the box.' },
          { name: 'join', where: 'Text drawer', what: 'Glues pieces of text and numbers into one text.' },
        ],
      },
      {
        title: 'Buy an upgrade (fill the blanks)',
        editor: 'blocks',
        day: 2,
        short: 'Build the upgrade handler: take away 10 coins and double perTap. Fill in the two numbers.',
        body:
          'Upgrading costs 10 coins and doubles `perTap`. Fill the first blank with the number you take away. Fill the second blank with the number you multiply by. Use the `-` and `×` blocks from the Math drawer.\n\nFor now, coins can go below zero. You will fix that in the next lesson.',
        blocks: [
          'when UpgradeButton.Click do',
          '  set global coins to: (get global coins) - ___',
          '  set global perTap to: (get global perTap) × ___',
          '  set CoinsLabel.Text to: join("Coins: ", get global coins)',
        ],
        check: 'Test now: tap 10 times, then Upgrade. Coins goes to 0, and each tap now adds 2.',
      },
      {
        title: 'Reset (words only)',
        editor: 'blocks',
        short: 'Build the Reset handler with no picture: set both variables and the label back to their starting values.',
        body:
          'When **ResetButton** is clicked, set **both** variables back to their starting values. Then set the label back to `Coins: 0`.\n\nA variable keeps its value until a block changes it. So Reset must change each one.',
        check: 'Test now: tap a few times, upgrade, then Reset. The label says Coins: 0 and each tap adds 1 again.',
        stuck: ['Look at your initialize blocks. Reset uses the same starting numbers.'],
      },
      {
        title: 'Numbers vs. text experiment',
        editor: 'phone',
        short: 'Change the starting value of coins to text, and find out which text breaks the math.',
        body:
          'With your partner, change the start of `coins` from the number `0` to a **text** block `"0"`. The game still works, because App Inventor turns `"0"` into a number. Now try the text `"zero"` and tap. Read the error. Then change it back to the number `0`.\n\nMath only works on values that can be numbers.',
        frames: ['When coins started as "zero", the app ___.', 'Math only works when ___.'],
      },
      {
        title: 'Remix, export, submit',
        short: 'Finish the Remix, then export your project and upload it in Ship it.',
        body:
          'Do the **Remix** below. Then export your `.aia` (**Projects → Export selected project**) and upload it in Ship it.',
      },
    ],
    remix: {
      title: 'Remix: Sticker shop',
      spec: 'Add a "Buy sticker" button. A sticker costs 3 coins. Make a new variable that counts stickers. Show "Stickers: N" in a new label. Reset should set stickers back to 0 too.',
      hints: [
        'You need a third initialize global block, a new Button, and a new Label.',
        'Buying does two things to variables: coins goes down by 3 and stickers goes up by 1.',
        'Copy the join block you used for coins and change the words.',
      ],
    },
    challenge: {
      title: 'Bonus: Rising prices',
      body:
        'Add a variable `taps` that counts how many times the player has tapped (not coins), and show it in another label. Then make the upgrade cost grow: store the cost in a variable `upgradeCost` that doubles each time someone buys, and update the UpgradeButton text to show the new price.',
    },
    quiz: [
      {
        q: 'What does "set global coins to (get global coins) + 1" do?',
        options: [
          'Sets coins to 1',
          'Adds 1 to whatever coins was before',
          'Makes a new variable',
          'Nothing; you cannot use a variable in its own set block',
        ],
        answer: 1,
        explain: 'The right side is worked out first using the OLD value, then the result goes back in coins.',
      },
      {
        q: 'coins is 4 and perTap is 2. The player taps TapButton twice, then taps Upgrade (coins − 10, perTap × 2). What does coins equal now?',
        options: ['8', '-2', '-6', '0'],
        answer: 1,
        explain: '4 + 2 + 2 = 8, then 8 − 10 = −2. Without an if block, coins can go below zero.',
      },
      {
        q: 'Which of these is TEXT, not a number?',
        options: ['42', '3.14', '"42 coins"', '-7'],
        answer: 2,
        explain: 'Anything in quotes with letters is text. You cannot do math with "42 coins".',
      },
      {
        q: 'The label always says "Coins: 0" even though coins is going up. What is the likely bug?',
        options: [
          'The variable was never initialized',
          'The block that sets CoinsLabel.Text is missing from the Click handler, so the screen never updates',
          'The Button is too big',
          'Numbers cannot be shown in labels',
        ],
        answer: 1,
        explain: 'Changing a variable does not change the screen. You must also set the label to show it.',
      },
    ],
    reflect: [
      { q: 'Where would a variable that counts be useful outside this lesson?', frame: 'A counter would help in … because …' },
      { q: 'Why does the label need its own set block after the variable changes?', frame: 'The label needs a set block because …' },
    ],
    checks: [
      { kind: 'block', type: 'global_declaration', label: 'Creates at least 2 global variables', min: 2 },
      { kind: 'block', type: 'lexical_variable_set', label: 'Sets a variable with "set global"', min: 2 },
      { kind: 'block', type: 'lexical_variable_get', label: 'Reads a variable with "get global"' },
      { kind: 'block', type: 'math_add', label: 'Uses the + math block' },
      { kind: 'block', type: 'text_join', label: 'Uses join to show the value' },
      { kind: 'component', type: 'Button', label: 'Has at least 3 Buttons', min: 3 },
    ],
    teacherNotes:
      'The "x = x + 1" idea is the key mental hurdle; act it out with a physical box and sticky notes (take the note out, add one, put a new note back). This is the first lesson with blanks (___) and a words-only step; model how to read a blank before students start. The text-vs-number experiment is deliberate: App Inventor converts numeric text, which hides type bugs that show up later with TextBox input. Leave the "can\'t afford it" bug in on purpose; it is the hook for the Conditionals lesson.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'core-conditionals',
    title: 'Conditionals',
    subtitle: 'Teach your app to make decisions',
    icon: '🔀',
    track: 'core',
    concepts: ['if / else if / else', 'Comparison', 'Boolean logic', 'Random numbers'],
    periods: 3,
    xp: { quiz: 50, build: 100, bonus: 50 },
    mission: 'Build a guessing game where the app judges every guess.',
    bigQuestion: 'How does an app decide what to do next?',
    talk: 'Apps make decisions all the time. Is the password right? Did the player win? Think of an app you use. What is one decision it makes, and what does it check?',
    project: {
      name: 'Guess My Number',
      description:
        'The app secretly picks a number from 1 to 100. The player guesses, and the app says "too high," "too low," or "you got it!" while counting guesses.',
    },
    objectives: [
      'Use an if / else if / else block to choose between different actions',
      'Compare values with =, <, > and ≠',
      'Check user input before using it (empty, not a number, out of range)',
      'Generate a random integer and store it in a variable',
    ],
    intro:
      'Right now your apps do the same thing every time. Smart apps **decide**. Is the password right? Did the player win? An **if** block asks a true-or-false question. It runs its blocks only when the answer is true. Today your company builds a guessing game.',
    vocab: [
      { term: 'Conditional', def: 'Code that only runs if something is true. In App Inventor: the if block.', icon: '🔀' },
      { term: 'Boolean', def: 'A value that is either true or false.', icon: '✅' },
      { term: 'Comparison', def: 'A block that compares two values (=, ≠, <, >, ≤, ≥) and gives true or false.', icon: '📏' },
      { term: 'Random integer', def: 'A whole number chosen by chance between two limits.', icon: '🎲' },
    ],
    steps: [
      {
        title: 'Design the game',
        editor: 'designer',
        short: 'Start a project named GuessMyNumber, then add two labels, a number text box, a Guess button, and a New Game button.',
        body:
          'Add these parts:\n\n- A Label `HintLabel` (Text `I am thinking of a number from 1 to 100...`)\n- A TextBox `GuessBox`. In Properties check **NumbersOnly** so the phone shows a number keyboard.\n- A Button `GuessButton` (Text `Guess!`)\n- A Label `CountLabel` (Text `Guesses: 0`)\n- A Button `NewGameButton` (Text `New Game`)',
        check: 'Test now: tapping the text box on your phone opens a number keyboard.',
      },
      {
        title: 'Pick a secret number',
        editor: 'blocks',
        short: 'Make two global variables: secret starts as a random number from 1 to 100 and guesses starts at 0.',
        body:
          'Name the variables `secret` and `guesses`. Plug `random integer from 1 to 100` (Math drawer) into `secret`. Every time the app starts, it picks a new number. The player cannot see it.',
        blocks: ['initialize global secret to: random integer from 1 to 100', 'initialize global guesses to: 0'],
        newBlocks: [{ name: 'random integer from … to …', where: 'Math drawer', what: 'Picks a whole number by chance, like rolling a die.' }],
      },
      {
        title: 'Build the if (fill the blanks)',
        editor: 'blocks',
        short: 'Build an if block with three parts: too low, too high, or the player wins. Fill the two blanks.',
        body:
          'Drag an **if** block (Control drawer) into `when GuessButton.Click`. Click its small **blue gear** and drag in **else if** and **else**, so it has three parts.\n\nUse the Math compare block. It starts as `=`. Change it with its dropdown. **Fill the blanks:** the first is `<` (too low) and the second is `>` (too high).\n\nThe app checks from top to bottom and runs **only the first part that is true**.',
        blocks: [
          'when GuessButton.Click do',
          '  set global guesses to: (get global guesses) + 1',
          '  set CountLabel.Text to: join("Guesses: ", get global guesses)',
          '  if GuessBox.Text ___ get global secret',
          '    set HintLabel.Text to: "Too low! Go higher."',
          '  else if GuessBox.Text ___ get global secret',
          '    set HintLabel.Text to: "Too high! Go lower."',
          '  else',
          '    set HintLabel.Text to: "🎉 You got it!"',
        ],
        check: 'Test now: guess 1 (it should say "Too low" unless the secret is 1), then guess 100 (it should say "Too high").',
        stuck: [
          'Use the blue Math compare block for < and >. The green Logic = block cannot do < or >.',
          'No "else if" on your block? Click the blue gear in the corner of the if block and drag the pieces in.',
        ],
        newBlocks: [
          { name: 'if / else if / else', where: 'Control drawer (use the blue gear to add parts)', what: 'Runs only the first part whose test is true.' },
          { name: 'Math compare (=, <, >)', where: 'Math drawer', what: 'Compares two numbers and gives true or false.' },
        ],
      },
      {
        title: 'Start a new game (fill the blanks)',
        editor: 'blocks',
        day: 2,
        short: 'Build the New Game handler: pick a new secret, set guesses to 0, and clear the screen. Fill the two blanks.',
        body:
          'When **New Game** is tapped, the game must start again. **Fill the blanks:** `secret` gets a new random number, and `guesses` goes back to its starting value. The other blocks clear the box and update both labels.',
        blocks: [
          'when NewGameButton.Click do',
          '  set global secret to: ___',
          '  set global guesses to: ___',
          '  set CountLabel.Text to: "Guesses: 0"',
          '  set GuessBox.Text to: ""',
          '  set HintLabel.Text to: "New number! Guess from 1 to 100..."',
        ],
        check: 'Test now: play one game, tap New Game, and check that the guess count starts again at 0.',
      },
      {
        title: 'Check the input first',
        editor: 'blocks',
        short: 'Add three checks before the guess: is the box empty, is it a number, is it from 1 to 100?',
        body:
          'Tap **Guess!** with an empty box. You get an error, because the app cannot compare *nothing* to a number. Check the input **before** you compare:\n\n1. Empty? Use **is empty** (Text drawer).\n2. Not a number? Use **is number?** (Math drawer) inside **not** (Logic drawer).\n3. Below 1 or above 100? Use **or** (Logic drawer).\n\nMove your old guessing blocks into the last **else**. Drag the top block, and the blocks under it move too.',
        blocks: [
          'when GuessButton.Click do',
          '  if is empty(GuessBox.Text)',
          '    set HintLabel.Text to: "Type a number first."',
          '  else if not(is number?(GuessBox.Text))',
          '    set HintLabel.Text to: "Numbers only, please."',
          '  else if (GuessBox.Text < 1) or (GuessBox.Text > 100)',
          '    set HintLabel.Text to: "Pick a number from 1 to 100."',
          '  else',
          '    ...your guess counting and too low / too high blocks go here...',
        ],
        check: 'Test now: tap Guess! with an empty box. You see "Type a number first." and no error.',
        stuck: [
          'Still an error? The empty check must come FIRST, before any < or > block.',
          'Your guessing blocks are not running? Make sure they are inside the last else, not below the whole if block.',
        ],
        newBlocks: [
          { name: 'is empty', where: 'Text drawer', what: 'True when a text has no letters or numbers in it.' },
          { name: 'is number?', where: 'Math drawer', what: 'True when a text can be used as a number.' },
          { name: 'and / or / not', where: 'Logic drawer', what: 'Combine or flip true/false answers.' },
        ],
      },
      {
        title: 'Play-test with your partner',
        editor: 'phone',
        day: 3,
        short: 'Play the game with your partner and try guessing the middle number each time.',
        body:
          'One partner plays while the other counts guesses. Always guess the **middle** of the numbers that are left: 50, then 25 or 75, and so on. Does it help? Then do the **Remix**, export your `.aia`, and submit it.',
        frames: ['Our best game took ___ guesses.', 'Guessing the middle helps because ___.'],
      },
    ],
    remix: {
      title: 'Remix: Out of guesses',
      spec: 'Give the player only 10 guesses. If they use all 10 without winning, the label says "Out of guesses! It was N" (with the real number), and more guesses do nothing until New Game.',
      hints: [
        'You already count guesses in a variable. Compare it to 10.',
        'Use join to put the secret number into the message.',
        'Add the check near the top of the guessing part, before "too low / too high".',
      ],
    },
    challenge: {
      title: 'Bonus: Hot or cold',
      body:
        'If the guess is within 5 of the secret, also say "🔥 Super hot!". Use **and** with two comparisons (guess > secret − 5 and guess < secret + 5). Then, if the player wins in 7 guesses or fewer, show "Genius!"',
    },
    quiz: [
      {
        q: 'An if / else if / else has three parts and the first two tests are both true. What runs?',
        options: ['Only the first true part', 'Both true parts', 'The else part', 'Nothing'],
        answer: 0,
        explain: 'The app checks from the top and stops at the first true test.',
      },
      {
        q: 'The secret is 40. The player types 55 and taps Guess!. Using your blocks, what does HintLabel say?',
        options: ['"Too low! Go higher."', '"Too high! Go lower."', '"You got it!"', '"Type a number first."'],
        answer: 1,
        explain: '55 is not empty, is a number, is between 1 and 100, and is greater than 40, so "Too high".',
      },
      {
        q: 'Which test is true ONLY when the age is from 13 to 18 (including both)?',
        options: ['age ≥ 13 or age ≤ 18', 'age = 13 and age = 18', 'age ≥ 13 and age ≤ 18', 'age > 13 or age > 18'],
        answer: 2,
        explain: '"and" needs both parts true. With "or," any age at all would pass.',
      },
      {
        q: 'Why must the "is empty" check come BEFORE the < and > checks?',
        options: [
          'It makes the app faster',
          'Comparing an empty box to a number causes an error, so we stop before that happens',
          'App Inventor requires if blocks to start with text',
          'It does not matter which comes first',
        ],
        answer: 1,
        explain: 'The if checks in order. If the box is empty, it shows a message and never reaches the < block.',
      },
    ],
    reflect: [
      { q: 'Where in an app you use does the app check what you typed before it accepts it?', frame: 'In …, the app checks … before it …' },
      { q: 'Why does the order of the checks in an if block matter?', frame: 'The order matters because …' },
    ],
    checks: [
      { kind: 'block', type: 'controls_if', label: 'Uses an if block' },
      { kind: 'anyBlock', types: ['math_compare', 'logic_compare'], label: 'Compares values (<, >, =)' },
      { kind: 'block', type: 'math_random_int', label: 'Picks a random integer' },
      { kind: 'block', type: 'global_declaration', label: 'Uses global variables', min: 2 },
      { kind: 'block', type: 'text_isEmpty', label: 'Checks for an empty box' },
      { kind: 'component', type: 'TextBox', label: 'Has a TextBox for guesses' },
    ],
    teacherNotes:
      'Three periods: day 1 builds the game, day 2 adds New Game and input checking, day 3 play-tests and remixes. Students often use the Logic "=" block for numbers; it works for =, but steer them to the Math compare block for < and >. Demo the empty-box error live: it is the clearest case for validation. The input check order matters (empty → not a number → range → judge). "is number?" is math_is_a_number in the .aia. Connect back to Tap Tycoon: early finishers can add "if coins ≥ 10" to the upgrade button.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'core-loops',
    title: 'Loops & Timers',
    subtitle: 'Repeat things without repeating yourself',
    icon: '🔁',
    track: 'core',
    concepts: ['for each number loop', 'Clock timer', 'while loops', 'Counting down'],
    periods: 3,
    xp: { quiz: 50, build: 120, bonus: 50 },
    mission: 'Build a rocket countdown with a timer and a times table with a loop.',
    bigQuestion: 'When should an app repeat instantly, and when should it repeat over time?',
    talk: 'Think of something that repeats on a phone, like a timer counting down or a long list of messages. Does it repeat slowly so you can watch, or all at once? How do you know?',
    project: {
      name: 'Rocket Countdown',
      description:
        'A launch control app: press Launch and a timer counts down from 10 to liftoff. A second button builds a full times table using a loop.',
    },
    objectives: [
      'Use a Clock component as a repeating event (a "timer loop")',
      'Turn a timer on and off with TimerEnabled and change its speed with TimerInterval',
      'Use "for each number from ... to ... by" to repeat blocks a set number of times',
      'Explain when to use a timer or a loop, and why some loops freeze the app',
    ],
    intro:
      'Computers are good at repeating. App Inventor has two ways to repeat. A **loop** repeats blocks *instantly*, like printing a times table. A **Clock timer** repeats *over time*, like a countdown that changes once every second. Today your company builds a launch control app that uses both.',
    vocab: [
      { term: 'Loop', def: 'Blocks that repeat. Each repeat is called an iteration.', icon: '🔁' },
      { term: 'Clock', def: 'A non-visible component that fires a Timer event over and over.', icon: '⏰' },
      { term: 'TimerInterval', def: 'How many milliseconds between Timer events. 1000 ms = 1 second.', icon: '⌛' },
      { term: 'Infinite loop', def: 'A loop that never stops. It freezes the app.', icon: '🥶' },
    ],
    steps: [
      {
        title: 'Design mission control',
        editor: 'designer',
        short: 'Start a project named RocketCountdown, then add two labels, two buttons, and a Clock that is turned off.',
        body:
          'Add these parts:\n\n- A Label `CountLabel` (FontSize `60`, Text `10`)\n- A Button `LaunchButton` (Text `🚀 Launch`)\n- A Button `TableButton` (Text `Show 7 times table`)\n- A Label `TableLabel` (Text empty)\n- **Sensors → Clock**. In its properties, uncheck **TimerEnabled** so it does not start right away. Set **TimerInterval** to `1000`.',
        stuck: ['The Clock is in the Sensors drawer. It shows up under the phone screen because it has nothing to show.'],
        newBlocks: [
          { name: 'Clock', where: 'Palette → Sensors', what: 'Runs its Timer event again and again, every TimerInterval milliseconds.' },
        ],
      },
      {
        title: 'Start the countdown',
        editor: 'blocks',
        short: 'Make a variable named count that starts at 10, then make the Launch button turn the Clock on.',
        body:
          'Make a global variable `count` that starts at `10`. When Launch is clicked, set `count` back to 10 and show it. Then **turn the Clock on**: set `Clock1.TimerEnabled` to true.\n\nThe Clock does nothing until a block turns it on.',
        blocks: [
          'initialize global count to: 10',
          'when LaunchButton.Click do',
          '  set global count to: 10',
          '  set CountLabel.Text to: get global count',
          '  set Clock1.TimerEnabled to: true',
        ],
      },
      {
        title: 'The timer loop (fill the blanks)',
        editor: 'blocks',
        short: 'Build the Timer handler: take 1 away from count each second and stop the Clock at 0. Fill the two blanks.',
        body:
          '`when Clock1.Timer` runs **every 1000 milliseconds** while the timer is on. Each time, subtract 1. When the count reaches 0, show liftoff and **turn the timer off**.\n\n**Fill the blanks:** the first blank is the number where the countdown ends. The second blank turns the timer off (Logic drawer).',
        blocks: [
          'when Clock1.Timer do',
          '  set global count to: (get global count) - 1',
          '  if get global count ≤ ___',
          '    set CountLabel.Text to: "LIFTOFF! 🚀"',
          '    set Clock1.TimerEnabled to: ___',
          '  else',
          '    set CountLabel.Text to: get global count',
        ],
        check: 'Test now: tap Launch. The label counts 9, 8, 7... once per second, then shows LIFTOFF! and stops.',
        stuck: [
          'It keeps counting into negative numbers? The timer was never turned off. Check the second blank is false.',
          'Nothing happens? Look in the Designer: TimerInterval should be 1000, and Launch must set TimerEnabled to true.',
        ],
      },
      {
        title: 'Abort button (words only)',
        editor: 'blocks',
        short: 'Add an Abort button with no picture: it stops the Clock and shows Mission aborted.',
        body:
          'Add a Button `AbortButton` (Text `Abort`). When it is clicked, **turn the Clock off** and set CountLabel to `Mission aborted`.\n\nA timer keeps running until a block turns it off.',
        check: 'Test now: tap Launch, then Abort at 5. The numbers stop and the label says Mission aborted.',
        stuck: ['You already used the block that turns the Clock off. Find it in your Timer handler.'],
      },
      {
        title: 'A for loop: the times table',
        editor: 'blocks',
        day: 2,
        short: 'Build a for each number loop that adds one line of the 7 times table to the label, 10 times.',
        body:
          'Now repeat *instantly*. Drag out **for each number from 1 to 5 by 1** (Control drawer) and change `to` to `10`. The loop gives you a variable called `number`: 1, then 2, up to 10.\n\nThe label starts empty. Each time around, the loop **adds one line**. The text `\\n` means "new line."\n\nThis **join** needs 6 pieces. Click its **blue gear** and drag in more `string` pieces.',
        blocks: [
          'when TableButton.Click do',
          '  set TableLabel.Text to: ""',
          '  for each number from 1 to 10 by 1',
          '    set TableLabel.Text to: join(TableLabel.Text, "7 × ", get number, " = ", 7 × get number, "\\n")',
        ],
        check: 'Test now: tap the table button. You see 10 lines, from 7 × 1 = 7 to 7 × 10 = 70.',
        stuck: [
          'Only 2 slots on join? Click the blue gear on the join block and drag "string" pieces in until there are 6.',
          'You see "\\n" on the screen? Type a backslash and the letter n inside the text block, with nothing else.',
          'You only see one line? The first piece of join must be TableLabel.Text, so each line is added to the old text.',
        ],
        newBlocks: [
          { name: 'for each number from … to … by', where: 'Control drawer', what: 'Repeats the blocks inside once for each number.' },
          { name: 'join with more slots', where: 'Text drawer → blue gear', what: 'Drag "string" into the gear box to add more pieces.' },
        ],
      },
      {
        title: 'Timer or loop?',
        short: 'Explain to your partner why the countdown needs a Clock and the times table needs a loop.',
        body:
          '- A for loop finishes all 10 steps in less than a second. You would only see the last number, so the countdown needs a Clock.\n- App Inventor also has a **while** loop. It repeats as long as a test is true.\n- If the test never becomes false, the app **freezes**. That is an *infinite loop*.\n\nUse a Clock for anything that waits. Use loops for quick calculations.',
        frames: ['We used a Clock for the countdown because ___.', 'A for loop is better for ___ because ___.'],
      },
      {
        title: 'Test, remix, submit',
        editor: 'phone',
        day: 3,
        short: 'Change TimerInterval to 500 and launch the rocket, then finish the Remix and submit.',
        body:
          'Launch the rocket first. Then set **TimerInterval** to `500` in the Designer and launch again. A smaller interval means less time between Timer events. Then do the **Remix**, export your `.aia`, and submit it.',
        check: 'Test now: with 500, the countdown goes twice as fast.',
      },
    ],
    remix: {
      title: 'Remix: Stopwatch',
      spec: 'Add a stopwatch to the app: a Start button, a Stop button, and a label that counts UP by 1 every second (0, 1, 2, 3...). Start begins from 0. Stop freezes the number.',
      hints: [
        'You need a second Clock and a new variable that starts at 0.',
        'The new Timer handler adds 1 instead of taking 1 away.',
        'Start turns the new Clock on. Stop turns it off.',
      ],
    },
    challenge: {
      title: 'Bonus: Mission customization',
      body:
        'Add a TextBox where the user picks which times table to show, and use it in your loop instead of 7. Then make the end exciting: in the last 3 seconds, change the label **TextColor** to red and make its **FontSize** bigger.',
    },
    quiz: [
      {
        q: 'A Clock has TimerInterval = 500. How often does Clock1.Timer run?',
        options: ['Every 500 seconds', 'Every half second', 'Only once', '500 times total'],
        answer: 1,
        explain: 'TimerInterval is in milliseconds. 500 ms = 0.5 seconds.',
      },
      {
        q: 'Your countdown keeps going: -1, -2, -3... What did you forget?',
        options: [
          'To set Clock1.TimerEnabled to false when it reaches 0',
          'To add another Button',
          'To make count a text variable',
          'To use a for loop',
        ],
        answer: 0,
        explain: 'A timer repeats until you turn it off.',
      },
      {
        q: 'Label1.Text starts as "". The blocks are: for each number from 1 to 3 by 1 → set Label1.Text to join(Label1.Text, get number). What does the label show after the loop?',
        options: ['"3"', '"123"', '"321"', '"6"'],
        answer: 1,
        explain: 'Each time around, the new number is added to the end: "1", then "12", then "123".',
      },
      {
        q: 'Why is a while loop whose test is always true dangerous?',
        options: ['It deletes your variables', 'It never stops, so the app freezes', 'It runs only once', 'It changes the TimerInterval'],
        answer: 1,
        explain: 'That is an infinite loop. The app is stuck repeating and cannot respond to the user.',
      },
    ],
    reflect: [
      { q: 'Where does something repeat on a timer, in an app you use?', frame: 'In …, a timer repeats … every …' },
      { q: 'Why would a for loop not work for the countdown?', frame: 'A for loop would not work because …' },
    ],
    checks: [
      { kind: 'component', type: 'Clock', label: 'Has a Clock component' },
      { kind: 'event', component: 'Clock', event: 'Timer', label: 'Uses the Clock.Timer event' },
      { kind: 'block', type: 'controls_forRange', label: 'Uses a "for each number" loop' },
      { kind: 'block', type: 'controls_if', label: 'Uses an if to stop the countdown' },
      { kind: 'block', type: 'global_declaration', label: 'Uses a global variable' },
    ],
    teacherNotes:
      'Emphasize the two kinds of repetition: loops run instantly, timers run over time. Students will try a while loop for the countdown; let a few try it and watch the Companion hang (Connect → Reset Connection recovers it). The join gear is new here; demo it once on the projector. If a student gets a literal \\n, they typed extra characters. The Abort step is words only on purpose; it mirrors the Timer handler. Clock.TimerAlwaysFires keeps timers running in the background; leave it at the default.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'core-lists',
    title: 'Lists',
    subtitle: 'Store many things in one variable',
    icon: '📋',
    track: 'core',
    concepts: ['Lists', 'Index', 'Random item', 'for each item', 'ListView'],
    periods: 3,
    xp: { quiz: 50, build: 120, bonus: 50 },
    mission: 'Build a Decision Maker that stores options in a list and picks one.',
    bigQuestion: 'How can one variable hold many things at once?',
    talk: 'Many apps show lists: messages, photos, songs, contacts. Pick one app you use. What list does it keep, and what can you do to that list?',
    project: {
      name: 'Decision Maker',
      description:
        'Can\'t decide where to eat or what to play? Type in your options, see them listed, and let the app pick one at random.',
    },
    objectives: [
      'Make a list with "make a list" and store it in a variable',
      'Add items, count items, and pick a random item',
      'Loop through every item, knowing that list positions (indexes) start at 1',
      'Show a list on screen with a ListView and arrange parts side by side',
    ],
    intro:
      'A variable holds one thing. A playlist, a leaderboard, or a to-do list needs more. A **list** holds many values in order, inside one variable. Your messages, photos, and contacts are all lists. Today your company builds a Decision Maker that stores options in a list and picks one.',
    vocab: [
      { term: 'List', def: 'An ordered group of values stored in one variable.', icon: '📋' },
      { term: 'Item', def: 'One value inside a list.', icon: '🔹' },
      { term: 'Index', def: 'The position of an item. In App Inventor the first item is index 1.', icon: '🔢' },
      { term: 'ListView', def: 'A component that shows a list on the screen as rows.', icon: '📱' },
    ],
    steps: [
      {
        title: 'Design the app',
        editor: 'designer',
        short: 'Start a project named DecisionMaker, then put a text box and an Add button side by side in a HorizontalArrangement.',
        body:
          '**Your choice:** what will your app decide? Food, games, songs, chores...\n\nAdd a **HorizontalArrangement** (Layout drawer) with Width **Fill parent**. Put a TextBox `OptionBox` and a Button `AddButton` (Text `Add`) inside it. Below it add:\n\n- A Button `DecideButton` (Text `🎲 Decide for me!`)\n- A Label `ResultLabel` (FontSize `24`) and a Label `CountLabel`\n- A **ListView** `OptionsView` (User Interface drawer)\n- A Button `ClearButton` (Text `Clear all`)',
        check: 'Test now: the text box and the Add button sit next to each other in one row.',
        stuck: ['To put parts inside an arrangement, drop them onto the arrangement box itself, not below it.'],
        newBlocks: [
          { name: 'HorizontalArrangement', where: 'Palette → Layout', what: 'Puts the parts inside it side by side in a row.' },
          { name: 'VerticalArrangement', where: 'Palette → Layout', what: 'Stacks the parts inside it from top to bottom.' },
          { name: 'ListView', where: 'Palette → User Interface', what: 'Shows a list on the screen, one item per row.' },
        ],
      },
      {
        title: 'Make a list variable',
        editor: 'blocks',
        short: 'Make a global variable named options and fill it with a list of two or three choices.',
        body:
          'Make `initialize global options to` and plug in **make a list** from the **Lists** drawer. Click its blue gear to add slots. Add two or three starter options of your own, so the app works right away for your customers.',
        blocks: ['initialize global options to: make a list("Pizza", "Tacos", "Sushi")'],
        newBlocks: [{ name: 'make a list', where: 'Lists drawer (blue gear adds slots)', what: 'Builds a list from the pieces you plug in.' }],
      },
      {
        title: 'Show the list',
        editor: 'blocks',
        short: 'Build a Screen1.Initialize handler that shows the list in the ListView and counts the items.',
        body:
          'When the app opens, set the **Elements** of the ListView to your list. The ListView shows one row for each item.\n\n**length of list** tells how many items there are. Use **join** to show that number with the word `options`.',
        blocks: [
          'when Screen1.Initialize do',
          '  set OptionsView.Elements to: get global options',
          '  set CountLabel.Text to: join(length of list(get global options), " options")',
        ],
        check: 'Test now: refresh the Companion. Your starter options appear as rows, and the label says "3 options".',
        stuck: ['Elements needs a list. If you plug in a text block instead, the app shows an error.'],
        newBlocks: [{ name: 'length of list', where: 'Lists drawer', what: 'Tells how many items are in a list.' }],
      },
      {
        title: 'Add items (fill the blanks)',
        editor: 'blocks',
        short: 'Build the Add handler: if the box is not empty, add its text to the list. Fill the two blanks.',
        body:
          'Use **add items to list**. Add the option only if the TextBox is **not empty**, as you learned in Conditionals. **Fill the blanks:** the first is the list to add to. The second is the text the user typed.\n\nThen clear the box and show the list again. Use the **same two blocks** from Screen1.Initialize. Build those two lines yourself.',
        blocks: [
          'when AddButton.Click do',
          '  if not(is empty(OptionBox.Text))',
          '    add items to list: ___',
          '      item: ___',
          '    set OptionBox.Text to: ""',
          '    ...the same two "show the list" blocks from Screen1.Initialize...',
        ],
        check: 'Test now: type an option and tap Add. It appears as a new row and the count goes up by 1.',
        stuck: ['Your new item does not show? You changed the list but forgot to set OptionsView.Elements again.'],
        newBlocks: [{ name: 'add items to list', where: 'Lists drawer', what: 'Puts a new item at the end of a list.' }],
      },
      {
        title: 'Pick one at random (fill the blank)',
        editor: 'blocks',
        day: 2,
        short: 'Build the Decide handler: show a random item, but check first that the list is not empty. Fill the blank.',
        body:
          '**pick a random item** gives back one item chosen by chance. If the list is empty, it causes an error. So check the length first. **Fill the blank** with the number that means "no items".',
        blocks: [
          'when DecideButton.Click do',
          '  if length of list(get global options) = ___',
          '    set ResultLabel.Text to: "Add some options first!"',
          '  else',
          '    set ResultLabel.Text to: join("👉 ", pick a random item(get global options))',
        ],
        check: 'Test now: tap Decide a few times. A different option can show each time.',
        newBlocks: [{ name: 'pick a random item', where: 'Lists drawer', what: 'Gives back one item chosen by chance.' }],
      },
      {
        title: 'Loop through the list',
        editor: 'blocks',
        short: 'Build the Clear handler: use a for each item loop to show every item, then empty the list.',
        body:
          '**for each item in list** runs its blocks once for every item. Here it adds each item to the label, so the user sees what is removed. Then **create empty list** empties the list, and you show it again.\n\nAlso try **select list item** with index `1`. Which option do you get?',
        blocks: [
          'when ClearButton.Click do',
          '  set ResultLabel.Text to: "Removed: "',
          '  for each item in list: get global options',
          '    set ResultLabel.Text to: join(ResultLabel.Text, get item, " ")',
          '  set global options to: create empty list',
          '  set OptionsView.Elements to: get global options',
          '  set CountLabel.Text to: "0 options"',
        ],
        check: 'Test now: tap Clear all. The label lists every removed option, and the ListView is empty.',
        stuck: ['Index 0 does not work in App Inventor. The first item is index 1.'],
        newBlocks: [
          { name: 'for each item in list', where: 'Control drawer', what: 'Repeats once for every item, and gives you that item.' },
          { name: 'select list item', where: 'Lists drawer', what: 'Gets the item at a position. The first position is 1.' },
        ],
      },
      {
        title: 'Undo button (words only)',
        editor: 'blocks',
        short: 'Add an Undo button with no picture: it removes the last item if the list is not empty.',
        body:
          'Add a Button `UndoButton`. When it is clicked, **if the list is not empty**, remove the **last** item and show the list again. The index of the last item is the same as the length of the list.',
        check: 'Test now: add two options, then tap Undo. Only the newest one disappears.',
        stuck: ['Use "remove list item" from the Lists drawer. Plug "length of list" into its index.'],
        newBlocks: [{ name: 'remove list item', where: 'Lists drawer', what: 'Takes out the item at a position.' }],
      },
      {
        title: 'Test, remix, submit',
        editor: 'phone',
        day: 3,
        short: 'Test every button, including Decide with an empty list, then finish the Remix and submit.',
        body:
          'Add your own options and let the app decide. Tap Decide with an empty list to test your check. Then do the **Remix**, export your `.aia`, and submit it.',
      },
    ],
    remix: {
      title: 'Remix: Numbered list',
      spec: 'Add a "Show numbered" button. When it is tapped, ResultLabel shows every option on its own line with a number in front: "1. Pizza", "2. Tacos", and so on.',
      hints: [
        'Use for each item in list, like the Clear button does.',
        'You need a counter variable that starts at 0 and goes up by 1 inside the loop.',
        'Use join with "\\n" at the end to start a new line, like the times table.',
      ],
    },
    challenge: {
      title: 'Bonus: Tap to remove',
      body:
        'Use `when OptionsView.AfterPicking` (it runs when a row is tapped) and **remove list item** with index `OptionsView.SelectionIndex` (the number of the row that was tapped), so tapping an option deletes it.',
    },
    quiz: [
      {
        q: 'A list is ("red", "green", "blue"). What does "select list item, index 2" give you?',
        options: ['"red"', '"green"', '"blue"', 'An error'],
        answer: 1,
        explain: 'App Inventor counts list positions starting at 1, so index 2 is the second item.',
      },
      {
        q: 'options is ("a", "b"). The app runs: add items to list options item "c", then sets Label1.Text to select list item(options, index: length of list(options)). What does the label show?',
        options: ['"a"', '"b"', '"c"', '3'],
        answer: 2,
        explain: 'After adding, the list has 3 items, so length is 3, and item 3 is "c".',
      },
      {
        q: 'Why check the length before using "pick a random item"?',
        options: [
          'Picking from an empty list causes an error',
          'It makes the pick more random',
          'Lists must have exactly 3 items',
          'It is not needed',
        ],
        answer: 0,
        explain: 'You cannot pick an item from a list that has no items.',
      },
      {
        q: 'A list has 5 items. How many times does "for each item in list" run its blocks?',
        options: ['1', '4', '5', '6'],
        answer: 2,
        explain: 'Once for every item in the list.',
      },
    ],
    reflect: [
      { q: 'Where is there a list that you add to or remove from, in an app you use?', frame: 'In …, the list of … changes when I …' },
      { q: 'Why must you set the ListView Elements again after the list changes?', frame: 'I must set Elements again because …' },
    ],
    checks: [
      { kind: 'anyBlock', types: ['lists_create_with'], label: 'Makes a list' },
      { kind: 'block', type: 'lists_add_items', label: 'Adds items to a list' },
      { kind: 'anyBlock', types: ['lists_pick_random_item', 'lists_select_item'], label: 'Picks or selects an item' },
      { kind: 'block', type: 'lists_length', label: 'Uses length of list' },
      { kind: 'block', type: 'controls_forEach', label: 'Loops with "for each item in list"' },
      { kind: 'component', type: 'ListView', label: 'Shows the list with a ListView' },
    ],
    teacherNotes:
      'HorizontalArrangement and Fill parent are taught here for everyone (they were only in the optional Design Studio before). One-based indexing trips up students who later learn Python or JavaScript; name it explicitly. Both "make a list" and "create empty list" are stored as lists_create_with in the .aia file. The repeated "show the list" blocks are intentional duplication; point at them and promise the fix in Procedures. The Undo step is words only; it combines the empty-check pattern with a new block.',
  },

  // ---------------------------------------------------------------------------
  {
    id: 'core-procedures',
    title: 'Procedures',
    subtitle: 'Write it once, use it everywhere',
    icon: '🧩',
    track: 'core',
    concepts: ['Procedures', 'Parameters', 'Return values', 'DRY code'],
    periods: 3,
    xp: { quiz: 50, build: 120, bonus: 50 },
    mission: 'Build a Tip Splitter where three buttons share one procedure.',
    bigQuestion: 'Why build a block once instead of copying it many times?',
    talk: 'Imagine you copied the same ten blocks into five buttons. Then you find a mistake. What do you have to do now? How could you avoid that work?',
    project: {
      name: 'Tip Splitter',
      description:
        'Enter a restaurant bill and how many people are paying. Tap 15%, 18%, or 20% to see the tip, total, and what each person owes.',
    },
    objectives: [
      'Define a procedure with "to procedure do" and call it from several events',
      'Give a procedure parameters so it can work with different values',
      'Write a "to procedure result" that calculates and returns a value',
      'Use a local variable, format numbers as money, and explain DRY (Don\'t Repeat Yourself)',
    ],
    intro:
      'In your Decision Maker, the same "show the list" blocks appear three times. One change means three fixes. A **procedure** is your own block. You build it once and use it many times. Programmers call this **DRY: Don\'t Repeat Yourself.** Today your company builds a Tip Splitter.',
    vocab: [
      { term: 'Procedure', def: 'A named group of blocks that you define once and call (use) many times.', icon: '🧩' },
      { term: 'Call', def: 'To run a procedure from somewhere else in your code.', icon: '📞' },
      { term: 'Parameter', def: 'An input to a procedure, like the tip percent, so it works with different values.', icon: '📥' },
      { term: 'Return value', def: 'The answer a "procedure result" sends back to where it was called.', icon: '📤' },
      { term: 'Local variable', def: 'A variable that exists only inside one block.', icon: '📝' },
    ],
    steps: [
      {
        title: 'Design the calculator',
        editor: 'designer',
        short: 'Start a project named TipSplitter, then add two number boxes, three tip buttons in a row, and three labels.',
        body:
          'Add these parts:\n\n- TextBox `BillBox` (Hint `Bill amount`, **NumbersOnly** checked)\n- TextBox `PeopleBox` (Hint `Number of people`, **NumbersOnly** checked, Text `1`)\n- A **HorizontalArrangement** with three Buttons: `Tip15Button`, `Tip18Button`, `Tip20Button` (Text `15%`, `18%`, `20%`)\n- Labels `TipLabel`, `TotalLabel`, `EachLabel`',
        check: 'Test now: the three tip buttons sit side by side in one row.',
      },
      {
        title: 'The long way (try it first!)',
        editor: 'blocks',
        short: 'Build only the 15% button the long way, so you can see the problem with copying.',
        body:
          'These blocks do the tip math three times. Now think about copying them for 18% and 20%, and changing three numbers each time. If you find a mistake later, you must fix it in three places. That is why programmers use procedures.',
        blocks: [
          'when Tip15Button.Click do',
          '  set TipLabel.Text to: join("Tip: $", BillBox.Text × 0.15)',
          '  set TotalLabel.Text to: join("Total: $", BillBox.Text + BillBox.Text × 0.15)',
          '  set EachLabel.Text to: join("Each: $", (BillBox.Text + BillBox.Text × 0.15) / PeopleBox.Text)',
        ],
        check: 'Test now: bill 40, people 4, tap 15%. Tip shows 6, Total 46, Each 11.5.',
      },
      {
        title: 'Return a value (fill the blank)',
        editor: 'blocks',
        day: 2,
        short: 'Build a procedure named calcTip that takes a bill and a percent and gives back the tip. Fill the blank.',
        body:
          'Delete those blocks. Open the **Procedures** drawer and drag out **to procedure result**. Rename it `calcTip`. Click its blue gear and add two inputs (**parameters**): `bill` and `percent`. It **returns** the tip.\n\nBuild the math in this order. First multiply `bill × percent`. Then put that whole block into the left side of a `/` block, with `100` on the right. **Fill the blank** with the second parameter.',
        blocks: ['to calcTip(bill, percent) result', '  (get bill × ___) / 100'],
        stuck: [
          'Cannot find "get bill"? Hover your mouse over the word bill on the procedure block.',
          'Wrong answer? Make sure the × block is INSIDE the left side of the / block.',
        ],
        newBlocks: [
          { name: 'to procedure result', where: 'Procedures drawer', what: 'Makes your own block that gives back an answer.' },
          { name: 'parameters', where: 'blue gear on the procedure block', what: 'Inputs your block needs, like bill and percent.' },
        ],
      },
      {
        title: 'A procedure that does something',
        editor: 'blocks',
        short: 'Build a procedure named showResults that works out the tip once and shows tip, total, and each share.',
        body:
          'Drag out **to procedure do**, name it `showResults`, and give it one parameter, `percent`.\n\nInside it, use **initialize local name to … in** (Variables drawer). A **local variable** exists only inside this block. Name it `tip` and set it to `call calcTip`. Put the three label blocks in its **in** section.\n\n**format as decimal** (Math drawer) shows a number with 2 places after the dot, like money.',
        blocks: [
          'to showResults(percent) do',
          '  initialize local tip to: call calcTip(BillBox.Text, get percent)',
          '  in:',
          '    set TipLabel.Text to: join("Tip: $", format as decimal(get tip, 2))',
          '    set TotalLabel.Text to: join("Total: $", format as decimal(BillBox.Text + get tip, 2))',
          '    set EachLabel.Text to: join("Each: $", format as decimal((BillBox.Text + get tip) / PeopleBox.Text, 2))',
        ],
        stuck: [
          'Use "initialize local … in" (the one with an "in" section for blocks), not the one that plugs into a socket.',
          '"get tip" only works inside the "in" section. Outside it, the local variable does not exist.',
        ],
        newBlocks: [
          { name: 'initialize local … in', where: 'Variables drawer', what: 'A variable that only exists inside its "in" section.' },
          { name: 'format as decimal', where: 'Math drawer', what: 'Shows a number with a set number of decimal places, like 6.00.' },
          { name: 'to procedure do', where: 'Procedures drawer', what: 'Makes your own block that does a job.' },
        ],
      },
      {
        title: 'Call it from every button',
        editor: 'blocks',
        short: 'Build a Click handler with one block for each tip button: call showResults with its own percent.',
        body:
          'Find `call showResults` at the bottom of the Procedures drawer. The 15% button is shown. Build the **18% and 20%** buttons yourself, with no picture. Each button sends a different number to the same procedure.',
        blocks: ['when Tip15Button.Click do', '  call showResults(percent: 15)'],
        check: 'Test now: bill 40, people 4, tap 20%. You see Tip: $8.00, Total: $48.00, Each: $12.00.',
        stuck: ['Do not see call showResults? Make sure your "to showResults" block has no red error mark.'],
      },
      {
        title: 'Fix it in one place',
        editor: 'blocks',
        day: 3,
        short: 'Add one if block inside showResults that shows a message when a box is empty.',
        body:
          'Tap a tip button with an empty bill box. You get an error. Fix it **in one place**: inside `showResults`, put everything in an **if**. If `BillBox` is empty, or `PeopleBox` is empty, or `PeopleBox.Text ≤ 0`, show `Fill in both boxes` in TipLabel. Otherwise, do the math. All three buttons get the fix at once.',
        blocks: [
          'to showResults(percent) do',
          '  if is empty(BillBox.Text) or is empty(PeopleBox.Text) or ___',
          '    set TipLabel.Text to: "Fill in both boxes"',
          '  else',
          '    ...your initialize local tip block goes here...',
        ],
        check: 'Test now: empty bill box, tap 18%. You see "Fill in both boxes" and no error.',
        stuck: ['The or block needs 3 slots here. Click its blue gear to add one.'],
      },
      {
        title: 'Remix and submit',
        short: 'Finish the Remix, then export your project and submit it.',
        body:
          'Do the **Remix** below. Then export your `.aia` and upload it in Ship it.',
      },
    ],
    remix: {
      title: 'Remix: Your own procedure',
      spec: 'Write a new procedure result called perPerson with two parameters, total and people. It gives back total divided by people. Use it inside showResults instead of the long math for EachLabel.',
      hints: [
        'Copy the shape of calcTip: "to procedure result", then the blue gear for parameters.',
        'Call it with call perPerson, plugging in the total and PeopleBox.Text.',
        'Test with bill 40, 4 people, 20%: Each should still be $12.00.',
      ],
    },
    challenge: {
      title: 'Bonus: Custom tip & clean-up',
      body:
        'Add a TextBox for a custom tip percent and a fourth button that calls `showResults` with it. No new math needed! Then open an earlier project (Decision Maker, or any project with repeated blocks) and replace the repeated blocks with a procedure.',
    },
    quiz: [
      {
        q: 'Bill is 100 and people is 2. The user taps Tip18Button, which calls showResults(18). What does EachLabel show?',
        options: ['Each: $50.00', 'Each: $59.00', 'Each: $118.00', 'Each: $9.00'],
        answer: 1,
        explain: 'Tip = 100 × 18 / 100 = 18. Total = 118. Each = 118 / 2 = 59.00.',
      },
      {
        q: 'What is the difference between "to procedure do" and "to procedure result"?',
        options: ['There is no difference', '"result" sends back a value; "do" just runs blocks', '"do" can only be used once', '"result" cannot have parameters'],
        answer: 1,
        explain: 'A result procedure plugs into a socket like a math block, because it gives back an answer.',
      },
      {
        q: 'In "call showResults(percent: 18)," what is 18?',
        options: ['The name of the procedure', 'A global variable', 'The value given to the percent parameter', 'The return value'],
        answer: 2,
        explain: 'Parameters let the same procedure work with different values each time it is called.',
      },
      {
        q: 'You find a math mistake. Your app calls showResults from 4 buttons. How many places do you need to fix?',
        options: ['4', '1', '5', 'None; it fixes itself'],
        answer: 1,
        explain: 'That is DRY: the math lives in one procedure, so one fix updates every button.',
      },
    ],
    reflect: [
      { q: 'Where would one shared procedure save you work outside this lesson, in an older app of yours?', frame: 'A procedure would help in … because …' },
      { q: 'Why is a mistake easier to fix when the math is in one procedure?', frame: 'It is easier to fix because …' },
    ],
    checks: [
      { kind: 'block', type: 'procedures_defreturn', label: 'Defines a procedure that returns a result' },
      { kind: 'block', type: 'procedures_defnoreturn', label: 'Defines a "to procedure do"' },
      { kind: 'anyBlock', types: ['procedures_callnoreturn', 'procedures_callreturn'], label: 'Calls a procedure' },
      { kind: 'block', type: 'procedures_callnoreturn', label: 'Calls a procedure from 3 places', min: 3 },
      { kind: 'block', type: 'math_multiply', label: 'Uses multiplication' },
    ],
    teacherNotes:
      'Have students build the long version first; the pain is the lesson. "Inputs" is fine vocabulary for parameters at this level. Local variables and format as decimal are taught here for everyone (format as decimal was only in Unit Converter before). The local variable is stored as local_declaration_statement and is not required by the checker. Percent math (× percent ÷ 100) is a good moment to connect to 7th-grade percent work. This is the last trunk lesson before the studio branch; make sure every company can read and write procedures, which all three capstones require.',
  },
]
