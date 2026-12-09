import { DecisionChecklist } from '../components/DecisionChecklist'
import { RunDataTable, type RunPlatformSet } from '../components/RunDataTable'
import { Callout, ConfidenceTag, StudyLayout } from '../components/StudyLayout'
import { TraceChart } from '../components/TraceChart'
import rawTraceData from './trace-data.json'
import {
  PLATFORMS,
  TRACE_NOTES,
  traceChartConfig,
  type Platform,
} from './chart-configs'
import {
  MorphCompare,
  PressCompare,
  SheetCompare,
  SwipeCompare,
  ThrowCompare,
} from './demos'

const CHECKLIST_ITEMS = [
  {
    id: 'handoff',
    label: 'A drawer or sheet needs to share a drag with an inner scrolling list',
    need: 'explicit touch ownership',
  },
  {
    id: 'velocity',
    label: 'A dragged element should coast to a target based on flick speed',
    need: 'release-velocity projection',
  },
  {
    id: 'threshold',
    label: 'A swipe needs to arm past a threshold and trigger an action on release',
    need: 'explicit touch ownership',
  },
  {
    id: 'scrub',
    label: 'Users should be able to pull-to-dismiss or catch an animation mid-flight',
    need: 'interruptible springs',
  },
  {
    id: 'press',
    label: 'Buttons need a forgiving slide-off margin with slide-back recovery',
    need: 'explicit touch ownership',
  },
] as const

