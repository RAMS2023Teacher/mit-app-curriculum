import type { Lesson } from '../types'

// Every studio path converges here: polish, build, test with a customer, and pitch to investors.

export const LAUNCH_LESSONS: Lesson[] = [
  {
    id: 'launch-day',
    title: 'Pitch Day',
    subtitle: 'Polish, test with a customer, and pitch to investors',
    icon: '🚀',
    track: 'launch',
    concepts: ['App identity', 'Building an APK', 'Testing with customers', 'Pitching to investors', 'Reflection'],
    periods: 3,
    xp: { quiz: 50, build: 200, bonus: 100 },
    mission: 'Polish your app, test it with a customer, and pitch it to investors.',
    bigQuestion: 'What makes an investor believe in your company?',
    talk: 'Imagine you have $1,000 to invest in a new app. What would you want to see before you say yes?',
    project: {
      name: 'Your Pitch Day Build',
      description:
        'Your capstone app with a real name, icon and version number, tested by someone from your market and pitched to investors.',
    },
    objectives: [
      'Set the app identity: AppName, Icon, Title and VersionName',
      'Build an installable Android .apk',
      'Test with a customer from your market and fix what they find',
      'Pitch your customer, solution, proof and ask to investors',
    ],
    intro:
      'Real companies do not only build apps. They ask **investors** to believe in them. Your company polishes its app, builds a file people can install, and tests it with a real customer. Then you **pitch** to the class and the lead Shark, your teacher.',
    vocab: [
      { term: 'Market', def: 'The group of people your company builds for.', icon: '🎯' },
      { term: 'Investor', def: 'Someone who gives a company money because they believe it will succeed.', icon: '💰' },
      { term: 'Pitch', def: 'A short talk that shows investors why your company is worth funding.', icon: '🎤' },
      { term: 'The ask', def: 'The part of a pitch that says how you would use the money.', icon: '🙋' },
      { term: 'APK', def: 'The file you install to put an app on an Android phone.', icon: '📦' },
    ],
    steps: [
      {
        title: 'Give your app an identity',
        editor: 'designer',
        short: 'Set the `AppName`, `Icon`, `Title` and `VersionName` of `Screen1` so your app looks like a real product.',
        body:
          'Investors notice a product that looks finished. Open your capstone and select `Screen1`. Some of these properties are under **Project Properties**, the gear button.\n\n- `AppName`: the name under the icon, 12 letters or fewer\n- `Icon`: a square PNG of your logo (512×512 works well)\n- `Title`: the text at the top of the screen\n- `VersionName` `1.0` and `VersionCode` `1`',
        check: 'Test now: the title at the top of the app on your phone shows your new Title.',
        newBlocks: [
          { name: 'Icon', where: 'Screen1 → Icon (Project Properties)', what: 'The picture people tap to open your app.' },
          { name: 'VersionName', where: 'Screen1 → VersionName (Project Properties)', what: 'The version label, like 1.0.' },
        ],
        stuck: [
          'Cannot find AppName or Icon? Click the gear (Project Properties) button above the Properties panel.',
          'Icon looks stretched? Use a square picture.',
        ],
      },
      {
        title: 'Final polish checklist',
        editor: 'designer',
        short: 'Check names, leftover text, text size and buttons with your team. Then clean up your blocks.',
        body:
          'Go through this checklist as a team:\n\n- Every component has a clear name (no `Button7`).\n- No leftover text like "Text for Label1".\n- Text is big enough and easy to read.\n- Every button does something, or is removed.\n- In Blocks, right-click the workspace and choose **Clean up Blocks**.\n- Fix every warning and error counted at the bottom left.',
        check: 'Done when the warning and error counters at the bottom left of Blocks both show 0.',
      },
      {
        title: 'Build the .apk',
        editor: 'phone',
        short: 'Choose **Build → Android App (.apk)** and install your app on an Android phone.',
        body:
          '1. Choose **Build → Android App (.apk)**.\n2. Wait for the progress bar. Big pictures and sounds make it slower.\n3. Scan the QR code with an Android phone, or click **Download .apk**.\n\nThe phone may ask to allow installs from unknown sources. On a school device, ask your teacher first. If you have an iPhone or installs are blocked, demo with the Companion. That is fine.',
        check: 'Test now: the app opens from its own icon on an Android phone, or still runs in the Companion.',
      },
      {
        title: 'Test with a real customer',
        day: 2,
        short: 'Find someone from your target market who has never seen your app. Watch them use it and take notes.',
        body:
          'Investors ask for **proof** that real customers want your app. Find a tester from your **market** who has never seen it. Give them ONE sentence of instructions. Then watch quietly and write down what they do and say. Fix at least one problem, change `VersionName` to `1.1`, and build again. Keep one quote from your tester for your pitch.',
        check: 'Done when you have test notes, one quote from your tester, and version 1.1 built.',
        frames: [
          'They got stuck when ___.',
          'They tried to ___, but the app ___.',
          'They smiled when ___.',
          'Our tester said: "___".',
          'In version 1.1 we fixed ___.',
        ],
        stuck: [
          'Nobody from your market at school? Test at home with a family member or neighbor who fits.',
          'Tester asks for help? Wait and watch first. Where they get stuck is what you need to fix.',
        ],
      },
      {
        title: 'Prepare your pitch',
        short: 'Write your pitch in four parts: customer and problem, solution with demo, proof, and the ask. Practice it twice.',
        body:
          'A pitch has four parts:\n\n1. **Customer**: who your market is and what problem they have\n2. **Solution**: your app, shown in a live demo\n3. **Proof**: what your tester said and did\n4. **The ask**: how you would use the investment\n\nChoose how to pitch: **live** (60 seconds), a **recorded video**, or a **written pitch** plus a demo. Every partner has a part. Keep a screen recording as a backup demo.',
        frames: [
          'Our customers are ___. Their problem is ___.',
          'Our app, ___, solves this by ___. Watch: ___.',
          'We tested it with ___. They said "___".',
          'With your investment we would ___.',
          'The hardest part to build was ___. We solved it by ___.',
        ],
        check: 'Done when your team has practiced the whole pitch twice with a timer.',
      },
      {
        title: 'Pitch and submit',
        day: 3,
        short: 'Give your pitch to the investors. Then export your `.aia` and submit it with your link.',
        body:
          'Pitch to the class and the lead Shark, your teacher. Answer investor questions honestly. Then export the final `.aia` and submit it. Put a link to your .apk, video or written pitch in the link box. Fill in the contribution log for each partner.\n\n**Optional:** publish to the App Inventor Gallery. Do this only with your teacher\'s OK, and never with personal information.',
      },
      {
        title: 'Look back: reflection',
        short: 'Write your own reflection in the submission notes. Use real examples from your app.',
        body:
          'Each partner writes their own short reflection in the submission notes. Answer all four frames with real examples from your app. This shows what YOU can now do without help.',
        frames: [
          'In our app I used ___ (variables / if / loops / lists / procedures) to ___.',
          'A bug we found was ___. We fixed it by ___.',
          'Without help, I could now build ___, because I know how to ___.',
          'Working as a company taught me ___.',
        ],
      },
      {
        title: 'Invest in other companies',
        short: 'Put your play money into the companies you believe in. You cannot invest in your own company.',
        body:
          'On Pitch Day your teacher opens a **funding round** in the app. Every student gets the same play money: $1,000. Invest it in other companies, never your own. Funding earns XP and badges, never grades.\n\nA company is worth investing in when it has:\n\n- a real customer with a real problem\n- an app that works in the demo\n- honest proof from a tester',
        check: 'Done when you have invested in at least one other company.',
        stuck: [
          'Cannot see the funding round? Your teacher has not opened it yet.',
          'Not sure who to fund? Ask which company showed a real customer, a working app and honest proof.',
        ],
      },
    ],
    devices: [
      { need: 'iPhone or no Android phone', fallback: 'You cannot install the .apk. Demo with the Companion or a screen recording. The pitch matters most.' },
      { need: 'Speaking in front of the class is hard for you', fallback: 'Choose the recorded video or the written pitch with a demo. Both earn full credit.' },
    ],
    challenge: {
      title: 'Bonus: Release notes and v2.0',
      body:
        'Write release notes for version 1.1 that list 3 or more changes from customer testing. Then build ONE feature from "the ask" in your pitch. Put the release notes in the submission notes.',
    },
    quiz: [
      {
        q: 'Which Screen1 property sets the name shown under the app icon on a phone?',
        options: ['Title', 'AppName', 'VersionName', 'AboutScreen'],
        answer: 1,
        explain: 'AppName is the name of the installed app. Title is the text at the top of a screen while the app runs.',
      },
      {
        q: 'You change VersionName to 1.1 in the Designer but do not build a new .apk. What will the app installed on your tester\'s phone be?',
        options: [
          'Still version 1.0, without your fixes',
          'Version 1.1, with your fixes',
          'It will stop opening',
          'It will update by itself overnight',
        ],
        answer: 0,
        explain: 'An installed .apk does not change. You must build again and install the new file.',
      },
      {
        q: 'Which pitch is most convincing to an investor?',
        options: [
          '"Our app is the best app in the class and everyone will love it."',
          '"Our app has 300 blocks and five screens."',
          '"Coaches lose track of practice time. Watch our app log a drill. Coach Diaz used it for a week."',
          '"We worked very hard, so please give us your money."',
        ],
        answer: 2,
        explain: 'A convincing pitch names a real customer and problem, shows the app working, and gives proof.',
      },
      {
        q: 'Why do investors ask for proof, such as what a tester from your market said?',
        options: [
          'Proof makes the pitch longer',
          'Investors do not like demos',
          'Proof is needed to build the .apk',
          'Anyone can say an app is great; proof shows a real customer can use it and wants it',
        ],
        answer: 3,
        explain: 'Claims are easy to make. A real tester shows that the customer and the problem exist.',
      },
    ],
    reflect: [
      { q: 'Which part of your pitch convinced investors most, and why?', frame: 'The most convincing part was ___ because ___.' },
      {
        q: 'Where in real life do people have to show proof before others trust their idea?',
        frame: 'In real life, ___ must show proof when ___.',
      },
    ],
    checks: [
      { kind: 'screenProp', prop: 'Icon', label: 'Sets a custom app Icon' },
      { kind: 'screenProp', prop: 'AppName', label: 'Sets an AppName' },
      { kind: 'screenProp', prop: 'VersionName', label: 'Updates the VersionName (e.g. 1.1)' },
      { kind: 'totalBlocks', min: 40, label: 'Has at least 40 blocks' },
    ],
    teacherNotes:
      'Three periods: Day 1 identity, polish, build; Day 2 customer test and pitch prep; Day 3 pitches, funding round, submission, reflection. Testers should fit the company\'s target market where possible: another class, younger students, staff, or family (assign as homework if needed). You are the lead Shark: ask each company one question about its customer or its proof. Open the funding round after the last pitch; every student gets the same $1,000 of play money and cannot fund their own company. Funding earns XP and badges only, never grades. All three pitch formats earn full credit; offer video or written privately to students with anxiety-related IEPs or newcomer ELLs. Builds can queue on MIT servers, so start early. School-managed Android devices may block .apk installs; the Companion is a fine demo. Read the individual reflections: they are your best evidence of what each student can do alone, and they feed into the Solo Challenge. Gallery publishing is public; check district policy.',
  },
]
