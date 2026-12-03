import type { Lesson } from '../types'

type Idea = NonNullable<Lesson['ideas']>[number]

/** Capstone idea cards for each market and studio path: MARKET_IDEAS[marketId][path] */
export const MARKET_IDEAS: Record<string, Record<'games' | 'media' | 'tools', Idea[]>> = {
  students: {
    games: [
      {
        title: 'Homework Dash',
        pitch: 'Students on a study break steer a backpack to catch homework pages and dodge distractions.',
        uses: ['Canvas', 'ImageSprite', 'collisions', 'score and lives'],
        stretch: 'Save the best score with TinyDB.',
        markets: ['students'],
      },
      {
        title: 'Answer Bounce',
        pitch: 'Students practice math facts by bouncing a ball into the zone with the right answer.',
        uses: ['Ball', 'collisions', 'score', 'Clock'],
        stretch: 'Give each question a ten-second limit with the Clock.',
        markets: ['students'],
      },
    ],
    media: [
      {
        title: 'Sound Flashcards',
        pitch: 'Students record a question and its answer aloud, then play them back to study.',
        uses: ['SoundRecorder', 'Player', 'lists', 'ListView'],
        stretch: 'Add a button that plays a random card.',
        markets: ['students'],
      },
      {
        title: 'Diagram Labeler',
        pitch: 'Students take a photo of a textbook diagram and draw their own labels on it.',
        uses: ['Camera', 'Canvas drawing', 'Slider'],
        stretch: 'Add color buttons so each label type has its own color.',
        markets: ['students'],
      },
    ],
    tools: [
      {
        title: 'Homework Tracker',
        pitch: 'Students type each assignment, pick its due date, and check it off when it is done.',
        uses: ['TextBox', 'DatePicker', 'CheckBox', 'TinyDB'],
        stretch: 'Show a Notifier message when everything is checked off.',
        markets: ['students'],
      },
      {
        title: 'Study Log',
        pitch: 'Students choose a subject, type minutes studied, and see a saved total for each subject.',
        uses: ['Spinner', 'TextBox', 'validation', 'TinyDB'],
        stretch: 'Add a second screen that shows the subject studied least.',
        markets: ['students'],
      },
    ],
  },
  families: {
    games: [
      {
        title: 'Tidy Up Time',
        pitch: 'Kids at home tap toys to put them away before the timer ends, as chore practice.',
        uses: ['Canvas', 'ImageSprite', 'Clock', 'score'],
        stretch: 'Save the fastest time with TinyDB.',
        markets: ['families'],
      },
      {
        title: 'Grocery Catch',
        pitch: 'Families catch the foods on the shopping list in a cart and skip everything else.',
        uses: ['ImageSprite', 'motion', 'collisions', 'score and lives'],
        stretch: 'Make the food fall faster every ten points.',
        markets: ['families'],
      },
    ],
    media: [
      {
        title: 'Family Voice Notes',
        pitch: 'Family members record short voice messages for each other and pick one from a list.',
        uses: ['SoundRecorder', 'Player', 'lists', 'ListView'],
        stretch: 'Add a button that deletes the selected message.',
        markets: ['families'],
      },
      {
        title: 'Memory Scrapbook',
        pitch: 'Families take a photo at a trip or event and draw a caption on it.',
        uses: ['Camera', 'ImagePicker', 'Canvas drawing', 'Slider'],
        stretch: 'Add stamps, such as hearts and stars, that you tap to place.',
        markets: ['families'],
      },
    ],
    tools: [
      {
        title: 'Chore Chart',
        pitch: 'Parents give each chore to a family member, and kids tick it when it is finished.',
        uses: ['Spinner', 'CheckBox', 'TinyDB', 'Notifier'],
        stretch: 'Count finished chores for each person on a second screen.',
        markets: ['families'],
      },
      {
        title: 'Trip Packer',
        pitch: 'Families build a packing list before a trip and check off items as they pack.',
        uses: ['TextBox', 'CheckBox', 'DatePicker', 'TinyDB'],
        stretch: 'Show how many days are left until the trip.',
        markets: ['families'],
      },
    ],
  },
  pets: {
    games: [
      {
        title: 'Fetch Frenzy',
        pitch: 'Dog owners guide a dog to catch falling balls and stay away from puddles.',
        uses: ['Canvas', 'ImageSprite', 'collisions', 'score and lives'],
        stretch: 'Save the high score with TinyDB.',
        markets: ['pets'],
      },
      {
        title: 'Safe Snack',
        pitch: 'New pet owners learn safe foods by steering a cat to good treats and away from harmful ones.',
        uses: ['ImageSprite', 'motion', 'collisions', 'score'],
        stretch: 'Show the name of each harmful food when the cat touches it.',
        markets: ['pets'],
      },
    ],
    media: [
      {
        title: 'Pet Photo Booth',
        pitch: 'Pet owners photograph their pet and draw hats, glasses and a name on top.',
        uses: ['Camera', 'Canvas drawing', 'Slider'],
        stretch: 'Let owners pick an old photo with ImagePicker.',
        markets: ['pets'],
      },
      {
        title: 'Trick Trainer',
        pitch: 'Pet owners record each voice command once, then play it the same way in every training session.',
        uses: ['SoundRecorder', 'Player', 'lists', 'ListView'],
        stretch: 'Count how many times each command was practiced.',
        markets: ['pets'],
      },
    ],
    tools: [
      {
        title: 'Pet Care Log',
        pitch: 'Pet owners check off feeding and walks each day and save the date of the next vet visit.',
        uses: ['CheckBox', 'DatePicker', 'TinyDB', 'Notifier'],
        stretch: 'Add a Spinner so the log works for more than one pet.',
        markets: ['pets'],
      },
      {
        title: 'Walk Mapper',
        pitch: 'Dog owners mark good walking spots on a map and save a note about each one.',
        uses: ['LocationSensor', 'Map', 'TextBox', 'TinyDB'],
        stretch: 'Add a second screen that lists every saved spot.',
        markets: ['pets'],
      },
    ],
  },
  athletes: {
    games: [
      {
        title: 'Penalty Kick',
        pitch: 'Soccer players flick a ball past a moving goalkeeper to practice their aim.',
        uses: ['Ball', 'ImageSprite', 'motion', 'collisions'],
        stretch: 'Make the goalkeeper faster after every goal.',
        markets: ['athletes'],
      },
      {
        title: 'Reaction Drill',
        pitch: 'Athletes tap targets that appear in random places to train fast reactions before practice.',
        uses: ['Canvas', 'ImageSprite', 'Clock', 'TinyDB high score'],
        stretch: 'Add a hard mode where targets disappear sooner.',
        markets: ['athletes'],
      },
    ],
    media: [
      {
        title: 'Play Sketcher',
        pitch: 'Coaches draw plays on a picture of the field to show their team.',
        uses: ['ImagePicker', 'Canvas drawing', 'Slider'],
        stretch: 'Add two colors, one for each team.',
        markets: ['athletes'],
      },
      {
        title: 'Warm-Up Caller',
        pitch: 'Team captains record their voice for each warm-up drill and play the drills in order.',
        uses: ['SoundRecorder', 'Player', 'lists', 'ListView'],
        stretch: 'Play the next drill automatically when one finishes.',
        markets: ['athletes'],
      },
    ],
    tools: [
      {
        title: 'Practice Log',
        pitch: 'Athletes pick a drill, type the minutes, and see their total practice time.',
        uses: ['Spinner', 'TextBox', 'validation', 'TinyDB'],
        stretch: 'Add a DatePicker so each entry has a date.',
        markets: ['athletes'],
      },
      {
        title: 'Team Scorekeeper',
        pitch: 'Coaches keep score for two teams and save each final result with its date.',
        uses: ['TextBox', 'DatePicker', 'TinyDB', 'multiple screens'],
        stretch: 'Show wins and losses for the season on the second screen.',
        markets: ['athletes'],
      },
    ],
  },
  gamers: {
    games: [
      {
        title: 'Brick Breaker',
        pitch: 'Gamers bounce a ball off a paddle to clear every brick during a short break.',
        uses: ['Canvas', 'Ball', 'ImageSprite', 'collisions'],
        stretch: 'Add a second level with a faster ball.',
        markets: ['gamers'],
      },
      {
        title: 'Space Dodger',
        pitch: 'Gamers drag a ship to dodge falling rocks and try to beat their own high score.',
        uses: ['ImageSprite', 'motion', 'Clock', 'TinyDB high score'],
        stretch: 'Add a shield item that gives one extra life.',
        markets: ['gamers'],
      },
    ],
    media: [
      {
        title: 'Soundboard Pro',
        pitch: 'Gamers pick a sound effect from a list and play it while they play.',
        uses: ['Player', 'lists', 'ListView', 'Slider'],
        stretch: 'Let gamers record their own sound with SoundRecorder.',
        markets: ['gamers'],
      },
      {
        title: 'Avatar Maker',
        pitch: 'Gamers take a selfie and draw on it to make their own player picture.',
        uses: ['Camera', 'Canvas drawing', 'Slider'],
        stretch: 'Add an eraser and a clear button.',
        markets: ['gamers'],
      },
    ],
    tools: [
      {
        title: 'High Score Book',
        pitch: 'Gamers save their best score for each game they play and look it up later.',
        uses: ['Spinner', 'TextBox', 'validation', 'TinyDB'],
        stretch: 'Save a score only when it beats the old one.',
        markets: ['gamers'],
      },
      {
        title: 'Game Night Picker',
        pitch: 'Gamers enter the games they own, and the app picks one at random to play.',
        uses: ['TextBox', 'validation', 'Notifier', 'TinyDB'],
        stretch: 'Add a CheckBox to leave out games played last time.',
        markets: ['gamers'],
      },
    ],
  },
  creators: {
    games: [
      {
        title: 'Color Catch',
        pitch: 'Young artists catch the paint drops that match the color shown at the top.',
        uses: ['Canvas', 'ImageSprite', 'collisions', 'score and lives'],
        stretch: 'Change the target color every 15 seconds with the Clock.',
        markets: ['creators'],
      },
      {
        title: 'Beat Tapper',
        pitch: 'Musicians tap each note as it reaches the line, to practice a steady beat.',
        uses: ['ImageSprite', 'motion', 'Clock', 'score'],
        stretch: 'Add a faster speed for skilled players.',
        markets: ['creators'],
      },
    ],
    media: [
      {
        title: 'Idea Sketchpad',
        pitch: 'Artists draw a quick idea with a brush whose size and color they control.',
        uses: ['Canvas drawing', 'Slider', 'ImagePicker'],
        stretch: 'Draw on top of a photo taken with the Camera.',
        markets: ['creators'],
      },
      {
        title: 'Riff Recorder',
        pitch: 'Musicians record a song idea quickly and replay any idea from a list.',
        uses: ['SoundRecorder', 'Player', 'lists', 'ListView'],
        stretch: 'Let musicians type a name for each recording.',
        markets: ['creators'],
      },
    ],
    tools: [
      {
        title: 'Show Planner',
        pitch: 'Band members save each show with its date and place and check off songs to rehearse.',
        uses: ['TextBox', 'DatePicker', 'CheckBox', 'TinyDB'],
        stretch: 'Show the place of the next show on a Map.',
        markets: ['creators'],
      },
      {
        title: 'Idea Vault',
        pitch: 'Artists type an idea, choose its type, and save it to read later.',
        uses: ['TextBox', 'Spinner', 'TinyDB', 'multiple screens'],
        stretch: 'Show only the ideas of one type.',
        markets: ['creators'],
      },
    ],
  },
  shops: {
    games: [
      {
        title: 'Order Rush',
        pitch: 'Cafe customers play while they wait: catch the right foods to fill an order.',
        uses: ['Canvas', 'ImageSprite', 'collisions', 'score'],
        stretch: 'Add a Clock so each order has a time limit.',
        markets: ['shops'],
      },
      {
        title: 'Shelf Stacker',
        pitch: 'Shop customers drag falling boxes onto the right shelf before the timer ends.',
        uses: ['ImageSprite', 'motion', 'Clock', 'TinyDB high score'],
        stretch: 'Add a third shelf and a third kind of box.',
        markets: ['shops'],
      },
    ],
    media: [
      {
        title: 'Picture Menu',
        pitch: 'Cafe customers tap an item in a list to see its photo and price.',
        uses: ['ImagePicker', 'lists', 'ListView'],
        stretch: 'Let the owner add a new item with the Camera.',
        markets: ['shops'],
      },
      {
        title: 'Sale Sign Maker',
        pitch: 'Shop owners photograph a product and draw a sale price on it for the window.',
        uses: ['Camera', 'Canvas drawing', 'Slider'],
        stretch: 'Add three ready-made sign colors to choose from.',
        markets: ['shops'],
      },
    ],
    tools: [
      {
        title: 'Order Pad',
        pitch: 'Cafe workers pick an item and a size, type how many, and see the total price.',
        uses: ['Spinner', 'TextBox', 'validation', 'Notifier'],
        stretch: 'Save the orders of the day with TinyDB.',
        markets: ['shops'],
      },
      {
        title: 'Stock Counter',
        pitch: 'Shop owners type how many of each product are left and get a warning when one is low.',
        uses: ['TextBox', 'validation', 'Notifier', 'TinyDB'],
        stretch: 'List every low product on a second screen.',
        markets: ['shops'],
      },
    ],
  },
  community: {
    games: [
      {
        title: 'River Rescue',
        pitch: 'Park volunteers teach neighbors about clean water: catch the litter before it reaches the river.',
        uses: ['Canvas', 'ImageSprite', 'collisions', 'score and lives'],
        stretch: 'Save the high score with TinyDB.',
        markets: ['community'],
      },
      {
        title: 'Recycle Sort',
        pitch: 'Club members drag each falling item into the recycling bin or the trash bin.',
        uses: ['ImageSprite', 'motion', 'collisions', 'Clock'],
        stretch: 'Add a compost bin and food items.',
        markets: ['community'],
      },
    ],
    media: [
      {
        title: 'Event Poster',
        pitch: 'Club leaders pick a photo and draw the event name and date on it.',
        uses: ['ImagePicker', 'Canvas drawing', 'Slider'],
        stretch: 'Add a button that changes the text color.',
        markets: ['community'],
      },
      {
        title: 'Story Booth',
        pitch: 'Neighbors record short stories about their town, and visitors pick one to hear.',
        uses: ['SoundRecorder', 'Player', 'lists', 'ListView'],
        stretch: 'Add a photo of each storyteller with the Camera.',
        markets: ['community'],
      },
    ],
    tools: [
      {
        title: 'Club Sign-Up',
        pitch: 'Club leaders collect the name and grade of each new member, and blank entries are refused.',
        uses: ['TextBox', 'Spinner', 'validation', 'TinyDB'],
        stretch: 'Show the number of members on a second screen.',
        markets: ['community'],
      },
      {
        title: 'Cleanup Map',
        pitch: 'Volunteers mark places that need cleaning on a map and check them off afterward.',
        uses: ['LocationSensor', 'Map', 'CheckBox', 'TinyDB'],
        stretch: 'Add a TextBox for a note about each place.',
        markets: ['community'],
      },
    ],
  },
}

