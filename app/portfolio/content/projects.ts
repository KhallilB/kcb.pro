import type { Project } from '../domain/types'

const waveboardCommunity = 'https://github.com/KhallilB/waveboard-community'

export const projects: Project[] = [
  {
    slug: 'gallery',
    listed: false,
    kind: 'site',
    title: 'The Gallery',
    summary: 'This site. My work as a simple list, or as a 3D book drawn in code.',
    about:
      'You’re looking at it. The same pages come in two forms: a plain list, and a 3D book you can flip through. Nothing in the book is a 3D model: the leather, the brass, the gem and the paper grain are all drawn in code, and the only pictures are the screenshots tipped into the project chapters.',
    status: 'in-progress',
    startsOn: '2026-10-19',
    order: 0,
    role: 'Design and engineering',
    stack: ['React 19', 'Vite', 'React Router', 'Three.js', 'Cloudflare Pages'],
    domain: 'Static sites, 3D on the web and page speed.',
    signature: 'Every status has a date next to it, so you can tell how current it is.',
    links: [{ label: 'Source', href: 'https://github.com/KhallilB/kcb.pro' }],
    brief: [
      {
        heading: 'Why it exists',
        body: [
          'I wanted a portfolio that shows work while it’s still happening, and I wanted it to feel like something. So the home page is a book you can open and leaf through. If your browser can’t draw it, you get the same pages as a plain list.',
        ],
      },
      {
        heading: 'The book',
        body: [
          'The book is about 1,600 lines of JavaScript on top of Three.js. Nothing arrives as a 3D model. When it loads, it paints the cover, the paper and every page of text onto canvases, using the same content as the rest of the site.',
          'The one exception is the screenshots. A project chapter tips its first shot in as a plate, framed and ruled like a printed one, and the page waits for it rather than showing a gap. A project with no screenshot yet simply has no plate.',
          'Its own code comes to 30 KB gzipped, or 159 KB with Three.js. It doesn’t download until it’s needed. If you start on the list, it loads quietly in the background, so switching to 3D only has to set up the scene.',
          'On my laptop, the book shows up about 2 seconds after the page opens. It used to take almost 4. Most of that time went into painting the cloth texture as roughly 40,000 tiny squares. Now it’s one small image, scaled up, and each page is painted at most twice on load instead of three times.',
        ],
      },
      {
        heading: 'The plain site',
        body: [
          'Every page is turned into plain HTML when the site is built. It loads fast and reads fine with JavaScript turned off. The home page is under 2 KB of HTML gzipped, and the whole thing, book included, is about 400 KB. Once it reaches your browser, React takes over. If your browser can’t do WebGL, you get the list, never a broken book.',
          'All the content lives in a few typed files, and the build checks them before anything goes live. If a field is missing, filler text was left in, or a study points at a hidden project, the build stops.',
          'The look comes from the book: Cinzel for headings, EB Garamond for reading, warm parchment, and one deep green for links. The CSS is written by hand and runs off a single file of design tokens.',
        ],
      },
      {
        heading: 'What comes next',
        body: [
          'Each project now publishes a small file of its own results, and this site reads it: the journey across the top of a project page, and the full record underneath, both come from that file rather than from anything I typed here. A project that stops publishing says so instead of showing an old number.',
          'Next I want demos you can try on the page itself, a map of how the projects feed each other, and a way to scroll back through a project’s history rather than only seeing where it stands today.',
        ],
      },
    ],
  },
  {
    slug: 'waveboard',
    field: { colour: 'ultra', mark: 'wave' },
    kind: 'endeavor',
    title: 'Waveboard',
    media: [
      {
        kind: 'video',
        src: '/media/waveboard-walkthrough.webm',
        poster: '/media/waveboard-board.png',
        alt: 'A 110-second walkthrough of Waveboard on a sample project: blocked work, waves, a review, a merge, and the next task starting.',
        width: 1600,
        height: 900,
      },
      {
        kind: 'image',
        src: '/media/waveboard-board.png',
        width: 1600,
        height: 900,
        alt: 'Wave 1 tasks marked parallel-safe or locked, with blocked tasks below and release progress on the right.',
        caption: 'The work board shows which tasks can start together.',
      },
      {
        kind: 'image',
        src: '/media/waveboard-review-workbench.png',
        width: 1680,
        height: 945,
        alt: 'Acceptance checks for ACME-2 beside review findings and the diff for pull request 14.',
        caption: 'The review workbench puts findings beside the code they refer to.',
      },
      {
        kind: 'image',
        src: '/media/waveboard-dependency-graph.png',
        width: 1600,
        height: 900,
        alt: 'Task ACME-5 beside a dependency graph showing its two blockers, ACME-2 and ACME-3.',
        caption: 'The dependency graph shows what has to finish before a blocked task can start.',
      },
    ],
    summary: 'A local board for what’s ready to start and what’s blocked.',
    about:
      'Waveboard helps people manage software projects when several tasks can move at once. It gives developers and coding agents a shared plan for a release. They can see where an extra pair of hands would help and which decisions are holding up other work.',
    status: 'in-progress',
    startsOn: '2026-11-19',
    order: 1,
    rank: 1,
    role: 'Design and engineering',
    stack: ['TypeScript', 'Node.js', 'React', 'Git', 'MCP'],
    domain: 'Developer tools, dependency graphs, and local workflows.',
    signature: 'See which tasks can run in parallel and which one is holding up the rest.',
    links: [
      { label: 'Quickstart', href: waveboardCommunity + '#30-second-quick-start' },
      { label: 'Architecture', href: waveboardCommunity + '/blob/main/docs/architecture.md' },
      { label: 'Source', href: waveboardCommunity },
    ],
    brief: [
      {
        heading: 'In practice',
        body: [
          'Consider a team adding search and sharing to a notes app. One developer can build the search box while another works on sharing. Deciding which notes belong in the results depends on who has permission to read them. The board makes that dependency visible, so the team can split the work and agree on the sharing rule before the two pieces meet.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'A team breaks a milestone into tasks and marks which ones depend on others. Waveboard groups the work that can start together into a wave. Finishing a task shows what it unlocks. The team can also see when two ready tasks touch the same part of the project and choose who goes first.',
          'The plan stays with the project. When someone hands a task to another developer or starts a fresh agent session, the brief still says what needs to happen and how to tell when it is done.',
        ],
      },
      {
        heading: 'What comes next',
        body: [
          'The next goal is to help a project lead decide where to step in. If a release is waiting on one task, the board should show who has it, when they last reported progress, and what the rest of the team can do meanwhile.',
        ],
      },
    ],
  },
  {
    slug: 'kbui',
    field: {
      colour: 'verm',
      mark: 'switch',
      playground: 'https://kbui.kcb.pro/playground/?embed=compact',
    },
    kind: 'endeavor',
    title: 'kbui',
    summary: 'A React library for forms, tables, and dialogs.',
    about:
      'kbui is a React component library for building interfaces from shared parts such as buttons, fields, and dialogs. It gives developers and coding agents the same starting point. Each component has a written guide, working examples, and code that shows how to use it.',
    status: 'in-progress',
    startsOn: '2026-10-16',
    order: 2,
    rank: 2,
    repo: 'KhallilB/kbui',
    goal: 'One design system every project shares, with its rules checked by the build.',
    role: 'Design and engineering',
    stack: ['TypeScript', 'CSS', 'React 19', 'Base UI', 'Storybook'],
    domain: 'Design tokens, accessible components and automated design checks.',
    signature:
      'If a bulk action fails, the shared table keeps your selection so you can try again.',
    links: [
      { label: 'Playground', href: 'https://kbui.kcb.pro/playground/#playground' },
      { label: 'Package', href: 'https://www.npmjs.com/package/@kb.ui/react' },
      { label: 'Source', href: 'https://github.com/KhallilB/kbui' },
    ],
    media: [
      {
        kind: 'image',
        src: '/media/kbui-overview.webp',
        alt: 'The kbui site: a headline reading “Click around. Make something.” beside a day-planner card built from kbui components.',
        width: 1440,
        height: 900,
        caption:
          'kbui.kcb.pro. The planner on the right is built from the library itself.',
      },
      {
        kind: 'image',
        src: '/media/kbui-components.webp',
        alt: 'A grid of component cards, each with a name, a sentence, a category and a count of examples.',
        width: 1440,
        height: 900,
        caption:
          'Every component in the library, filed by what you would use it for.',
      },
      {
        kind: 'image',
        src: '/media/kbui-example.webp',
        alt: 'A Button example: a row of states, a live preview on the left, and the code for it on the right.',
        width: 1440,
        height: 711,
        caption:
          'Each component page runs its own examples, and shows the code for the state you picked.',
      },
    ],
    brief: [
      {
        heading: 'In practice',
        body: [
          'Suppose a coding agent needs to add a Save button to a form. The button guide names the option for a save in progress and shows how to use it. The agent can use that example to keep the button focused and prevent a second click from submitting the form twice. The same format helps a developer check the result.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'An app imports the components it needs. kbui supplies their appearance and behavior. The app supplies the meaning. For example, the button handles what happens to the control during a save. The app decides what to save and what message to show if the save fails.',
          'For a larger task, a recipe shows how to combine those parts. A developer or agent can copy a form, adapt its fields, and connect it to the project’s own data.',
        ],
      },
      {
        heading: 'What comes next',
        body: [
          'kbui’s next goal is to help coding agents build screens that look and behave consistently. Short planning guides would start with the task a person needs to complete, then show which components to use and how to put them together. Two agents building different forms could follow the same design rules for where labels go, how much space fields need, and where errors appear.',
        ],
      },
    ],
  },
  {
    slug: 'showcast',
    field: { colour: 'gold', mark: 'viewfinder' },
    kind: 'endeavor',
    title: 'Showcast',
    summary: 'Record a product walkthrough you can run again when the app changes.',
    about:
      'Showcast helps developers and coding agents turn a running web app into a captioned walkthrough video from a short script. Instead of recording screens by hand and editing clips after every change, a team can describe the steps once and regenerate clean demos whenever the product moves.',
    status: 'in-progress',
    startsOn: '2026-12-08',
    order: 3,
    rank: 3,
    role: 'Design and engineering',
    stack: ['TypeScript', 'Playwright', 'Chromium'],
    domain: 'Browser automation and video recording.',
    signature: 'Run the same walkthrough against the next version of your app.',
    links: [
      { label: 'Examples', href: 'https://github.com/KhallilB/showcast/tree/main/examples' },
      { label: 'Source', href: 'https://github.com/KhallilB/showcast' },
    ],
    media: [
      {
        kind: 'video',
        src: '/media/showcast/api-monitor.webm',
        mp4: '/media/showcast/api-monitor.mp4',
        poster: '/media/showcast/api-monitor.jpg',
        captions: '/media/showcast/api-monitor.vtt',
        caption: 'Pulse API Monitor',
        alt: 'Pulse filters checkout requests, traces a slow payment, and sets an alert.',
        width: 1280,
        height: 720,
      },
      {
        kind: 'video',
        src: '/media/showcast/room-planner.webm',
        mp4: '/media/showcast/room-planner.mp4',
        poster: '/media/showcast/room-planner.jpg',
        captions: '/media/showcast/room-planner.vtt',
        caption: 'Plot Room Planner',
        alt: 'Plot selects a desk on a tablet floor plan, checks chair clearance, and switches on a lamp.',
        width: 1280,
        height: 720,
      },
      {
        kind: 'video',
        src: '/media/showcast/trail-guide.webm',
        mp4: '/media/showcast/trail-guide.mp4',
        poster: '/media/showcast/trail-guide.jpg',
        captions: '/media/showcast/trail-guide.vtt',
        caption: 'Trek Trail Guide',
        alt: 'Trek opens Kestrel Lookout on a phone, checks the climb and trail conditions, and saves the map offline.',
        width: 1080,
        height: 1920,
      },
    ],
    brief: [
      {
        heading: 'In practice',
        body: [
          'Manual product demos go stale quickly: a layout tweak or renamed button means re-recording every take across desktop, tablet, and phone. Showcast replaces those one-off takes with scripts that run against the live app at each responsive breakpoint. The three recordings here show that range: Pulse traces a slow checkout request on a desktop dashboard, Plot checks chair clearance on a tablet floor plan, and Trek walks a hiker through saving a trail on a phone, each with smooth camera movement and captions that stay clear of the interface.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'A developer, or a coding agent using the bundled skill, writes a TypeScript script that picks the frame size, device breakpoint, and pacing, then drives the app with Playwright: clicking, typing, zooming to a detail, and narrating each step. Showcast mounts the live app inside a framed Chromium stage, draws the cursor and caption bar around it, and captures the video alongside optional background music.',
          'Each run outputs ready-to-publish MP4 and WebM files, a WebVTT caption track, a timestamped script, and keyframe stills extracted after the take so live animations never stutter. Those stills let a person or agent check every step for clipped layouts or broken states before shipping the video, and rerunning the script refreshes the whole bundle when the app changes.',
        ],
      },
      {
        heading: 'What comes next',
        body: [
          'The next goal is keeping walkthrough scripts steady across redesigns. A practical test will be rerunning an existing demo after a layout or copy change to see which steps still land cleanly, which selectors break, and whether a coding agent can repair the script using the extracted keyframes.',
        ],
      },
    ],
  },
  {
    slug: 'deck-workshop',
    kind: 'endeavor',
    listed: false,
    title: 'Deck Workshop',
    summary: 'Change your Hearthstone deck and find out whether the change helped.',
    about:
      'A desktop app that saves every version of your Hearthstone deck, records each game you play against the version you played it with, and tells you honestly whether a change made things better.',
    status: 'in-progress',
    startsOn: '2026-09-20',
    order: 1,
    role: 'Design and engineering',
    stack: ['Tauri 2', 'Rust', 'Svelte 5', 'TypeScript', 'SQLite'],
    domain:
      'Desktop apps that keep your data on your own machine, reading a game’s log as it is written, and statistics that stay honest with only a few games to go on.',
    signature:
      'The version timeline: your deck’s history as a line of versions, each showing its games, its record and how sure that record is.',
    links: [],
    brief: [
      {
        heading: 'The problem',
        body: [
          'Most players tweak their decks by feel and overwrite the old list, so they never really know whether the last change helped. Deck Workshop saves each change as a new version, files every game under the version that played it, and shows what the change actually did, including how uncertain that is.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'Paste in a deck code or build a deck from scratch, then mark the cards it is built around. Try out a change and see, before you commit to it, how it shifts your mana curve, your early turns and your chances of drawing key cards. Then go and play. The app reads the game’s log in the background and files each game under the right version. Afterwards, compare any two versions in plain language, and keep the change or go back.',
        ],
      },
      {
        heading: 'The key piece',
        body: [
          'The version timeline. Every change is a point on a line. Trying something out starts a side branch, keeping it joins the branch back in, and going back moves you to an earlier point. Each point shows its games, its win–loss record and a range for how confident that record is. With too few games, it says “not enough games yet” instead of showing a percentage it can’t back up.',
        ],
      },
      {
        heading: 'What I’ll learn',
        body: [
          'Watching a file from Rust as the game writes to it. Turning a stream of raw log lines into a clean history of each game. Reading and writing Hearthstone’s compact deck codes. Working out the exact odds of drawing a card. And statistics that refuse to invent a win rate from twelve games.',
        ],
      },
      {
        heading: 'Hard parts',
        body: [
          'Rust handles the files and the log watching, inside a Tauri 2 desktop shell. The log reader has to cope with half-written lines, the game restarting and patches that change the log format. The same Svelte interface also builds for the browser using sample data, so this site can show a working demo.',
        ],
      },
      {
        heading: 'Use of AI',
        body: [
          'Optional, and it can only read. You can ask a model to explain a comparison: one running on your own machine through Ollama, one cloud provider, or any compatible service. It reads your deck and games through a small set of tools, points to the games it used, and never changes a deck, crafts or disenchants cards, or claims to know a card it hasn’t seen.',
        ],
      },
      {
        heading: 'How I’ll test it',
        body: [
          'The log reader is checked against recorded real logs. Deck codes are checked to come back exactly as they went in. Draw odds are compared with values worked out by hand. Saved-data upgrades get their own tests, the browser build is clicked through automatically, and quick checks run on macOS and Windows. Every push already runs formatting, structure, type and test checks, plus a check that every piece of work traces back to a planned task.',
        ],
      },
      {
        heading: 'Data and rights',
        body: [
          'Card data comes from HearthstoneJSON. There is no Blizzard card art in the code or the demo; cards appear as text. Hearthstone is named only to say what the app works with.',
        ],
      },
      {
        heading: 'First milestone',
        body: [
          'Paste a deck code, save it as version one, and see its mana curve and the odds of each opening hand, in the browser version using sample cards.',
        ],
      },
    ],
  },
  {
    slug: 'mugen-arena',
    kind: 'endeavor',
    title: 'Mugen Arena',
    summary: 'A 3D fighting game where each fighter is a folder you drop in.',
    about:
      'A 3D fighting game that runs in your browser. Each fighter is a folder holding its model, its moves and how the computer plays it. Drop a new one in and it can fight anyone on the roster, however tall either of them is.',
    status: 'in-progress',
    startsOn: '2026-10-23',
    listed: false,
    order: 3,
    repo: 'KhallilB/arena-mugen-3d',
    goal: 'A 3D arena fighter where each fighter is a folder you drop in, and the same inputs always play out the same match.',
    role: 'Design and engineering',
    stack: ['TypeScript', 'Three.js', 'Vite', 'Python', 'Blender'],
    domain:
      'Game simulation that plays out the same way every time. It runs on a fixed clock of 60 ticks a second, detects hits on the model’s own bones, and shares one set of animations across fighters from 1.15 m to 2.45 m tall.',
    signature:
      'The Fighter Factory. Pause a match, step through a move one frame at a time with its hit areas drawn on the model, then tweak the numbers and save them straight back to the fighter’s files.',
    links: [
      { label: 'Source', href: 'https://github.com/KhallilB/arena-mugen-3d' },
    ],
    brief: [
      {
        heading: 'The problem',
        body: [
          'M.U.G.E.N proved that people enjoy building fighters as much as playing them. But its fighters are 2D sprites described in hard-to-read files, and getting a move right takes a lot of trial and error. Many of them also use art nobody had permission to use.',
          'Mugen Arena keeps the part that worked, a fighter you can drop in as a folder, and brings it into 3D.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'Each fighter’s folder holds one 3D model and three plain files. One sets its stats. One describes its moves, with their frame timing and hit areas. The last one describes how the computer plays it.',
          'Every fighter also gets a shared library of 27 animations, covering walking, blocking and getting knocked down. The animations adjust to each fighter’s size, so a small fighter and a giant can still hit and grab each other.',
        ],
      },
      {
        heading: 'The key piece',
        body: [
          'The Fighter Factory. Press Tab during a match and the game pauses, so you can step through the current move one frame at a time. The wind-up, the hit and the recovery are colour-coded, and the areas where the fighter can hit and be hit are drawn right on the model.',
          'From there, you can change the move’s timing, damage or reach, or adjust how the computer plays. Save, and the change goes straight back into the fighter’s files.',
        ],
      },
      {
        heading: 'What comes next',
        body: [
          'First comes a one-day test with three fighters of very different heights. I want to know two things: does a hit land in both directions, and can the game hold 60 frames a second?',
          'After that come the arena and camera, the full set of moves, the Fighter Factory, and six launch fighters, each with its own computer opponent.',
        ],
      },
      {
        heading: 'Use of AI',
        body: [
          'AI can draft new fighters. A language model writes the files and a 3D generator makes the model. Nothing joins the roster until it passes a validator and I’ve signed off on it.',
        ],
      },
    ],
  },
  {
    slug: 'wander',
    kind: 'endeavor',
    listed: false,
    title: 'Wander',
    summary: 'A map of what is around you, then and now.',
    about:
      'A walking map that shows what a city’s open data knows about the street you are on: the trees, old photos, public art and local history.',
    status: 'planned',
    startsOn: '2027-04-12',
    order: 3,
    role: 'Design and engineering',
    stack: ['TypeScript', 'React 19', 'MapLibre GL', 'PMTiles', 'WebGPU'],
    domain: 'Drawing maps fast, and turning public city data into maps that work offline.',
    signature:
      'The layer dial: a thumb control that fades map layers in and out, paired with a slider that lines an old photo up with the street in front of you.',
    links: [],
    brief: [
      {
        heading: 'The problem',
        body: [
          'Map apps are great at answering “how do I get there?” Wander answers different questions: what is this place, what used to be here, and what kind of tree is that? It works in cities that publish enough open data to answer them.',
        ],
      },
      {
        heading: 'How it works',
        body: [
          'Open the map where you are standing and turn on the layers you care about: old and new photos side by side, street trees by species, public art, history from Wikipedia, and your own notes. Point your phone at the street to line an old photo up with today’s view. Save the places you visited as a walk and share it.',
        ],
      },
      {
        heading: 'The key piece',
        body: [
          'The layer dial: a round control that stacks see-through map layers, with each one faded in or out by your thumb. It works alongside the then-and-now slider, which uses your phone’s direction to line photos up with the street.',
        ],
      },
      {
        heading: 'Launch cities',
        body: [
          'New York, London, Paris, San Francisco and Melbourne. Every dataset’s licence is checked before work starts. Anywhere else gets a basic version: an OpenStreetMap base map, nearby Wikipedia articles, and geotagged photos from Wikimedia Commons.',
        ],
      },
      {
        heading: 'What I’ll learn',
        body: [
          'How map data is cut into tiles and drawn, how the round earth is flattened onto a screen, saving tiles for offline use, combining phone sensors to work out which way you are facing, and a build step that turns each city’s open data into ready-made map files.',
        ],
      },
      {
        heading: 'Hard parts',
        body: [
          'Each city becomes a single file of map tiles, built ahead of time. Maps draw with WebGPU where the browser supports it and fall back to WebGL elsewhere. If you refuse every sensor permission, you still get a plain, working map.',
        ],
      },
      {
        heading: 'Use of AI',
        body: [
          'None. Tree species, dates and history all come from published data, and every fact links back to the exact dataset and row it came from.',
        ],
      },
      {
        heading: 'How I’ll test it',
        body: [
          'The data pipeline is tested on small sample datasets. The logic that turns layers on and off gets its own tests, as do gestures using simulated touches. A full walk is tested with the network switched off, and panning the map has to stay within a time budget for each frame.',
        ],
      },
      {
        heading: 'First milestone',
        body: ['One city, the base map, the tree layer, and a panel that tells you about the place you tapped.'],
      },
    ],
  },
]
