import type { Lesson } from '../types'

// Media House path: apps that capture, create, and play pictures, drawings and sound.

export const MEDIA_LESSONS: Lesson[] = [
  {
    id: 'media-camera',
    title: 'Camera & Images',
    subtitle: 'Snap, pick, and flip through photos',
    icon: '📸',
    track: 'media',
    concepts: ['Media components', 'Event parameters', 'Lists', 'Index variables'],
    periods: 2,
    xp: { quiz: 50, build: 150, bonus: 50 },
    project: {
      name: 'Photo Booth',
      description:
        'Take photos or pick them from the gallery. Keep them in a list, flip through them with Next and Previous, and share your favorite.',
    },
    mission: 'Build a Photo Booth that takes, keeps and shares photos.',
    bigQuestion: 'How can an app remember many photos and show one at a time?',
    talk: 'Think of a photo app you use. How do you think it knows which photo to show next when you swipe?',
    reflect: [
      { q: 'Where do you see a list with Next and Previous in an app you use?', frame: 'I see it in … when …' },
      { q: 'Which part of Photo Booth was hardest to build? What helped you fix it?', frame: 'The hardest part was … and … helped.' },
    ],
    objectives: [
      'Use the Camera and ImagePicker components to get photos into an app',
      'Read an event parameter, the "image" from AfterPicture, and use it in your code',
      'Store photos in a list and move through it with an index variable',
      'Share a file to other apps with the Sharing component',
    ],
    intro:
      'Welcome to the **Media House**. Media apps use the phone\'s camera, microphone and screen. Today your company builds a **Photo Booth** for your customers. The app keeps photos in a **list**. An **index** variable remembers which photo is showing. Photo galleries and music players use this same pattern.',
    vocab: [
      { term: 'Event parameter', icon: '📨', def: 'A value an event gives your code, like "image" in `Camera.AfterPicture`.' },
      { term: 'File path', icon: '📁', def: 'Text that says where a file is on the phone.' },
      { term: 'Index', icon: '🔢', def: 'A number that says which list item you mean. The first item is 1.' },
      { term: 'Sharing', icon: '📤', def: 'A non-visible component that sends text or a file to another app.' },
    ],
    devices: [
      { need: 'iPhone', fallback: 'Use the "From gallery" ImagePicker. On some iPhones, camera photos cannot be shared, so test Share with a gallery photo.' },
      { need: 'No phone (emulator only)', fallback: 'The emulator has no camera. Upload 3 images (Media panel → Upload File) and add them to the photos list in Screen1.Initialize. Next, Previous and the index work the same.' },
      { need: 'School device blocks the camera', fallback: 'Skip btnSnap. Use the ImagePicker, or the uploaded images from the line above. You still pass every check.' },
    ],
    steps: [
      {
        title: 'Lay out the booth',
        editor: 'designer',
        short: 'Make a new project named PhotoBooth and add an Image, four Buttons, an ImagePicker, a Camera, a Sharing component and a Label.',
        body:
          'Name the project `PhotoBooth`. The Image shows one photo at a time. Add:\n\n- **User Interface → Image**: Width *Fill parent*, Height `300` pixels\n- A **HorizontalArrangement** with four Buttons: `btnSnap` ("Snap"), `btnPrev` ("◀"), `btnNext` ("▶"), `btnShare` ("Share")\n- **Media → ImagePicker**: rename it `pickGallery`, Text "From gallery"\n- **Media → Camera** and **Social → Sharing** (non-visible)\n- A **Label** `lblCount`',
        newBlocks: [
          { name: 'Image', where: 'Palette → User Interface', what: 'Shows a picture. Set its Picture property to a file path.' },
          { name: 'ImagePicker', where: 'Palette → Media', what: 'A button that opens the phone\'s photo gallery.' },
          { name: 'Camera', where: 'Palette → Media', what: 'Opens the phone camera and gives you the photo\'s file path.' },
        ],
      },
      {
        title: 'Make a list and an index',
        editor: 'blocks',
        short: 'Make two global variables: an empty list named photos and an index that starts at 0.',
        body:
          'The app must remember **all** the photos and **which one** is showing. The list holds the photo file paths. The index starts at 0 because there is no photo yet.',
        blocks: ['initialize global photos to (create empty list)', 'initialize global index to 0'],
      },
      {
        title: 'Write a showPhoto procedure',
        editor: 'blocks',
        short: 'Build one procedure named showPhoto that shows the current photo, but only when the list is not empty.',
        body:
          'Several buttons need to update the screen, so put that code in **one procedure**. The `if` stops an error when the list is still empty. You cannot select item 1 from an empty list.',
        blocks: [
          'to showPhoto',
          '  if (length of list(get global photos) > 0)',
          '    set Image1.Picture to select list item(list: get global photos, index: get global index)',
          '    set lblCount.Text to join("Photo ", get global index, " of ", length of list(get global photos))',
          '  else',
          '    set lblCount.Text to "No photos yet"',
        ],
        stuck: ['"Select list item: index too large"? The index is bigger than the list length. Check where you change the index.'],
      },
      {
        title: 'Capture photos',
        editor: 'blocks',
        short: 'Build the Snap and gallery events so each new photo joins the list and shows on the screen.',
        body:
          'When **Snap** is clicked, the camera opens. `Camera1.AfterPicture` runs next and gives you **image**, a file path. Add it to the list, move the index to the newest photo, and show it.\n\nThen fill in the blanks to do the same for the gallery. The picked photo is in `pickGallery.Selection`.',
        blocks: [
          'when btnSnap.Click do',
          '  call Camera1.TakePicture',
          'when Camera1.AfterPicture image do',
          '  call add items to list(list: get global photos, item: get image)',
          '  set global index to length of list(get global photos)',
          '  call showPhoto',
          'when pickGallery.AfterPicking do',
          '  call add items to list(list: get global photos, item: ___)',
          '  set global index to ___',
          '  call showPhoto',
        ],
        check: 'Test now: take a photo or pick one. You should see it in the Image and "Photo 1 of 1" in the label.',
        stuck: [
          'Tapped "Deny" on the camera question? On Android go to Settings → Apps → MIT AI2 Companion → Permissions → Camera → Allow.',
          'Nothing shows? Check that "call showPhoto" is the last block inside each event.',
        ],
      },
      {
        title: 'Next, Previous and wrap-around',
        editor: 'blocks',
        day: 2,
        short: 'Fill in the blank so Next wraps around to photo 1, then build the Previous button yourself.',
        body:
          'Next adds 1 to the index. If the index goes past the last photo, it **wraps around** to 1.\n\nBuild `btnPrev.Click` yourself, with no blocks shown. Subtract 1 from the index. If the index goes below 1, set it to the last photo.',
        blocks: [
          'when btnNext.Click do',
          '  if (length of list(get global photos) > 0)',
          '    set global index to (get global index + 1)',
          '    if (get global index > ___)',
          '      set global index to 1',
          '    call showPhoto',
        ],
        check: 'Test now: with 3 photos, tap ▶ four times. You should see Photo 1, 2, 3, then 1 again. Do the same with ◀.',
        stuck: ['Previous jumps to "Photo 0"? Your check should be "index < 1", and then set the index to the length of the list.'],
      },
      {
        title: 'Share your favorite',
        editor: 'blocks',
        short: 'Build the Share button so it sends the current photo to another app.',
        body:
          'The Sharing component sends a file to another app. The `if` checks that the index is above 0. That means a photo is showing, so there is a file to share.',
        blocks: [
          'when btnShare.Click do',
          '  if (get global index > 0)',
          '    call Sharing1.ShareFile(file: select list item(list: get global photos, index: get global index))',
        ],
        check: 'Test now: tap Share. You should see a list of apps to send the photo to.',
        stuck: ['Share does nothing on an iPhone? Some iPhones cannot share camera photos. Pick a photo from the gallery and try again.'],
      },
      {
        title: 'Test, export and submit',
        editor: 'phone',
        short: 'Test every button with zero photos and with three photos, then export the .aia file and submit it.',
        body:
          'Test with **zero** photos first. Does any button show an error? Then add three photos and flip past both ends.\n\nClose the app and open it again. The photos are gone. That is normal, because variables are forgotten when an app closes. Export with **Projects → Export selected project (.aia)**.',
        stuck: ['Photos disappear when the app closes? That is expected. A list in a variable is not saved.'],
      },
    ],
    remix: {
      title: 'Remix: Shuffle button',
      spec: 'Add a "Shuffle" button that jumps to a random photo. If there are no photos, it should show "No photos yet" and not crash.',
      hints: [
        'You need "random integer from 1 to ___" from the Math drawer.',
        'The top number is the length of the photos list.',
        'Put it inside an if that checks the list is not empty, then call showPhoto.',
      ],
    },
    challenge: {
      title: 'Bonus: Delete & slideshow',
      body:
        'Add a **Delete** button that removes the current photo with `remove list item`. Fix the index so it never points past the end. Then add a **Clock** and a "Slideshow" button that turns **TimerEnabled** on and off to move to the next photo every 2 seconds.',
    },
    quiz: [
      {
        q: 'The photos list has 3 items and index is 1. The user taps Previous, with wrap-around. What will the app show?',
        options: ['Photo 0', 'Photo 1', 'Photo 2', 'Photo 3'],
        answer: 3,
        explain: 'Index 1 minus 1 is 0. That is below 1, so it wraps to the last photo, number 3.',
      },
      {
        q: 'Your list has 4 photos and global index is 4. The user taps Next. With wrap-around, what should index become?',
        options: ['5', '0', '1', '4'],
        answer: 2,
        explain: 'Index 5 does not exist. The "if index > length" check sets it back to 1.',
      },
      {
        q: 'Why put the screen-updating code in a showPhoto procedure?',
        options: [
          'Procedures make the app run on iPhones',
          'App Inventor requires every app to have a procedure',
          'Several events need the same code, so you write it once and fix bugs in one place',
          'Procedures make photos load in higher quality',
        ],
        answer: 2,
        explain: 'Snap, gallery, Next and Previous all call showPhoto. You write the code once and fix bugs in one place.',
      },
      {
        q: 'The app shows an error when you tap Next before taking any photos. What is the best fix?',
        options: [
          'Wrap the code in an if that checks the list length is greater than 0',
          'Delete the Next button',
          'Set the index to 100',
          'Make the Image component bigger',
        ],
        answer: 0,
        explain: 'Selecting an item from an empty list is an error. The if only runs the code when there is a photo.',
      },
    ],
    checks: [
      { kind: 'anyComponent', types: ['Camera', 'ImagePicker'], label: 'Has a Camera or ImagePicker' },
      { kind: 'component', type: 'Image', label: 'Has an Image to display photos' },
      { kind: 'anyBlock', types: ['lists_create_with', 'lists_add_items'], label: 'Stores photos in a list' },
      { kind: 'block', type: 'lists_select_item', label: 'Selects a photo from the list by index' },
      { kind: 'block', type: 'controls_if', label: 'Uses a conditional (empty list / wrap-around)' },
      { kind: 'anyBlock', types: ['procedures_defnoreturn', 'procedures_defreturn'], label: 'Defines a procedure' },
    ],
    teacherNotes:
      'Device fallbacks are now student-facing (see the device box). Demonstrate the empty-list crash live: tap Next with no photos and read the error together. The Previous handler is the first "build it yourself" moment on this path; let students struggle a few minutes before showing the mirror-image answer. Photos are file paths in a variable, so they vanish on restart (TinyDB is on the Tools path; mention it to curious students).',
  },
  {
    id: 'media-paint',
    title: 'Drawing Canvas',
    subtitle: 'Draw on the screen with your finger',
    icon: '🎨',
    track: 'media',
    concepts: ['Canvas coordinates', 'Event parameters', 'Properties as state', 'Sliders'],
    periods: 2,
    xp: { quiz: 50, build: 150, bonus: 50 },
    project: {
      name: 'Paint Pad',
      description:
        'A finger-painting app with color buttons, a brush-size slider, tap-to-stamp dots, a Clear button, and a way to save your drawing.',
    },
    mission: 'Build a Paint Pad app that draws where your finger moves.',
    bigQuestion: 'How does a phone turn a moving finger into a drawing?',
    talk: 'A drawing app has to know where your finger is. What information do you think the phone needs to draw a line that follows your finger?',
    reflect: [
      { q: 'Where are x and y coordinates used outside this lesson?', frame: 'Coordinates are used in … to …' },
      { q: 'What would you tell a partner whose line starts in the top-left corner?', frame: 'I would tell them to check …' },
    ],
    objectives: [
      'Explain how x and y coordinates work on a Canvas',
      'Use the parameters of Canvas.Dragged and Canvas.Touched to draw lines and circles',
      'Change PaintColor and LineWidth while the app runs',
      'Read a Slider value with the PositionChanged event',
    ],
    intro:
      'Every drawing app works the same way. As your finger moves, the phone reports many **x, y coordinates**. The app draws a short line from each point to the next. Thousands of short lines look like one smooth stroke. Today your company builds **Paint Pad**.',
    vocab: [
      { term: 'Canvas', icon: '🖼️', def: 'A drawing surface. It can draw lines, circles and text, and detect touches.' },
      { term: 'Coordinate', icon: '📍', def: 'Two numbers (x, y) for a spot. x grows right and y grows down.' },
      { term: 'Dragged event', icon: '👆', def: 'Runs again and again while a finger moves on the Canvas.' },
      { term: 'Slider', icon: '🎚️', def: 'A bar you drag. It reports a number called ThumbPosition.' },
    ],
    devices: [
      { need: 'No phone (emulator only)', fallback: 'Drawing works in the emulator: hold the mouse button down and drag.' },
      { need: 'Save does not show in the Gallery', fallback: 'Newer Android phones keep saved drawings inside the app. Show the saved path in the label instead, or share it with Sharing.ShareFile.' },
    ],
    steps: [
      {
        title: 'Build the studio',
        editor: 'designer',
        short: 'Make a new project named PaintPad and add a Canvas, three color Buttons, a Slider, Clear and Save Buttons, and a Label.',
        body:
          'Name the project `PaintPad`. The Canvas is where you draw. Add:\n\n- **Drawing and Animation → Canvas**: Width *Fill parent*, Height `350` pixels, BackgroundColor White, LineWidth `5`\n- A **HorizontalArrangement** with Buttons `btnRed`, `btnBlue`, `btnBlack` (set each BackgroundColor to match)\n- **User Interface → Slider** `sldSize`: MinValue `1`, MaxValue `30`, ThumbPosition `5`\n- Buttons `btnClear` ("Clear") and `btnSave` ("Save")\n- A **Label** `lblStatus`',
        newBlocks: [
          { name: 'Canvas', where: 'Palette → Drawing and Animation', what: 'A surface you can draw on and touch.' },
          { name: 'Slider', where: 'Palette → User Interface', what: 'A bar you drag to choose a number.' },
        ],
      },
      {
        title: 'Draw with Dragged',
        editor: 'blocks',
        short: 'Build the Dragged event so it draws a line from the last point to the current point.',
        body:
          '`Canvas1.Dragged` gives you **prevX, prevY**, where the finger was a moment ago. It also gives **currentX, currentY**, where the finger is now. Draw a line between them. Hover over each parameter to get its "get" block. Fill in the two blanks.',
        blocks: [
          'when Canvas1.Dragged startX startY prevX prevY currentX currentY draggedAnySprite do',
          '  call Canvas1.DrawLine(x1: get prevX, y1: get prevY, x2: ___, y2: ___)',
        ],
        check: 'Test now: drag your finger on the white area. You should see a black line follow it.',
        stuck: ['The line jumps from the top-left corner? You used startX/startY. Use currentX and currentY.'],
      },
      {
        title: 'Tap to stamp a dot',
        editor: 'blocks',
        short: 'Build a Touched event yourself that draws a filled circle where the finger taps.',
        body:
          'A single tap is not a drag, so nothing appears. Build this one **from words only**:\n\n- Use `when Canvas1.Touched`. It gives you **x** and **y**.\n- Inside it, call `Canvas1.DrawCircle` at x, y.\n- Make the radius half the brush size: `Canvas1.LineWidth / 2`. Set fill to true.',
        check: 'Test now: tap once. You should see a round dot the same size as your lines.',
        stuck: ['No dot? Check that "fill" is set to true, and that the radius is not 0.'],
      },
      {
        title: 'Colors and brush size',
        editor: 'blocks',
        day: 2,
        short: 'Build the red button and the slider event, then make the blue and black buttons yourself.',
        body:
          'The Canvas remembers its **PaintColor** and **LineWidth**. A change only affects lines drawn *after* it. The Slider gives you **thumbPosition**. Round it to a whole number.\n\nBuild `btnBlue` and `btnBlack` yourself, the same way as red.',
        blocks: [
          'when btnRed.Click do',
          '  set Canvas1.PaintColor to (color red)',
          'when sldSize.PositionChanged thumbPosition do',
          '  set Canvas1.LineWidth to round(get thumbPosition)',
          '  set lblStatus.Text to join("Brush size: ", ___)',
        ],
        check: 'Test now: pick blue and move the slider to the right. New lines should be blue and thicker. Old lines stay the same.',
        stuck: ['The label says "Brush size: 12.4567"? Put the round block around thumbPosition.'],
      },
      {
        title: 'Clear and save',
        editor: 'blocks',
        short: 'Build the Save button from the blocks below, then build the Clear button yourself.',
        body:
          '`Canvas1.Clear` erases everything. `Canvas1.Save` saves the drawing as a picture and **gives back** its file path. The label shows that path, so you know the save worked. Build `btnClear.Click` yourself.',
        blocks: ['when btnSave.Click do', '  set lblStatus.Text to join("Saved to ", call Canvas1.Save)'],
        check: 'Test now: draw, tap Save, then Clear. You should see a file path in the label, then a blank canvas.',
        stuck: ['Cannot find the saved picture in your Gallery? Newer phones keep it inside the app. The path in the label proves it worked.'],
      },
      {
        title: 'Test, export and submit',
        editor: 'phone',
        short: 'Test every color, the slider, Clear and Save, then export the .aia file and submit it.',
        body:
          'Draw slowly, then quickly. Do you see gaps? A fast finger gives the phone fewer points. Tap dots at different sizes. Try every color, then Clear and Save. Export the `.aia` and submit it below.',
      },
    ],
    remix: {
      title: 'Remix: Spray mode',
      spec: 'Add a "Spray" button that turns spray mode on and off. In spray mode, dragging draws small dots near the finger (a few pixels away at random) instead of lines.',
      hints: [
        'Use a global variable "spray" that is true or false. The button flips it.',
        'In Dragged, use if / else: if spray, draw a small circle, else draw the line.',
        'For "near the finger", use currentX + random integer from -10 to 10.',
      ],
    },
    challenge: {
      title: 'Bonus: Eraser & rainbow brush',
      body:
        'Add an **Eraser** button that sets PaintColor to the Canvas background color. Then add a "Rainbow" mode: a global list of colors and an index that moves forward every time Dragged runs, so the stroke changes color as you draw.',
    },
    quiz: [
      {
        q: 'LineWidth is 10. You tap the Canvas at (50, 80). What does your Touched code draw?',
        options: ['A line from (0,0) to (50,80)', 'A filled circle at (50, 80) with radius 5', 'A circle at (80, 50)', 'Nothing'],
        answer: 1,
        explain: 'Touched gives x = 50 and y = 80. The radius is LineWidth / 2 = 5.',
      },
      {
        q: 'Why does Paint Pad draw a line from (prevX, prevY) to (currentX, currentY) inside Dragged?',
        options: [
          'Dragged runs many times as the finger moves, and joining each pair of points makes a smooth stroke',
          'Dragged only runs once per stroke',
          'DrawLine is the only block that works on a Canvas',
          'It makes the app save automatically',
        ],
        answer: 0,
        explain: 'Each Dragged event is one small movement. Many short lines joined end to end look like one smooth stroke.',
      },
      {
        q: 'You tap the Blue button and then draw. Your OLD red lines…',
        options: [
          'turn blue',
          'disappear',
          'stay red, because PaintColor only changes what you draw next',
          'turn black',
        ],
        answer: 2,
        explain: 'PaintColor is a setting for future drawing. Lines already on the Canvas do not change.',
      },
      {
        q: 'Which event tells you the Slider has moved, and what value does it give?',
        options: [
          'Slider.Click, giving true or false',
          'Slider.Dragged, giving x and y',
          'Slider.AfterPicking, giving Selection',
          'Slider.PositionChanged, giving thumbPosition',
        ],
        answer: 3,
        explain: 'PositionChanged runs whenever the thumb moves and gives the new thumbPosition number.',
      },
    ],
    checks: [
      { kind: 'component', type: 'Canvas', label: 'Has a Canvas' },
      { kind: 'event', component: 'Canvas', event: 'Dragged', label: 'Uses "when Canvas.Dragged"' },
      { kind: 'method', method: 'DrawLine', label: 'Calls Canvas.DrawLine' },
      { kind: 'component', type: 'Slider', label: 'Has a Slider' },
      { kind: 'event', component: 'Slider', event: 'PositionChanged', label: 'Uses "when Slider.PositionChanged"' },
      { kind: 'method', method: 'Clear', label: 'Has a way to Clear the canvas' },
    ],
    teacherNotes:
      'Unplugged warm-up: grid on the board with (0,0) at the top-left; students "draw" by calling out coordinates. Many expect y to grow upward as in math class. Touched and Clear are words-only on purpose; circulate and ask "which event? which method?" rather than giving blocks. Fast strokes on slow phones look jagged, which is a good talk about how often events fire.',
  },
  {
    id: 'media-sound',
    title: 'Sound Studio',
    subtitle: 'Record, store, and play back your own audio',
    icon: '🎙️',
    track: 'media',
    concepts: ['Recording media', 'Lists of files', 'ListView', 'App state'],
    periods: 2,
    xp: { quiz: 50, build: 150, bonus: 50 },
    project: {
      name: 'Sound Studio',
      description: 'Record voice clips, collect them in a playlist, and tap any clip in the list to play it back.',
    },
    mission: 'Build a Sound Studio that records clips and plays them from a playlist.',
    bigQuestion: 'How can one button do two different jobs?',
    talk: 'Many apps use one button to start and stop something. How do you think the app knows which job to do when you tap it?',
    reflect: [
      { q: 'Where does one button do two jobs in an app you use?', frame: 'In …, one button … and then …' },
      { q: 'Why must parallel lists always change together?', frame: 'They must change together because …' },
    ],
    objectives: [
      'Record audio with SoundRecorder Start and Stop, and handle AfterSoundRecorded',
      'Play audio files by setting Player.Source and calling Player.Start',
      'Keep two parallel lists in sync: file paths and display names',
      'Show a list on screen with ListView and respond to AfterPicking',
    ],
    intro:
      'Podcasts, voice memos and music makers are all audio apps. Today your company builds a **Sound Studio**. A **variable** remembers if you are recording. **Lists** hold every clip. **Conditionals** let one button do two jobs. A ListView shows your clips as a playlist you can tap.',
    vocab: [
      { term: 'SoundRecorder', icon: '🎙️', def: 'A non-visible component that records from the microphone and gives you the file path.' },
      { term: 'Player', icon: '🔊', def: 'Plays an audio file. Set its Source, then call Start.' },
      { term: 'ListView', icon: '📋', def: 'A list on the screen. AfterPicking runs when a row is tapped.' },
      { term: 'Parallel lists', icon: '🔗', def: 'Two lists where item N of one matches item N of the other.' },
    ],
    devices: [
      { need: 'No phone (emulator only)', fallback: 'The emulator usually cannot record. Upload 3 short sound files (Media panel → Upload File). In Screen1.Initialize, add their names to both lists. Skip the Record button; the playlist works the same.' },
      { need: 'iPhone', fallback: 'Recording may not work in the iPhone Companion. Use the uploaded-files option above, or test recording on a partner\'s Android phone.' },
      { need: 'School device blocks the microphone', fallback: 'Use the uploaded-files option above. You still pass every check if you keep the SoundRecorder component in the project.' },
    ],
    steps: [
      {
        title: 'Design the studio',
        editor: 'designer',
        short: 'Make a new project named SoundStudio and add a Record Button, a Label, a ListView, a SoundRecorder and a Player.',
        body:
          'Name the project `SoundStudio`. The ListView will be your playlist. Add:\n\n- A Button `btnRecord` with Text "● Record" and a big font\n- A Label `lblStatus` ("Ready")\n- **User Interface → ListView** `lstClips` (Height *Fill parent*)\n- **Media → SoundRecorder** and **Media → Player** (non-visible)',
        newBlocks: [
          { name: 'SoundRecorder', where: 'Palette → Media', what: 'Records sound from the microphone.' },
          { name: 'Player', where: 'Palette → Media', what: 'Plays a sound file.' },
          { name: 'ListView', where: 'Palette → User Interface', what: 'Shows a list on the screen. Users can tap a row.' },
        ],
      },
      {
        title: 'Variables for state and storage',
        editor: 'blocks',
        short: 'Make three global variables: recording set to false, and two empty lists named clipFiles and clipNames.',
        body:
          'One Button will start **and** stop recording, so the app must remember which mode it is in. That memory is called **state**. You also need two lists. `clipFiles` holds file paths for the Player. `clipNames` holds names for the ListView.',
        blocks: [
          'initialize global recording to false',
          'initialize global clipFiles to (create empty list)',
          'initialize global clipNames to (create empty list)',
        ],
      },
      {
        title: 'One button, two jobs',
        editor: 'blocks',
        short: 'Build the Record button so it stops when you are recording and starts when you are not.',
        body:
          'If you are recording, stop. If you are not, start. Change the variable each time, so the app remembers its mode. Change the button text so the user knows what a tap will do. Fill in the two blanks.',
        blocks: [
          'when btnRecord.Click do',
          '  if get global recording',
          '    call SoundRecorder1.Stop',
          '    set global recording to ___',
          '    set btnRecord.Text to "● Record"',
          '  else',
          '    call SoundRecorder1.Start',
          '    set global recording to ___',
          '    set btnRecord.Text to "■ Stop"',
          '    set lblStatus.Text to "Recording..."',
        ],
        check: 'Test now: tap the button twice. It should change to "■ Stop", then back to "● Record".',
        stuck: [
          'Tapped "Deny" on the microphone question? On Android go to Settings → Apps → MIT AI2 Companion → Permissions → Microphone → Allow.',
          'The button never changes back? Check that one blank is false and the other is true.',
        ],
      },
      {
        title: 'Save each clip to the playlist',
        editor: 'blocks',
        day: 2,
        short: 'Build the AfterSoundRecorded event yourself so each new clip joins both lists and shows in the ListView.',
        body:
          'After `Stop`, App Inventor runs `AfterSoundRecorded` and gives you **sound**, the clip\'s file path. Build this event **from words only**:\n\n1. Add `get sound` to `clipFiles`.\n2. Add `join("Clip ", length of list(clipFiles))` to `clipNames`.\n3. Set `lstClips.Elements` to `clipNames`.\n4. Set `lblStatus.Text` to "Saved!"',
        check: 'Test now: record two short clips. You should see "Clip 1" and "Clip 2" in the list.',
        stuck: ['The list stays empty? Check that you set lstClips.Elements AFTER adding to clipNames.'],
      },
      {
        title: 'Tap to play',
        editor: 'blocks',
        short: 'Fill in the blank so a tap on a clip name plays the file at the same position.',
        body:
          'When a row is tapped, `lstClips.SelectionIndex` is its position. The lists are **parallel**, so the same position in `clipFiles` is the right sound file. Fill in the blank.',
        blocks: [
          'when lstClips.AfterPicking do',
          '  set Player1.Source to select list item(list: get global clipFiles, index: ___)',
          '  call Player1.Start',
          '  set lblStatus.Text to join("Playing ", lstClips.Selection)',
        ],
        newBlocks: [
          { name: 'ListView.SelectionIndex', where: 'click lstClips in the Blocks panel', what: 'The position (1, 2, 3…) of the row the user tapped.' },
        ],
        check: 'Test now: tap "Clip 1". You should hear your first recording.',
        stuck: ['Plays the wrong clip? You may have used Selection (the text) instead of SelectionIndex (the number).'],
      },
      {
        title: 'Test, export and submit',
        editor: 'phone',
        short: 'Record three clips and play each one, then export the .aia file and submit it.',
        body:
          'Record three clips: your company name, your slogan and a fun fact. Tap each one in the list. Does the right clip play?\n\nClose and reopen the app. The clips are gone, because lists in variables are not saved. Export the `.aia` and submit it.',
      },
    ],
    remix: {
      title: 'Remix: Surprise clip',
      spec: 'Add a "Surprise" button that plays a random clip from the playlist. If there are no clips yet, show "Record something first!" and do not crash.',
      hints: [
        'Check the length of clipFiles with an if first.',
        'Pick a random index from 1 to the length of the list.',
        'Use that same index to set Player1.Source, then call Player1.Start.',
      ],
    },
    challenge: {
      title: 'Bonus: Rename & delete clips',
      body:
        'Add a TextBox so the user can name a clip before saving it (use the name if the TextBox is not empty, otherwise "Clip N"). Then add a Delete button that removes the selected clip from **both** lists with `remove list item`, so they stay in sync.',
    },
    quiz: [
      {
        q: 'recording is false. The user taps btnRecord two times. What does the button say now?',
        options: ['"■ Stop"', '"● Record"', '"Recording..."', '"Saved!"'],
        answer: 1,
        explain: 'Tap 1 starts recording and shows "■ Stop". Tap 2 stops and changes it back to "● Record".',
      },
      {
        q: 'Why does Sound Studio need a "recording" true/false variable?',
        options: [
          'So one button knows whether to Start or Stop. The app must remember its state',
          'SoundRecorder cannot work without one',
          'To make the recording louder',
          'Variables are needed for the ListView to scroll',
        ],
        answer: 0,
        explain: 'One button with two jobs must remember which mode the app is in. That memory is called state.',
      },
      {
        q: 'clipNames = ["Clip 1","Clip 2","Clip 3"]. The user taps "Clip 2". What does lstClips.SelectionIndex hold?',
        options: ['"Clip 2"', '1', '2', '3'],
        answer: 2,
        explain: 'SelectionIndex is the position of the tapped row. Lists start at 1, so the second row is 2.',
      },
      {
        q: 'You delete an item from clipNames but forget clipFiles. What happens?',
        options: [
          'Nothing. The lists are linked automatically',
          'The app records twice as long',
          'The ListView turns blank forever',
          'The lists no longer match, so tapping a name plays the wrong clip',
        ],
        answer: 3,
        explain: 'Parallel lists only work if they change together. Remove the same index from both.',
      },
    ],
    checks: [
      { kind: 'component', type: 'SoundRecorder', label: 'Has a SoundRecorder' },
      { kind: 'component', type: 'Player', label: 'Has a Player' },
      { kind: 'event', component: 'SoundRecorder', event: 'AfterSoundRecorded', label: 'Uses "when SoundRecorder.AfterSoundRecorded"' },
      { kind: 'component', type: 'ListView', label: 'Has a ListView playlist' },
      { kind: 'event', component: 'ListView', event: 'AfterPicking', label: 'Uses "when ListView.AfterPicking"' },
      { kind: 'block', type: 'lists_add_items', label: 'Adds recordings to a list' },
    ],
    teacherNotes:
      'Thirty students recording at once is loud: headphones with a mic, hallway recording, or "whisper mode". Students on the uploaded-files fallback (emulator, iOS, blocked mic) should still build AfterSoundRecorded for the check, even if they cannot run it. The parallel-lists idea is a big step; draw two columns on the board and cross out the same row in both.',
  },
  {
    id: 'media-capstone',
    title: 'Capstone: Your Media App',
    subtitle: 'Design, build, test, and polish an original media app',
    icon: '🎬',
    track: 'media',
    concepts: ['Design process', 'Requirements', 'Iteration', 'User testing'],
    periods: 7,
    xp: { quiz: 60, build: 300, bonus: 100 },
    project: {
      name: 'Your Original Media App',
      description:
        'Your company invents its own media app, such as a photo scavenger hunt or a team soundboard, and takes it from idea to tested product.',
    },
    mission: 'Design, build and test your own media app for your customers.',
    bigQuestion: 'How do you turn an idea into an app people want to use?',
    talk: 'Think about your customers. What would they want to photograph, draw or record? What problem could that solve for them?',
    reflect: [
      { q: 'Where does the design process (plan, build, test, improve) help in real life?', frame: 'The design process helps with … because …' },
      { q: 'What did your user test teach you that you could not see yourself?', frame: 'Our tester showed us that …' },
    ],
    objectives: [
      'Write a one-sentence pitch that names your customers and what your app does for them',
      'Plan up to 3 must-have features and a list of nice-to-haves',
      'Build in short sprints and test on a real phone after every sprint',
      'Run a user test with another company and improve the app from their feedback',
    ],
    intro:
      'This is your biggest project. Real media companies start with **people**, not code: who will use this, and why? Your company follows the **design process**: pitch, plan, build in sprints, test with users, improve. Use blocks from your path, the core lessons and the Toolbox step.',
    vocab: [
      { term: 'Pitch', icon: '📣', def: 'One sentence that says who your app is for and what it does.' },
      { term: 'Wireframe', icon: '✏️', def: 'A quick sketch of each screen that shows where components go.' },
      { term: 'Sprint', icon: '🏃', def: 'A short work session with one clear goal and something to test.' },
      { term: 'MVP', icon: '🌱', def: 'Minimum Viable Product: the smallest version that still does the main job.' },
      { term: 'Iterate', icon: '🔁', def: 'Improve in rounds: build, test, learn, and change.' },
    ],
    ideas: [
      {
        title: 'Photo Scavenger Hunt',
        pitch: 'A photo hunt for gamers and clubs. Players get a list of things to find, photograph each one, and see their score.',
        markets: ['gamers', 'community'],
        uses: ['Camera or ImagePicker', 'a list of prompts + index', 'score variable', 'if / else'],
        stretch: 'A Clock timer for each prompt.',
      },
      {
        title: 'Team Soundboard',
        pitch: 'A soundboard for athletes and their fans. Record your team\'s cheers and play them back from a named playlist.',
        markets: ['athletes', 'gamers'],
        uses: ['SoundRecorder', 'Player', 'parallel lists', 'ListView'],
        stretch: 'A TextBox to name each clip before saving.',
      },
      {
        title: 'Doodle on a Photo',
        pitch: 'A photo doodle tool for artists. Pick a photo, draw on top of it, add a caption, and save it.',
        markets: ['creators'],
        uses: ['ImagePicker', 'Canvas.BackgroundImage', 'Dragged + DrawLine', 'DrawText', 'Slider'],
        stretch: 'Color buttons and an eraser.',
      },
      {
        title: 'Before & After Slideshow',
        pitch: 'A progress slideshow for artists and local shops. Collect photos of a project and play them as an automatic slideshow.',
        markets: ['creators', 'shops'],
        uses: ['ImagePicker', 'list + index', 'Clock', 'showPhoto procedure'],
        stretch: 'A speed Slider for the slideshow.',
      },
      {
        title: 'Mood Journal',
        pitch: 'A photo and voice journal for students and families. Each day, pick a photo and record a short voice note. Flip back through past days.',
        markets: ['students', 'families'],
        uses: ['ImagePicker', 'SoundRecorder', 'Player', 'parallel lists', 'Next/Previous'],
        stretch: 'Show the date with each entry.',
      },
    ],
    devices: [
      { need: 'Camera or microphone blocked, or no phone', fallback: 'Pick an idea that uses ImagePicker, uploaded files (Media → Upload File) or the Canvas. All of these work in the emulator.' },
    ],
    steps: [
      {
        title: 'Pick & pitch',
        short: 'Choose an idea card or invent your own, then write a one-sentence pitch for your customers.',
        body:
          'Read the idea cards on this page, or invent your own. Think of at least **three** ideas in 5 minutes, then vote on one. Your app must use at least one **media component**, a **list**, a **procedure** and **if / else**. Write your pitch in the planner card and in your submission notes.',
        frames: ['For ___, our app ___ so they can ___.', 'The main thing a user does in our app is ___.', 'We picked this idea because ___.'],
      },
      {
        title: 'Plan: must-have and nice-to-have',
        short: 'Fill in the planner card with up to 3 MUST features, then sketch your screen and get teacher approval.',
        body:
          'Fill in the **planner card** on this page:\n\n- **MUST** (max 3): the features your app is useless without\n- **NICE**: everything else, only if time is left\n- **Who does what**: Builder and Navigator for each sprint\n\nSketch your screen on paper with every component labeled. Your teacher approves the plan before you code.',
        frames: ['MUST 1: The user can ___.', 'NICE: It would be good if ___.', 'In Sprint 1 ___ is Builder and ___ is Navigator.'],
        stuck: ['More than 3 MUST features? Ask: "Is the app useless without this?" If not, move it to NICE.'],
      },
      {
        title: 'Toolbox: blocks you may need',
        editor: 'blocks',
        short: 'Read these new blocks and use only the ones your plan needs.',
        body:
          'These blocks were not in earlier lessons. Use them only if your plan needs them. Upload File is how you add your own pictures and sounds to a project.',
        newBlocks: [
          { name: 'Upload File', where: 'Designer → Media panel (under the component tree)', what: 'Adds your own picture or sound file to the project.' },
          { name: 'Canvas.BackgroundImage', where: 'click Canvas1 in the Blocks panel', what: 'Puts a picture behind your drawing. Set it to a file path, like ImagePicker.Selection.' },
          { name: 'Canvas.DrawText', where: 'click Canvas1 in the Blocks panel', what: 'Writes text on the Canvas at an x, y point.' },
          { name: 'Player.Source', where: 'click Player1 in the Blocks panel', what: 'Set it to the name of an uploaded sound, like "cheer.mp3", then call Start.' },
        ],
        blocks: [
          'when pickPhoto.AfterPicking do',
          '  set Canvas1.BackgroundImage to pickPhoto.Selection',
          'when btnCaption.Click do',
          '  call Canvas1.DrawText(text: txtCaption.Text, x: 20, y: 40)',
        ],
      },
      {
        title: 'Sprint 1: the main feature',
        editor: 'designer',
        day: 2,
        short: 'Build your first MUST feature until it works on a phone.',
        body:
          'Goal: **MUST 1 works on a phone**, even if it looks plain. The Builder drags components and blocks. The Navigator reads the plan, checks names and looks for mistakes. Use clear names, like `btnRecord`, not `Button7`. Write who did what in the contribution log.',
        check: 'Done when: you can show MUST 1 working on a phone to another student.',
      },
      {
        title: 'Sprint 2: the other MUST features',
        editor: 'blocks',
        day: 3,
        short: 'Swap jobs, make every MUST feature work, and put repeated code in a procedure.',
        body:
          'Swap Builder and Navigator. Goal: **all MUST features work**. Code that appears in two places should become a procedure. Many media apps use a procedure that updates the screen. Check for an empty list **first**:',
        blocks: [
          'to refreshScreen',
          '  if (length of list(get global items) = 0)',
          '    set lblStatus.Text to "Nothing here yet. Add something!"',
          '  else',
          '    set lblTitle.Text to select list item(list: get global items, index: get global current)',
          '    set lblStatus.Text to join(get global current, " / ", length of list(get global items))',
        ],
        check: 'Done when: every MUST works, and the app does not crash when the list is empty.',
      },
      {
        title: 'Sprint 3: fix and add one NICE',
        editor: 'blocks',
        day: 4,
        short: 'Swap jobs again, fix every error, then add one NICE feature.',
        body:
          'Swap jobs again. Goal: **no errors**, then add **one** NICE feature. Test every button with zero items, one item and many items.',
        check: 'Done when: you tested every button with an empty list and nothing crashed.',
      },
      {
        title: 'When you are stuck',
        short: 'Try these five steps in order before you ask the teacher.',
        body:
          'Try these in order before asking the teacher:\n\n1. **Read** the red error or the warning on the block.\n2. **Test a smaller piece**: does just that one event work?\n3. **Check names**: is it the right component? the right variable?\n4. **Ask another company** (2 minutes max).\n5. **Ask the teacher**, and say what you already tried.',
        frames: ['We expected ___ but instead ___.', 'We already tried ___.'],
      },
      {
        title: 'User test with another company',
        editor: 'phone',
        day: 6,
        short: 'Swap phones with another company, watch them use your app without help, and write down where they get stuck.',
        body:
          'Swap phones with another company. The testers use your app **without help**. Stay quiet and take notes. Then ask:\n\n1. What did you think the app was for?\n2. Where did you get stuck?\n3. What is one thing you would add?\n\nWrite their top 3 answers in your notes.',
        frames: ['The tester thought our app was for ___.', 'They got stuck when ___.', 'We will change ___ because ___.'],
      },
      {
        title: 'Polish and ship',
        editor: 'designer',
        day: 7,
        short: 'Fix the biggest problem testers found, add an app icon and name, then export and submit.',
        body:
          'Fix the biggest problem testers found. Then polish. Upload an icon picture and set **Screen1 → Icon**. Set **AppName**. Use clear button labels and matching colors. Test one last time, export the `.aia`, and submit with your pitch, plan and test notes.',
        newBlocks: [
          { name: 'Screen1 → Icon', where: 'Designer → select Screen1 → Properties', what: 'The picture people see on their home screen. Upload it first.' },
          { name: 'Screen1 → AppName', where: 'Designer → select Screen1 → Properties', what: 'The name shown under the icon.' },
        ],
        check: 'Done when: the app has an icon and a name, and testers\' top problem is fixed.',
      },
    ],
    challenge: {
      title: 'Bonus: Ship-quality polish',
      body:
        'Earn the bonus by adding **all three**: (1) a Help button that shows short instructions in a Label, (2) a list of 3 changes you made because of user testing, in your notes, and (3) a 30-second screen recording or video of a real user trying your app, linked in your notes.',
    },
    quiz: [
      {
        q: 'What should your company do FIRST in the design process?',
        options: [
          'Start dragging components into the Designer',
          'Decide who the app is for and what it does for them (the pitch)',
          'Pick the app icon',
          'Write all the blocks for every screen',
        ],
        answer: 1,
        explain: 'Designers start with people. A clear pitch keeps every later decision focused.',
      },
      {
        q: 'It is Sprint 2. Your MUST list has 5 features and only 2 work. What should you do?',
        options: [
          'Add a NICE feature to make it more fun',
          'Cut the MUST list to the 3 most important features and finish those',
          'Start a new idea',
          'Keep all 5 and hope to finish',
        ],
        answer: 1,
        explain: 'A small app that works is better than a big app that crashes. Move extra features to NICE.',
      },
      {
        q: 'During a user test, the tester gets confused. What should you do?',
        options: [
          'Grab the phone and show them how',
          'Explain the app before they start',
          'Stay quiet, write down where they got stuck, and fix it later',
          'Tell them they are using it wrong',
        ],
        answer: 2,
        explain: 'Confusion is useful information. Real users will not have you there, so the app must explain itself.',
      },
      {
        q: 'items is an empty list. refreshScreen runs "select list item(items, 1)" BEFORE checking the length. What happens?',
        options: ['It shows "Nothing here yet"', 'The app shows an error, because there is no item 1', 'It shows item 0', 'Nothing happens'],
        answer: 1,
        explain: 'Always check for an empty list first. Selecting from an empty list is an error.',
      },
    ],
    checks: [
      {
        kind: 'anyComponent',
        types: ['Camera', 'ImagePicker', 'Player', 'SoundRecorder', 'Canvas'],
        label: 'Uses at least one media component',
      },
      {
        kind: 'anyBlock',
        types: ['lists_create_with', 'lists_add_items', 'lists_select_item', 'lists_pick_random_item'],
        label: 'Uses a list',
      },
      { kind: 'anyBlock', types: ['procedures_defnoreturn', 'procedures_defreturn'], label: 'Defines a procedure' },
      { kind: 'block', type: 'controls_if', label: 'Uses conditionals' },
      { kind: 'totalBlocks', min: 40, label: 'Has at least 40 blocks' },
    ],
    teacherNotes:
      'Seven periods: 1 pick/pitch/plan, 3 sprints, 1 stuck-protocol buffer or catch-up, 1 user test, 1 polish. Approve the planner card before coding; steer multiplayer or online ideas toward a single-phone MVP. Every idea card uses only media-path and core skills plus the Toolbox step. Builder/Navigator roles swap each sprint and are logged in the contribution log; read it alongside the .aia check, which proves concepts are present but not who built them. Weigh the pitch, plan and test notes as process evidence.',
  },
]