/** A short customer brief per market, used on the capstone Mission stage. */
export const MARKET_BRIEFS: Record<string, { customer: string; problem: string; questions: string[] }> = {
  students: {
    customer: 'A 7th grader with homework in five subjects and a test every week',
    problem: 'They forget what is due, and they do not know what to study first.',
    questions: [
      'How do you remember what homework is due?',
      'What is the hardest part of studying for a test?',
      'When did you last forget an assignment, and why?',
    ],
  },
  families: {
    customer: 'A parent of three kids who plans the chores, meals and weekend trips',
    problem: 'Chores are not shared fairly, and nobody remembers who agreed to do what.',
    questions: [
      'Which chore causes the most arguments at home?',
      'How does your family remember events and plans?',
      'What do you forget most often before a trip?',
    ],
  },
  pets: {
    customer: 'A family with a young dog that four people feed and walk',
    problem: 'Nobody knows if the dog was already fed or walked, or when the next vet visit is.',
    questions: [
      'How do you know if your pet was already fed today?',
      'What is hard about caring for your pet every day?',
      'What do you want to teach your pet next?',
    ],
  },
  athletes: {
    customer: 'A coach who runs practice for 12 players twice a week',
    problem: 'The coach cannot keep track of scores, drill times and who practiced what.',
    questions: [
      'What do you write down during a practice or a game?',
      'Which drill is hardest to time or count?',
      'How do you know that you are getting better?',
    ],
  },
  gamers: {
    customer: 'A student who plays phone games for ten minutes on the bus',
    problem: 'Most games take too long to start, or they get boring after a few rounds.',
    questions: [
      'What makes you play a game again and again?',
      'When do you stop playing a game for good?',
      'How long do you usually play at one time?',
    ],
  },
  creators: {
    customer: 'A student in the school band who also draws comics at home',
    problem: 'Good ideas arrive at bad times and are forgotten before they are recorded or drawn.',
    questions: [
      'What do you do when you get an idea away from home?',
      'What part of practicing is the least fun?',
      'How do you show your work to other people?',
    ],
  },
  shops: {
    customer: 'The owner of a small cafe with two workers and many regular customers',
    problem: 'Orders are written on paper, and popular items run out with no warning.',
    questions: [
      'How do you take orders when the shop is busy?',
      'How do you know when a product is running low?',
      'What do you do to bring customers back?',
    ],
  },
  community: {
    customer: 'A club leader who runs a meeting for 20 members every week',
    problem: 'Sign-up sheets get lost, and nobody is sure who came or what the group decided.',
    questions: [
      'How do people sign up for your club or event?',
      'How do you count who came to each meeting?',
      'How does your group decide between two ideas?',
    ],
  },
}