const RUN_SETS: readonly RunPlatformSet<Platform>[] = [
  {
    id: 'android',
    label: 'Chrome Android',
    meta: 'Canonical Run 2 (build f9cd4aa) · Pixel emulator, Chrome 124, 412 × 784 CSS px.',
    rows: [
      { id: 'ref-1', gesture: 'Press', build: 'Default HTML', control: 'Cut off at 264 ms', controlOk: false, outcome: 'Never showed pressed state', repeated: 'Yes' },
      { id: 'r-p-c', gesture: 'Press', build: 'Pure CSS', control: 'Yes', controlOk: true, outcome: 'Pressed to 95%, tap ignored', repeated: 'Fixed in run 2' },
      { id: 'r-p-e', gesture: 'Press', build: 'My Engine', control: 'Yes', controlOk: true, outcome: 'Pressed to 95%, activated', repeated: 'Fixed in run 2' },
      { id: 'ref-2', gesture: 'Bottom sheet', build: 'Default HTML', control: 'Cut off at 6 ms', controlOk: false, outcome: 'Stuck at Half', repeated: 'Yes' },
      { id: 'r-s-c', gesture: 'Bottom sheet', build: 'Pure CSS', control: 'Cut off at 7 ms', controlOk: false, outcome: 'Browser snapped to Full', repeated: 'Yes' },
      { id: 'r-s-e', gesture: 'Bottom sheet', build: 'My Engine', control: 'Yes (9/9 drags)', controlOk: true, outcome: 'Sprang smoothly to Full', repeated: 'Yes' },
      { id: 'ref-3', gesture: 'Corner throw', build: 'Default HTML', control: 'Yes', controlOk: true, outcome: 'Dropped to bottom left', repeated: 'Yes' },
      { id: 'r-t-c', gesture: 'Corner throw', build: 'Pure CSS', control: 'Yes', controlOk: true, outcome: 'Dropped to bottom left', repeated: 'Yes' },
      { id: 'r-t-e', gesture: 'Corner throw', build: 'My Engine', control: 'Yes', controlOk: true, outcome: 'Coasted into top left', repeated: 'Yes' },
      { id: 'ref-4', gesture: 'Swipe', build: 'Default HTML', control: 'Yes', controlOk: true, outcome: 'Static button, no swipe', repeated: 'Yes' },
      { id: 'r-w-c', gesture: 'Swipe', build: 'Pure CSS', control: 'Cut off at 10 ms', controlOk: false, outcome: 'Stopped at Archive (−88 px)', repeated: 'Yes' },
      { id: 'r-w-e', gesture: 'Swipe', build: 'My Engine', control: 'Yes (19/19 drags)', controlOk: true, outcome: 'Archived row (5 → 4)', repeated: 'Yes' },
      { id: 'ref-5', gesture: 'Card morph', build: 'Default HTML', control: 'Cut off at 6 ms', controlOk: false, outcome: 'Stayed frozen at 0 px', repeated: 'Yes' },
      { id: 'r-m-c', gesture: 'Card morph', build: 'Pure CSS', control: 'Cut off at 6 ms', controlOk: false, outcome: 'Stayed frozen at 0 px', repeated: 'Yes' },
      { id: 'r-m-e', gesture: 'Card morph', build: 'My Engine', control: 'Yes', controlOk: true, outcome: 'Pulled down & closed', repeated: 'Yes' },
    ],
  },
  {
    id: 'ios',
    label: 'iOS Safari',
    meta: 'Canonical Run 2 (build f9cd4aa) · iPhone 18 Pro simulator, Safari 27.2, 402 × 714 CSS px.',
    rows: [
      { id: 'i-p-d', gesture: 'Press', build: 'Default HTML', control: 'Yes (run 2 only)', controlOk: true, outcome: 'Never showed pressed state', repeated: 'Varied (see Limits)' },
      { id: 'i-p-c', gesture: 'Press', build: 'Pure CSS', control: 'Yes', controlOk: true, outcome: 'Pressed to 95%, tap ignored', repeated: 'Varied (see Limits)' },
      { id: 'i-p-e', gesture: 'Press', build: 'My Engine', control: 'Yes', controlOk: true, outcome: 'Pressed to 95%, activated', repeated: 'Yes' },
      { id: 'i-s-d', gesture: 'Bottom sheet', build: 'Default HTML', control: 'Cut off at 28 ms', controlOk: false, outcome: 'Stuck Half; list scrolled', repeated: 'Yes' },
      { id: 'i-s-c', gesture: 'Bottom sheet', build: 'Pure CSS', control: 'Cut off at 35 ms', controlOk: false, outcome: 'Browser snapped to Full', repeated: 'Yes' },
      { id: 'i-s-e', gesture: 'Bottom sheet', build: 'My Engine', control: 'Yes (7/7 drags)', controlOk: true, outcome: 'Sprang smoothly to Full', repeated: 'Yes' },
      { id: 'i-t-d', gesture: 'Corner throw', build: 'Default HTML', control: 'Yes', controlOk: true, outcome: 'Dropped to bottom left', repeated: 'Yes' },
      { id: 'i-t-c', gesture: 'Corner throw', build: 'Pure CSS', control: 'Yes', controlOk: true, outcome: 'Dropped to bottom left', repeated: 'Fixed in run 2' },
      { id: 'i-t-e', gesture: 'Corner throw', build: 'My Engine', control: 'Yes', controlOk: true, outcome: 'Coasted into top left', repeated: 'Yes' },
      { id: 'i-w-d', gesture: 'Swipe', build: 'Default HTML', control: 'Yes', controlOk: true, outcome: 'Static button, no swipe', repeated: 'Yes' },
      { id: 'i-w-c', gesture: 'Swipe', build: 'Pure CSS', control: 'Cut off at 30 ms', controlOk: false, outcome: 'Stopped at Archive (−88 px)', repeated: 'Yes' },
      { id: 'i-w-e', gesture: 'Swipe', build: 'My Engine', control: 'Yes (18/18 drags)', controlOk: true, outcome: 'Archived row (5 → 4)', repeated: 'Yes' },
      { id: 'i-m-d', gesture: 'Card morph', build: 'Default HTML', control: 'Yes', controlOk: true, outcome: 'Stayed frozen until Close', repeated: 'Yes' },
      { id: 'i-m-c', gesture: 'Card morph', build: 'Pure CSS', control: 'Yes', controlOk: true, outcome: 'Stayed frozen until Close', repeated: 'Yes' },
      { id: 'i-m-e', gesture: 'Card morph', build: 'My Engine', control: 'Yes', controlOk: true, outcome: 'Pulled down & closed', repeated: 'Yes' },
    ],
  },
]

function Ref({ n }: { n: number }) {
  return (
    <sup className="study-ref-mark">
      <a href={`#ref-${n}`}>[{n}]</a>
    </sup>
  )
}

