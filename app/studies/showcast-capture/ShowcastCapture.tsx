import { DecisionChecklist } from '../components/DecisionChecklist'
import { EvidenceDrawer } from '../components/EvidenceDrawer'
import { Callout, StudyLayout } from '../components/StudyLayout'
import { TraceChart } from '../components/TraceChart'
import { CHART_NOTES, SINGLE, captureChartConfig } from './chart-configs'
import './capture.css'

const FIX_PR = 'https://github.com/KhallilB/showcast/pull/8'

const CHECKLIST_ITEMS = [
  {
    id: 'mac',
    label: 'It runs on a Mac with no full FFmpeg installed.',
    need: 'boundary',
  },
  {
    id: 'held',
    label:
      'Some frames are held for a long time, such as pauses, reading time or still screens.',
    need: 'boundary',
  },
  {
    id: 'long',
    label:
      'The take runs past about 50 seconds, so it crosses at least one keyframe.',
    need: 'boundary',
  },
  {
    id: 'cue',
    label: 'Captions or music beats need to land on a specific frame.',
    need: 'boundary',
  },
  {
    id: 'ci',
    label: 'It runs on CI, where the 25 fps fallback takes over.',
    need: 'ci',
  },
] as const

const REPRODUCE = [
  'swiftc -O $D/analyze.swift -o /tmp/showcast-analyze',
  'node $D/make-clicks.mjs /tmp/clicks.wav',
  'node $D/record2.mjs 30 60 /tmp/sc-out /tmp/clicks.wav && /tmp/showcast-analyze /tmp/sc-out/take-30.mp4 > /tmp/take.txt && node $D/segdrift.mjs /tmp/take.txt 49 && node $D/drift.mjs /tmp/take.txt',
  'node $D/record-raw.mjs 30 60 /tmp/raw-30.mp4 /tmp/clicks.wav && node $D/frags.mjs /tmp/raw-30.mp4',
  'node $D/cdp-cadence.mjs',
]

function Ref({ n }: { n: number }) {
  return (
    <sup className="study-ref-mark">
      <a href={`#ref-${n}`}>[{n}]</a>
    </sup>
  )
}

/** Confidence tag with exact wording; level picks the colour. */
function Tag({
  level,
  children,
}: {
  level: 'verified' | 'likely' | 'unverified'
  children?: string
}) {
  return <span className={`study-tag level-${level}`}>{children ?? level}</span>
}

export function ShowcastCapture() {
  return (
    <StudyLayout
      kicker="Showcast · Experiment"
      title="Smooth demo video from a headless browser, and the half-second it quietly lost"
      lede="I wanted product demo videos that look like a screen recording from a real device: smooth at 60 fps, with music that stays in time with the picture. Before trusting my own recorder, I measured it against Playwright's built-in one, checked audio sync over a full minute of video, and followed one odd number until it turned into a real bug."
      publishedOn="2026-12-09"
    >
      <Callout>
        <strong>The short version of what I found:</strong> letting the browser
        record its own tab is steadier than Playwright&apos;s video recorder,
        and the music stays within a few milliseconds of the picture{' '}
        <Tag level="verified" />. But on a Mac without FFmpeg, the step that
        makes the MP4 ready to stream deleted the time of any frame that was
        held on screen at a keyframe, so the video jumped up to two-thirds of a
        second ahead of the music{' '}
        <Tag level="verified">verified on test takes</Tag>. That bug is now
        fixed
        <Ref n={7} />.
      </Callout>

      <div className="study-data-scroll">
        <table className="study-table">
          <thead>
            <tr>
              <th>Question</th>
              <th>Playwright&apos;s recorder</th>
              <th>Showcast&apos;s tab capture</th>
              <th>Where it breaks</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Smoothness</strong>
              </td>
              <td>39–58 fps across runs; occasional gaps of 117–367 ms</td>
              <td>58.5–60 fps every run</td>
              <td>
                Screenshots queue behind a five-frame limit
                <Ref n={1} />
              </td>
            </tr>
            <tr>
              <td>
                <strong>Audio sync over a minute</strong>
              </td>
              <td>Not measured</td>
              <td>Drifts 3.6–4.9 ms per minute</td>
              <td>
                The audio clock runs 65 parts per million off the page clock
              </td>
            </tr>
            <tr>
              <td>
                <strong>Stream-ready MP4 on a Mac</strong>
              </td>
              <td>—</td>
              <td>
                Video shifted 267–667 ms early at each keyframe (now fixed)
              </td>
              <td>
                Apple&apos;s media framework ignores each chunk&apos;s start
                time
                <Ref n={5} />
              </td>
            </tr>
            <tr>
              <td>
                <strong>CI fallback</strong>
              </td>
              <td>Captures at 25 fps, then repeats frames to fill 60</td>
              <td>—</td>
              <td>
                No <code>fps</code> is passed to <code>recordVideo</code>
                <Ref n={2} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>How I set up the experiment</h2>
      <p>
        To keep myself honest, I measured with two signals that come from the
        same clock:
      </p>
      <ol>
        <li>
          <strong>A flashing page:</strong> the app turns white for the first
          300 ms of every second.
        </li>
        <li>
          <strong>A click track:</strong> the soundtrack is a short, sharp click
          on every whole second.
        </li>
      </ol>
      <p>
        If the recording is perfect, every flash lands at the same moment as its
        click for the whole take. A small reader pulls the time and brightness
        of every frame out of the finished file, plus the start of each click.
        The gap between each flash and its click, plotted over time, shows any
        drift.
      </p>
      <p>
        Everything ran on one machine: macOS 27 on Apple silicon, Chrome 158
        headless, <code>playwright-core</code> 1.65.2 and Node 25.8. That
        machine had no FFmpeg installed, so Showcast used its Mac-only finishing
        step. That turned out to matter.
      </p>

      <h3>A correction I caught halfway through</h3>
      <p>
        My own specs said audio drift had been measured at &ldquo;under one
        frame&rdquo;. It hadn&apos;t. That line was the <em>target</em> for a
        future demo, and a few lines further down the same spec says nothing
        measures drift at all. Every drift number on this page is the first real
        measurement of it.
      </p>

      <h2>Frames that never arrive</h2>
      <p>
        I started with the obvious tool. Playwright&apos;s{' '}
        <code>recordVideo</code> asks Chrome for a stream of screenshots, then
        turns them into a video at a fixed frame rate
        <Ref n={1} />. Only five screenshots can be waiting at once. When that
        queue backs up, frames are skipped, and the video fills each hole by
        repeating the last frame.
      </p>
      <p>
        You see that as stutter on exactly the things a product demo is made of:
        cursor glides, camera zooms and scrolling. I measured it on a
        full-screen box that changes colour on every animation frame, at 1080p,
        in two rounds of three runs on different days:
      </p>
      <div className="study-data-scroll">
        <table className="study-table">
          <thead>
            <tr>
              <th>Recorder</th>
              <th>Round</th>
              <th>Frames per second (the page draws 60)</th>
              <th>Longest gap</th>
              <th>Gaps over 50 ms in 10 s</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Playwright screencast</strong>
              </td>
              <td>1</td>
              <td>39.3 / 49.0 / 53.0</td>
              <td>300–367 ms</td>
              <td>66–107</td>
            </tr>
            <tr>
              <td>
                <strong>Playwright screencast</strong>
              </td>
              <td>2 (re-run)</td>
              <td>58.5 / 58.4 / 58.1</td>
              <td>116.7 / 116.7 / 316.7 ms</td>
              <td>36 / 11 / 2</td>
            </tr>
            <tr>
              <td>
                <strong>Showcast tab capture</strong>
              </td>
              <td>1</td>
              <td>58.5 / 59.2 / 59.4</td>
              <td>99.5–117 ms</td>
              <td>1–3</td>
            </tr>
            <tr>
              <td>
                <strong>Showcast tab capture</strong>
              </td>
              <td>2 (re-run)</td>
              <td>60</td>
              <td>—</td>
              <td>0</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The screencast was inconsistent: 39–58 fps across six runs, with gaps of
        up to 367 ms in a 10-second test. Tab capture held 58.5–60 fps every
        time <Tag level="verified" />. I didn&apos;t pin down why the
        screencast&apos;s two rounds differed so much.
      </p>

      <TraceChart
        title="How evenly each recorder delivers frames"
        subtitle="Tab capture delivers a frame about every 17 ms. The screencast keeps skipping, leaving waits of 50–117 ms."
        guide={[
          { label: 'Vertical', value: 'Wait since the previous frame' },
          { label: 'Horizontal', value: 'Time into the 10 s test' },
          { label: 'Dashed line', value: 'One frame at 60 fps (16.7 ms)' },
        ]}
        platforms={SINGLE}
        noteFor={() => CHART_NOTES.cadence}
        configFor={() => captureChartConfig('cadence')}
      />

      <h2>Letting the browser record itself</h2>
      <p>
        Showcast skips the screenshots. The page asks Chrome to capture its own
        tab with <code>getDisplayMedia</code>, and records that stream with the
        browser&apos;s built-in <code>MediaRecorder</code>
        <Ref n={3} />. Headless Chrome can&apos;t show a &ldquo;share this
        tab&rdquo; prompt, so it launches with flags that accept it
        automatically and keep drawing on the GPU
        <Ref n={4} />.
      </p>
      <figure className="sc-pipeline" aria-label="Capture pipeline">
        <div className="sc-pipe-lane">
          <span className="sc-pipe-node">
            App, plus camera, cursor and captions
          </span>
          <span className="sc-pipe-arrow" aria-hidden="true">
            →
          </span>
          <span className="sc-pipe-node">Tab capture</span>
        </div>
        <div className="sc-pipe-lane">
          <span className="sc-pipe-node">Generated soundtrack (WAV)</span>
          <span className="sc-pipe-arrow" aria-hidden="true">
            →
          </span>
          <span className="sc-pipe-node">Browser audio</span>
        </div>
        <div className="sc-pipe-join">
          <span className="sc-pipe-arrow" aria-hidden="true">
            ↓
          </span>
          <span className="sc-pipe-node is-key">
            One recorder for picture and sound
          </span>
          <span className="sc-pipe-arrow" aria-hidden="true">
            ↓
          </span>
          <span className="sc-pipe-node">
            Finish: stream-ready MP4, keyframe stills, WebM copy
          </span>
        </div>
      </figure>
      <p>
        Two smaller choices protect smoothness. Above 1440p the page renders at
        normal density instead of double, so the GPU never stalls on 5K
        textures. And keyframe stills aren&apos;t screenshotted during the take:
        Showcast only notes the time, then pulls the frames from the finished
        file.
      </p>

      <h2>Music on the same clock</h2>
      <p>
        The soundtrack is generated from a seed and saved as a WAV ahead of
        time, so the same seed always gives the same file. During the take, the
        page plays that WAV and adds it to the <em>same</em> stream as the
        tab&apos;s video. One recorder encodes both, so nothing is stitched
        together afterwards and no offset is guessed.
      </p>
      <p>
        The measured start matches the code: the first click lands 80–88 ms into
        the take, where playback is scheduled to begin.
      </p>

      <h2>A clock that runs slightly slow</h2>
      <p>
        Over a minute, the audio clock and the page clock disagreed by 65 parts
        per million: 60.000 s against 60.0039 s. That tiny gap shows up as
        drift:
      </p>
      <div className="study-data-scroll">
        <table className="study-table">
          <thead>
            <tr>
              <th>Take (30 fps, 1080p)</th>
              <th>Drift</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Final MP4, flash on page clock</td>
              <td>−3.9 ms per minute</td>
            </tr>
            <tr>
              <td>Final MP4, flash on audio clock</td>
              <td>−4.4 ms per minute</td>
            </tr>
            <tr>
              <td>Raw recorder output, 100 s take</td>
              <td>−4.9 ms per minute</td>
            </tr>
            <tr>
              <td>Raw recorder output, 60 s take</td>
              <td>+3.9 ms per minute (sign unexplained)</td>
            </tr>
            <tr>
              <td>Re-run, before the first keyframe</td>
              <td>−3.6 ms per minute</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        My reading is that video timestamps follow the wall clock and audio
        timestamps follow the count of audio samples <Tag level="likely" />. At
        this rate, drift stays under one 30 fps frame for about seven minutes
        and under one 60 fps frame for about three and a half. That&apos;s
        arithmetic on three takes from one machine, not a guarantee.
      </p>

      <TraceChart
        title="How far the music drifts from the picture"
        subtitle="Each dot is one flash. Before the first keyframe the dots sink about 3.6 ms a minute: too little to notice for several minutes."
        guide={[
          {
            label: 'Vertical',
            value: 'How late the flash lands after its click',
          },
          { label: 'Horizontal', value: 'Time into the take' },
          { label: 'Dashed line', value: 'Best-fit drift' },
        ]}
        platforms={SINGLE}
        noteFor={() => CHART_NOTES.drift}
        configFor={() => captureChartConfig('drift')}
      />

      <h2>The half-second that vanished</h2>
      <p>
        The drift windows above stop at 47 seconds on purpose. Just after that,
        something larger happens.
      </p>
      <p>
        Chrome&apos;s recorder starts a new chunk of the MP4 at each keyframe.
        The spacing varied: 100–101 frames in the shipped demos and the first
        round of test takes, and 55 then 46 frames in the re-run{' '}
        <Tag level="verified" />. The recorder doesn&apos;t yet know how long
        the last frame of a chunk will stay on screen, so it writes a
        placeholder of one frame. It does record the true start time of the next
        chunk, so the raw file is correct.
      </p>
      <p>
        On the Mac path, the step that makes the file ready to stream is{' '}
        <code>avconvert</code>, which is built on Apple&apos;s media framework,
        AVFoundation. AVFoundation ignores each chunk&apos;s recorded start time
        and butts the next chunk up against the placeholder. If the last frame
        was held, say on a paused screen, that hold disappears:
      </p>
      <div className="study-data-scroll">
        <table className="study-table">
          <thead>
            <tr>
              <th>Chunk</th>
              <th>Frames</th>
              <th>True start</th>
              <th>End if you add up frame lengths</th>
              <th>Last frame&apos;s real hold</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>101</td>
              <td>0 s</td>
              <td>49.851 s</td>
              <td>669 ms, written as 33.3 ms</td>
            </tr>
            <tr>
              <td>2</td>
              <td>20</td>
              <td>50.521 s</td>
              <td>59.853 s</td>
              <td>—</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        After that step, every frame past the keyframe played early against the
        music: 267 ms in one take and 667 ms in another. The re-run crossed two
        keyframes, at about 27.2 s and 50.3 s, and the video jumped 667 ms early
        at each: −512 ms after the first and −1,180 ms after the second. The raw
        file held a steady offset the whole time. The jump always equals the
        held frame&apos;s length minus one frame. The WebM copy is a replay of
        that MP4, so it inherits the jump.
      </p>
      <p>
        This matters most for calm demos. Trek holds frames for long stretches,
        about 13 frames per second on average on a 30 fps grid, so it&apos;s the
        most likely to be hit <Tag level="likely">likely, not measured</Tag>.
        Captions and keyframe stills are timed from Node&apos;s clock, so they
        would slip against the shifted video by the same amount{' '}
        <Tag level="likely" />.
      </p>

      <TraceChart
        title="What happens to sync at each keyframe"
        subtitle="The raw recording stays in time. After avconvert, the picture jumps 667 ms ahead of the music at every keyframe, and the jumps add up."
        guide={[
          {
            label: 'Vertical',
            value:
              'How late the flash lands after its click (below 0 is early)',
          },
          { label: 'Horizontal', value: 'Time into the take' },
          {
            label: 'Dashed lines',
            value: 'Keyframes, where a new chunk starts',
          },
        ]}
        platforms={SINGLE}
        noteFor={() => CHART_NOTES.boundary}
        configFor={() => captureChartConfig('boundary')}
      />

      <h2>Where the line sits</h2>
      <p>
        The takeaway isn&apos;t that Showcast&apos;s recorder is broken. Tab
        capture is the right foundation, and most takes are unaffected. If you
        record on a Showcast version from before the fix, check which of these
        your recording hits:
      </p>

      <DecisionChecklist
        items={CHECKLIST_ITEMS}
        defaultVerdict={
          <>
            <strong>None checked:</strong> record as normal; drift stays within
            a frame for several minutes.
          </>
        }
        engineVerdict={(needs) => (
          <>
            {needs.includes('boundary') && (
              <p>
                <strong>Any of the first four checked:</strong> expect the
                picture to jump ahead of the music after each keyframe until you
                update to the fixed version. Installing FFmpeg <em>may</em>{' '}
                avoid it <Tag level="unverified" />.
              </p>
            )}
            {needs.includes('ci') && (
              <p>
                <strong>The last one checked:</strong> treat the output as 25
                fps, whatever the file says.
              </p>
            )}
          </>
        )}
      />

      <h2>What this experiment didn&apos;t measure</h2>
      <ul>
        <li>
          <strong>
            The FFmpeg path <Tag level="unverified" />:
          </strong>{' '}
          newer FFmpeg probably honours each chunk&apos;s start time. If it
          does, the bug was limited to Macs without FFmpeg. I haven&apos;t run
          it.
        </li>
        <li>
          <strong>How much time the real demos lose:</strong> I measured the
          jump on test takes. Saving each demo&apos;s raw recording and
          comparing chunk boundaries would answer it.
        </li>
        <li>
          <strong>
            The CI fallback&apos;s sync <Tag level="unverified" />:
          </strong>{' '}
          the fallback records audio separately and joins it with no offset. I
          couldn&apos;t run it, because Playwright wanted an FFmpeg build that
          wasn&apos;t installed.
        </li>
        <li>
          <strong>Absolute latency:</strong> I measured drift, not the fixed
          delay between a drawn frame and a sound played at the same moment.
          That needs a single trigger for both.
        </li>
        <li>
          <strong>
            Why the screencast varied <Tag level="unverified" />:
          </strong>{' '}
          round 1 ran with nothing else open; round 2 ran with other Chrome
          instances open and was still the better round. I don&apos;t know the
          cause.
        </li>
        <li>
          <strong>
            One odd take <Tag level="unverified" />:
          </strong>{' '}
          the raw 60 s take drifted the other way and showed ±17 ms frame
          jitter. I left it out of the conclusions.
        </li>
      </ul>

      <h2>Where this leaves me</h2>
      <p>
        Measuring before claiming changed how I think about
        &ldquo;smooth&rdquo;. Smoothness wasn&apos;t the hard part: letting the
        browser record itself fixed that almost for free. The real risk was a
        correct file being quietly reinterpreted by the tool that made it ready
        to stream.
      </p>
      <p>
        My working direction from here: keep tab capture, and re-run this
        harness on every demo before calling any of them in sync. The keyframe
        fix has since merged
        <Ref n={7} />: the Mac path now keeps each held frame&apos;s real
        length. That PR measured a 663 ms jump before the fix and none after. CI
        only tests the FFmpeg path, so the Mac result rests on that PR&apos;s
        local run.
      </p>

      <h2>Evidence &amp; Sources</h2>
      <h3>Frame rates of the shipped demos</h3>
      <div className="study-data-scroll">
        <table className="study-table">
          <thead>
            <tr>
              <th>Demo</th>
              <th>Target fps</th>
              <th>Average fps</th>
              <th>Held frames</th>
              <th>Keyframes</th>
              <th>Frames between keyframes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Room Planner</strong>
              </td>
              <td>60.06</td>
              <td>56.89</td>
              <td>135</td>
              <td>24</td>
              <td>100–101</td>
            </tr>
            <tr>
              <td>
                <strong>Pulse</strong>
              </td>
              <td>30.03</td>
              <td>25.20</td>
              <td>166</td>
              <td>9</td>
              <td>101</td>
            </tr>
            <tr>
              <td>
                <strong>Trek</strong>
              </td>
              <td>30.03</td>
              <td>13.05</td>
              <td>686</td>
              <td>6</td>
              <td>101</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        &ldquo;Held&rdquo; frames aren&apos;t dropped ones. Tab capture sends a
        frame only when the picture changes. A page that changed twice a second
        produced 121 frames in 60 s.
      </p>

      <EvidenceDrawer label="Reproduce the measurements">
        <p>
          The harness lives in the Showcast capture deep dive, under{' '}
          <code>docs/specs/deep-dive-capture/</code>. Its scripts import
          Showcast by absolute path. Run them from that checkout&apos;s root
          with <code>D=docs/specs/deep-dive-capture</code>:
        </p>
        {REPRODUCE.map((cmd) => (
          <pre className="sc-cmd" key={cmd}>
            <code>{cmd}</code>
          </pre>
        ))}
      </EvidenceDrawer>

      <h3>References</h3>
      <ol className="study-refs">
        <li id="ref-1">
          Playwright <code>recordVideo</code>: CDP{' '}
          <code>Page.startScreencast</code>, JPEG frames,{' '}
          <code>maxFramesInFlight</code> 5 (10 above 30 fps), VP9 re-encode at a
          fixed <code>-r</code>, 25 fps default. <code>playwright-core</code>{' '}
          1.65.2, <code>lib/coreBundle.js</code>.
        </li>
        <li id="ref-2">
          Showcast fallback: <code>recordVideo</code> with no <code>fps</code>{' '}
          in <code>src/runtime/stage/create-studio-stage.ts</code>; re-encode in{' '}
          <code>src/runtime/encoding/screencast.ts</code>.
        </li>
        <li id="ref-3">
          Showcast tab capture: <code>startDirectCapture</code> in{' '}
          <code>src/shell/shell-script.ts</code>; codec order H.264 High →
          Baseline → VP9.
        </li>
        <li id="ref-4">
          Launch flags: <code>src/runtime/stage/launch-browser.ts</code>.
        </li>
        <li id="ref-5">
          Chunk timing: ISO/IEC 14496-12 <code>tfdt</code> (each chunk&apos;s
          start time); the Mac step is{' '}
          <code>avconvert --preset PresetPassthrough</code> in{' '}
          <code>src/runtime/encoding/encoder-commands.ts</code>.
        </li>
        <li id="ref-6">
          Full method, raw tables and open questions: the Showcast capture deep
          dive, <code>docs/specs/deep-dive-capture.md</code>.
        </li>
        <li id="ref-7">
          The fix:{' '}
          <a href={FIX_PR} target="_blank" rel="noreferrer">
            KhallilB/showcast#8
          </a>
          , merged 2026-12-09.
        </li>
      </ol>
    </StudyLayout>
  )
}