export function NativeTouchBaseline() {
  return (
    <StudyLayout
      kicker="Touch lab · Experiment"
      title="Five phone gestures pure CSS still can't match"
      lede="I wanted a real baseline before writing a single line of gesture code. So I pushed modern CSS as far as it would go across five everyday phone gestures, recorded what happened on Chrome Android and iOS Safari, and compared it against a small touch-and-spring engine of my own."
      publishedOn="2026-12-09"
    >
      <Callout>
        Across all five gestures, pure CSS gets closer than I expected, then
        runs into a limit built into how browsers handle touch. My small
        touch-and-spring engine cleared all five on both Chrome Android and iOS
        Safari <ConfidenceTag level="verified" />.
      </Callout>

      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Gesture</th>
              <th>
                <span className="study-dot tone-css" aria-hidden="true" />
                Pure CSS
              </th>
              <th>
                <span className="study-dot tone-engine" aria-hidden="true" />
                My Engine
              </th>
              <th>Where CSS stops</th>
            </tr>
          </thead>
          <tbody>
          <tr>
            <td>
              <strong>Press</strong>
            </td>
            <td>Stays pressed while you move, then ignores the tap</td>
            <td>
              Forgives a sliding thumb, re-presses if you slide back, and fires
            </td>
            <td>
              Browsers drop <code>click</code> after tiny finger movement
              <Ref n={7} />
            </td>
          </tr>
          <tr>
            <td>
              <strong>Bottom sheet</strong>
            </td>
            <td>
              Browser takes over immediately; your code stops seeing the finger
            </td>
            <td>
              Keeps tracking every drag (<code>9/9</code> Android,{' '}
              <code>7/7</code> iOS)
            </td>
            <td>
              Scroll-snap locks each gesture to one scroll area
              <Ref n={8} />
            </td>
          </tr>
          <tr>
            <td>
              <strong>Corner throw</strong>
            </td>
            <td>Ignores flick speed; lands in the nearest corner</td>
            <td>Reads release speed; lands in the corner you aimed for</td>
            <td>
              CSS transitions have no access to release velocity
              <Ref n={9} />
            </td>
          </tr>
          <tr>
            <td>
              <strong>Swipe to archive</strong>
            </td>
            <td>
              Only slides open a button (<code>−88 px</code>)
            </td>
            <td>Arms past 55% and archives in one motion</td>
            <td>
              Scroll-snap has no threshold or commit state
              <Ref n={8} />
            </td>
          </tr>
          <tr>
            <td>
              <strong>Card morph</strong>
            </td>
            <td>Plays like a video clip; ignores a downward pull</td>
            <td>
              Follows your pull live; a quick flick sends it back to its slot
            </td>
            <td>
              View Transitions are play-only timelines
              <Ref n={11} />
            </td>
          </tr>
        </tbody>
        </table>
      </div>

      <h2>How I tested this</h2>
      <p>
        I built one test page that runs the same five gestures on identical
        HTML. A single switch swaps out the interaction layer:
      </p>
      <ol>
        <li>
          <span className="study-dot tone-default" aria-hidden="true" />
          <strong>Default HTML:</strong> what a normal web page does with no
          tuning.
        </li>
        <li>
          <span className="study-dot tone-css" aria-hidden="true" />
          <strong>Pure CSS:</strong> modern CSS pushed as far as it goes,
          using <code>touch-action</code>, <code>:active</code> transforms, CSS
          Scroll Snap, scroll-driven backdrop dimming, <code>linear()</code>{' '}
          spring curves, and View Transitions.
        </li>
        <li>
          <span className="study-dot tone-engine" aria-hidden="true" />
          <strong>My Engine:</strong> a small prototype that tracks pointer
          input, reads release speed, and drives motion with continuous springs.
        </li>
      </ol>
      <p>
        A built-in recorder logs every animation frame and touch event as JSON.
        I ran the same scripted gestures twice on Chrome Android (Pixel
        emulator) and iOS Safari (iPhone 18 Pro simulator) to make sure the
        results held up.
      </p>

      <h3>Fixing a bias in my own setup</h3>
      <p>
        The first Android run caught a mistake in how I had configured the
        buttons. Both Pure CSS and My Engine lost the touch on any sideways
        slide because they used <code>touch-action: manipulation</code>, which
        lets Chrome start a horizontal pan even when nothing on the page scrolls
        sideways
        <Ref n={6} />. Switching both builds to{' '}
        <code>touch-action: pan-y pinch-zoom</code> before the second run fixed
        that for both sides, so CSS wasn&apos;t losing to a config bug.
      </p>

      <h2>Pressing a button while your thumb moves</h2>
      <p>
        I started with the simplest control on a phone: a button. When you are
        walking or using one hand, your thumb almost never lands and lifts in
        the exact same spot. Native buttons on iOS and Android are built for
        that. They stay pressed inside a generous margin around the button,
        release if you drag far away to cancel, and press back down if you
        change your mind and slide back.
      </p>
      <p>
        On the web, once a finger moves past a tiny threshold, the browser
        decides you are no longer tapping and drops the <code>click</code> event
        when you lift
        <Ref n={1} />
        <Ref n={7} />. Even after my <code>touch-action</code> fix kept the
        touch alive, the Pure CSS button visibly pushed down and then quietly
        did nothing when you let go.
      </p>

      <PressCompare />

      <TraceChart<Platform>
        title="What happens to the button when your thumb slides"
        subtitle="Pure CSS stays visibly pressed while you slide, then ignores the tap when you lift."
        guide={[
          { label: 'Vertical', value: 'Button size (100% rest, 95% pressed)' },
          { label: 'Horizontal', value: 'Time after touch starts' },
          {
            label: 'Cutoff line',
            value: 'Browser dropped the touch',
            tone: 'cancel',
          },
        ]}
        platforms={PLATFORMS}
        noteFor={(p) => TRACE_NOTES.press[p]}
        configFor={(p) => traceChartConfig('press', p)}
      />

      <h2>Dragging a bottom sheet with a list inside</h2>
      <p>
        Next came a Maps-style bottom sheet with three resting heights: Peek,
        Half, and Full. Getting a sheet to snap between heights is the easy
        part. The hard part is sharing a finger with a scrollable list inside
        it, so scrolling back to the top of the list hands off smoothly to
        pulling the sheet down.
      </p>
      <p>
        Pure CSS scroll-snap handled a plain upward flick well, gliding from
        Peek to Full. Looking at the event log showed the catch: the moment
        scrolling began, the browser claimed the gesture and cut off pointer
        events (<code>+7 ms</code> on Android, <code>+35 ms</code> into the
        flick on iOS)
        <Ref n={2} />
        <Ref n={8} />. Once a native scroll starts, the browser locks that
        gesture to one scroll area and your code can&apos;t see the finger
        anymore.
      </p>

      <SheetCompare />

      <TraceChart<Platform>
        title="How high the sheet opens on an upward flick"
        subtitle="Both Pure CSS and My Engine reach Full, but the browser takes over Pure CSS right away."
        guide={[
          { label: 'Vertical', value: 'Sheet height (Peek, Half, Full)' },
          { label: 'Horizontal', value: 'Time after flick starts' },
          {
            label: 'Cutoff line',
            value: 'Browser took over scrolling',
            tone: 'cancel',
          },
        ]}
        platforms={PLATFORMS}
        noteFor={(p) => TRACE_NOTES.sheet[p]}
        configFor={(p) => traceChartConfig('sheet', p)}
      />

      <h2>Flicking a floating tile into a corner</h2>
      <p>
        Then I tested 2D momentum with a floating video-call tile that snaps to
        the four corners of the screen. When you flick a Picture-in-Picture
        window toward the top left, you let go early and expect it to carry on
        toward where you aimed.
      </p>
      <p>
        Modern CSS <code>linear()</code> easing can make a transition feel
        bouncier, and reading the current transform lets you catch the tile
        mid-flight without a jump. Even so, CSS transitions run on a fixed clock
        and have no idea how fast your finger was moving when you let go
        <Ref n={3} />
        <Ref n={9} />
        <Ref n={10} />. Given the exact same diagonal flick up and left, both
        Default HTML and Pure CSS ignored the upward speed and dropped into the
        bottom-left corner.
      </p>

      <ThrowCompare />

      <TraceChart<Platform>
        title="Where the floating tile lands after an up-left flick"
        subtitle="All three get the exact same diagonal flick, but only My Engine coasts into the top-left corner."
        guide={[
          { label: 'Start', value: 'Bottom-right corner' },
          { label: 'Goal', value: 'Top-left corner' },
          { label: 'Axes', value: 'Pixels moved left and up' },
        ]}
        platforms={PLATFORMS}
        noteFor={(p) => TRACE_NOTES.throw[p]}
        configFor={(p) => traceChartConfig('throw', p)}
      />

      <h2>Swiping a row past the action button</h2>
      <p>
        Mail and messaging apps rely on a two-stage row swipe. Pull a little to
        reveal an Archive button, or pull past halfway until the action arms and
        let go to archive in one motion. Slide back a little before lifting and
        it disarms safely.
      </p>
      <p>
        Horizontal CSS scroll-snap nailed the first stage, gliding open the{' '}
        <code>88 px</code> Archive button with native momentum. That is also as
        far as it can go
        <Ref n={4} />
        <Ref n={8} />. Scroll-snap only describes where a scroll container comes
        to rest; it has no way to add resistance past a stop, arm an action past
        a threshold, or commit on release.
      </p>

      <SwipeCompare />

      <TraceChart<Platform>
        title="How far the row moves on a full left swipe"
        subtitle="Pure CSS stops at the 88 px Archive button while My Engine crosses halfway and archives the row."
        guide={[
          { label: 'Vertical', value: 'Distance pulled left' },
          {
            label: 'Reveal stop',
            value: '88 px Archive button',
            tone: 'css',
          },
          {
            label: 'Armed zone',
            value: 'Past halfway (archives on lift)',
            tone: 'engine',
          },
        ]}
        platforms={PLATFORMS}
        noteFor={(p) => TRACE_NOTES.swipe[p]}
        configFor={(p) => traceChartConfig('swipe', p)}
      />

      <h2>Pulling an expanded card back into place</h2>
      <p>
        The last test was a card that expands to fill the screen, like an App
        Store story or a photo gallery. View Transitions make the tap-to-open
        morph surprisingly easy in CSS. The gap shows up as soon as you try to
        pull the open card down with your finger to close it.
      </p>
      <p>
        Because View Transitions capture static snapshots and play a timed
        animation between them, the open view behaves like a video clip
        <Ref n={5} />
        <Ref n={11} />. Pulling down on both Android and iOS left the card stuck
        at <code>0 px</code> until someone tapped Close. Letting a finger scrub
        the scale, rounded corners, and backdrop dim live meant driving the card
        with continuous springs instead.
      </p>

      <MorphCompare />

      <TraceChart<Platform>
        title="How far the open card moves when you pull down to close it"
        subtitle="Default HTML and Pure CSS stay stuck at the top while My Engine follows your finger down and closes."
        guide={[
          { label: 'Vertical', value: 'Distance pulled down from top' },
          { label: 'Horizontal', value: 'Time after pull starts' },
          {
            label: 'Cutoff line',
            value: 'Browser took over (stuck at 0 px)',
            tone: 'cancel',
          },
        ]}
        platforms={PLATFORMS}
        noteFor={(p) => TRACE_NOTES.morph[p]}
        configFor={(p) => traceChartConfig('morph', p)}
      />

      <h2>When to stick with CSS</h2>
      <p>
        None of this means you should throw out CSS and write a gesture engine
        for every screen. Most mobile UIs are better off without one. If you are
        weighing the choice for a screen you are building, check which
        behaviours it actually needs:
      </p>

      <DecisionChecklist
        items={CHECKLIST_ITEMS}
        defaultVerdict={
          <>
            <strong>Stay with Pure CSS.</strong> None of the five browser
            limits apply here. Use <code>touch-action: pan-y pinch-zoom</code>{' '}
            on tap buttons, <code>scroll-snap-type</code> for carousels, and{' '}
            <code>startViewTransition()</code> for tap-triggered morphs.
          </>
        }
        engineVerdict={(needs, count) => (
          <>
            <strong>A small touch layer is worth it here.</strong> You checked{' '}
            {count} behaviour{count > 1 ? 's' : ''} that pure CSS cannot
            express. The minimal pieces needed are:{' '}
            <strong>{needs.join(', ')}</strong>.
          </>
        )}
      />

      <h2>What this test didn&apos;t cover</h2>
      <ul>
        <li>
          <strong>
            Smoothness and frame pacing <ConfidenceTag level="verified" />:
          </strong>{' '}
          Every recording came from an Android emulator or an iOS simulator.
          Run-1 Android spikes (<code>133–300 ms</code>) vanished in run 2 with
          no code changes, and the iOS simulator dropped <code>1–7</code> single
          frames in every mode alike. Timing on virtual devices is noise, so I
          make no smoothness claims here.
        </li>
        <li>
          <strong>
            An unexplained iOS press change{' '}
            <ConfidenceTag level="unverified" />:
          </strong>{' '}
          iOS Default HTML and Pure CSS press stopped cancelling between run 1
          and run 2 without Default HTML code changes, likely due to a small
          difference in the scripted gesture. I left that out of the findings.
        </li>
        <li>
          <strong>The sheet&apos;s list-top pull:</strong> The device recordings
          only captured the Peek → Full flick. The list-top pull handoff is
          covered by Playwright tests, not yet by phone traces.
        </li>
        <li>
          <strong>
            Press activation and single scripted takes{' '}
            <ConfidenceTag level="verified" />:
          </strong>{' '}
          Click suppression is verified in Playwright tests and the W3C Touch
          Events spec rather than logged in the JSON trace, and each cell is one
          scripted take rather than repeated trials by people.
        </li>
      </ul>

      <h2>What I&apos;m taking forward</h2>
      <p>
        Running these tests changed how I think about mobile web feel. The
        choice isn&apos;t between pure CSS and a heavy gesture library. Pure CSS
        already handles layout, tap-only buttons (with{' '}
        <code>touch-action: pan-y pinch-zoom</code>), single-axis snapping, and
        play-only transitions well.
      </p>
      <p>
        When a screen really does run into one of these five limits, the missing
        pieces are smaller than I expected. Every gesture in my prototype came
        down to three ideas I wrote up in <code>ADR-009</code>
        <Ref n={12} />: keeping ownership of the touch (<code>touch-action</code>{' '}
        plus <code>preventDefault()</code> only once the drag axis is claimed),
        projecting where a flick will land from the last ~100 ms of touch
        samples, and using interruptible springs that freeze on touch-down and
        inherit your finger&apos;s speed on lift.
      </p>
      <p>
        Going forward, I plan to default to Pure CSS, pull in those three small
        primitives only when a gesture actually needs them, and test frame
        pacing on real 60 Hz and 120 Hz phones before making any claims about
        smoothness.
      </p>

      <h2>Data and sources</h2>
      <RunDataTable<Platform>
        title="Recorded run data · 5 gestures × 3 builds"
        sets={RUN_SETS}
        exportData={rawTraceData}
        exportFilename="trace-data.json"
      />

      <h3>Specs and references</h3>
      <ol className="study-refs" start={6}>
        <li id="ref-6">
          W3C Pointer Events Level 3:{' '}
          <a
            href="https://www.w3.org/TR/pointerevents3/#the-touch-action-css-property"
            target="_blank"
            rel="noreferrer"
          >
            <code>touch-action</code>
          </a>{' '}
          and{' '}
          <a
            href="https://www.w3.org/TR/pointerevents3/#the-pointercancel-event"
            target="_blank"
            rel="noreferrer"
          >
            <code>pointercancel</code>
          </a>{' '}
          (also{' '}
          <a
            href="https://developer.mozilla.org/en-US/docs/Web/API/Element/pointercancel_event"
            target="_blank"
            rel="noreferrer"
          >
            MDN
          </a>
          ).
        </li>
        <li id="ref-7">
          W3C Touch Events:{' '}
          <a
            href="https://w3c.github.io/touch-events/#mouse-events"
            target="_blank"
            rel="noreferrer"
          >
            Interaction with Mouse Events and <code>click</code>
          </a>
          .
        </li>
        <li id="ref-8">
          W3C CSS Scroll Snap Module Level 1 (
          <a
            href="https://www.w3.org/TR/css-scroll-snap-1/"
            target="_blank"
            rel="noreferrer"
          >
            spec
          </a>
          ) and W3C CSS Overscroll Behavior Level 1 (
          <a
            href="https://www.w3.org/TR/css-overscroll-1/"
            target="_blank"
            rel="noreferrer"
          >
            spec
          </a>
          ).
        </li>
        <li id="ref-9">
          W3C CSS Transitions Level 1 (
          <a
            href="https://www.w3.org/TR/css-transitions-1/"
            target="_blank"
            rel="noreferrer"
          >
            spec
          </a>
          ) and CSS Easing Functions Level 2 (
          <a
            href="https://www.w3.org/TR/css-easing-2/#the-linear-easing-function"
            target="_blank"
            rel="noreferrer"
          >
            <code>linear()</code>
          </a>
          ).
        </li>
        <li id="ref-10">
          Apple WWDC 2018, Session 803:{' '}
          <a
            href="https://developer.apple.com/videos/play/wwdc2018/803/"
            target="_blank"
            rel="noreferrer"
          >
            Designing Fluid Interfaces
          </a>
          .
        </li>
        <li id="ref-11">
          W3C CSS View Transitions Module Level 1 (
          <a
            href="https://www.w3.org/TR/css-view-transitions-1/"
            target="_blank"
            rel="noreferrer"
          >
            spec
          </a>
          ) and{' '}
          <a
            href="https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API"
            target="_blank"
            rel="noreferrer"
          >
            MDN View Transition API
          </a>
          .
        </li>
        <li id="ref-12">
          Repository build <code>f9cd4aa</code> (PR #186),{' '}
          <code>docs/adr/009-drive-touch-with-scene-springs.md</code>, and
          canonical traces in <code>lab-traces/run2/</code>.
        </li>
      </ol>
    </StudyLayout>
  )
}
