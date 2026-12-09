import { Callout, ConfidenceTag, StudyLayout } from '../components/StudyLayout'
import { TraceChart } from '../components/TraceChart'
import { CHART_NOTES, SINGLE, captureChartConfig } from './chart-configs'
import './capture.css'

const FIX_PR = 'https://github.com/KhallilB/showcast/pull/8'

function Ref({ n }: { n: number }) {
  return (
    <sup className="study-ref-mark">
      <a href={`#ref-${n}`}>[{n}]</a>
    </sup>
  )
}

export function ShowcastCapture() {
  return (
    <StudyLayout
      kicker="Showcast · Retrospective"
      title="Smooth demo video from a headless browser, and the half-second it quietly lost"
      lede="I wanted product demo videos that feel like a real screen recording: steady 60 fps motion, with music that stays locked to the picture. Before trusting my own recorder, I tested it against Playwright's built-in one, measured audio sync over a full minute, and chased one strange number until it exposed a real bug."
      publishedOn="2026-12-09"
    >
      <Callout>
        Letting the browser record its own tab beats Playwright&apos;s built-in
        recorder on smoothness, and the soundtrack stays within a few
        milliseconds of the picture <ConfidenceTag level="verified" />. The real
        surprise was on a Mac without FFmpeg: the finishing step that makes the
        MP4 stream-ready dropped the hold time of any paused frame at a
        keyframe, pushing the video up to two-thirds of a second ahead of the
        music <ConfidenceTag level="verified" />. That bug is now fixed
        <Ref n={7} />.
      </Callout>

      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Check</th>
              <th>
                <span className="study-dot tone-css" aria-hidden="true" />
                Playwright&apos;s recorder
              </th>
              <th>
                <span className="study-dot tone-engine" aria-hidden="true" />
                Showcast tab capture
              </th>
              <th>Where it breaks</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Smoothness</strong>
              </td>
              <td>39–58 fps across runs, with freezes of 117–367 ms</td>
              <td>58.5–60 fps every run</td>
              <td>
                Screenshots queue behind a five-frame cap
                <Ref n={1} />
              </td>
            </tr>
            <tr>
              <td>
                <strong>Audio sync over a minute</strong>
              </td>
              <td>Not measured</td>
              <td>Drifts 3.6–4.9 ms per minute</td>
              <td>Audio and page clocks run ~65 ppm apart</td>
            </tr>
            <tr>
              <td>
                <strong>Mac stream-ready MP4</strong>
              </td>
              <td>Not applicable</td>
              <td>
                Jumped 267–667 ms early at each keyframe (now fixed)
              </td>
              <td>
                Apple&apos;s <code>avconvert</code> ignores chunk start times
                <Ref n={5} />
              </td>
            </tr>
            <tr>
              <td>
                <strong>CI fallback</strong>
              </td>
              <td>Captures at 25 fps, then repeats frames to fill 60</td>
              <td>Not used on CI</td>
              <td>
                No <code>fps</code> is passed to <code>recordVideo</code>
                <Ref n={2} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>How I tested this</h2>
      <p>
        To keep myself honest, I built a test page and soundtrack driven by the
        same clock:
      </p>
      <ol>
        <li>
          <strong>A flashing page:</strong> the screen flashes white for the
          first 300 ms of every second.
        </li>
        <li>
          <strong>A click track:</strong> the soundtrack plays a sharp click on
          every whole second.
        </li>
      </ol>
      <p>
        In a clean recording, every flash lines up with its click from start to
        finish. A small analyser reads each frame&apos;s timestamp and
        brightness out of the finished file alongside every click&apos;s start
        time. Plotting the gap between each flash and its click immediately
        shows any drift or jump.
      </p>
      <p>
        Everything ran on one Apple silicon Mac (macOS 27, headless Chrome 158,{' '}
        <code>playwright-core</code> 1.65.2, Node 25.8) with no FFmpeg
        installed. That forced Showcast onto its Mac-only finishing step — which
        turned out to be where the biggest bug was hiding.
      </p>

      <h3>Catching a wrong claim in my own specs</h3>
      <p>
        My own notes claimed audio drift had already been measured at
        &ldquo;under one frame&rdquo;. It hadn&apos;t. That line was a{' '}
        <em>target</em> for a future demo, and a few lines further down the same
        spec admitted nothing measured drift yet. Every drift number here is the
        first real measurement.
      </p>

      <h2>Why Playwright&apos;s recorder stutters</h2>
      <p>
        I started with the built-in tool. Playwright&apos;s{' '}
        <code>recordVideo</code> asks Chrome for a stream of JPEG screenshots
        and stitches them into a fixed-frame-rate video
        <Ref n={1} />. At most five screenshots can be in flight at once. When
        that queue backs up, Chrome skips frames and the encoder papers over the
        gap by repeating the previous frame.
      </p>
      <p>
        You spot that stutter straight away on everything a product demo leans
        on: cursor glides, camera zooms, and smooth scrolling. I tested it on a
        full-screen 1080p box that changes colour on every animation frame,
        across two rounds of three runs on different days:
      </p>
      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Recorder</th>
              <th>Round</th>
              <th>Delivered fps (60 fps page)</th>
              <th>Longest pause</th>
              <th>Pauses over 50 ms (in 10 s)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <span className="study-dot tone-css" aria-hidden="true" />
                <strong>Playwright screencast</strong>
              </td>
              <td>1</td>
              <td>39.3 / 49.0 / 53.0</td>
              <td>300–367 ms</td>
              <td>66–107</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-css" aria-hidden="true" />
                <strong>Playwright screencast</strong>
              </td>
              <td>2 (re-run)</td>
              <td>58.5 / 58.4 / 58.1</td>
              <td>116.7 / 116.7 / 316.7 ms</td>
              <td>36 / 11 / 2</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-engine" aria-hidden="true" />
                <strong>Showcast tab capture</strong>
              </td>
              <td>1</td>
              <td>58.5 / 59.2 / 59.4</td>
              <td>99.5–117 ms</td>
              <td>1–3</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-engine" aria-hidden="true" />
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
        Playwright&apos;s screencast swung from 39 to 58 fps across six runs,
        with pauses up to 367 ms in a 10-second clip. Tab capture stayed between
        58.5 and 60 fps every time <ConfidenceTag level="verified" />. I
        didn&apos;t track down why the screencast&apos;s two rounds differed so
        much.
      </p>

      <TraceChart
        title="How evenly each recorder delivers frames"
        subtitle="Tab capture delivers a fresh frame every ~17 ms. Playwright's screencast keeps skipping, leaving 50–117 ms pauses."
        guide={[
          { label: 'Vertical', value: 'Wait since the previous frame' },
          { label: 'Horizontal', value: 'Time into the 10 s test' },
          {
            label: 'Playwright screencast',
            value: 'Drops behind and spikes',
            tone: 'css',
          },
          {
            label: 'Showcast tab capture',
            value: 'Holds near 16.7 ms (60 fps)',
            tone: 'engine',
          },
        ]}
        platforms={SINGLE}
        noteFor={() => CHART_NOTES.cadence}
        configFor={() => captureChartConfig('cadence')}
      />

      <h2>Letting the browser record itself</h2>
      <p>
        Showcast skips the screenshot loop altogether. The page asks Chrome to
        capture its own tab with <code>getDisplayMedia</code> and feeds that
        stream directly into <code>MediaRecorder</code>
        <Ref n={3} />. Because headless Chrome can&apos;t show a &ldquo;share
        this tab&rdquo; prompt, Showcast launches it with flags that accept the
        request automatically and keep rendering on the GPU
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
        Two small guardrails keep frame pacing steady. Above 1440p the page
        renders at 1× pixel density instead of 2× so the GPU never chokes on 5K
        textures. And Showcast never takes screenshots mid-take for keyframe
        stills — it records the timestamps and pulls those frames out of the
        finished video afterwards.
      </p>

      <h2>Keeping the music on the same clock</h2>
      <p>
        The soundtrack is generated ahead of time from a seed and saved as a
        WAV, so the same seed always produces the exact same track. During the
        take, the page plays that WAV and attaches its audio track to the{' '}
        <em>same</em> stream as the tab video. One recorder encodes both
        together, so nothing is stitched afterwards and no offset has to be
        guessed.
      </p>
      <p>
        The recording confirms it: the first click lands 80–88 ms into the take,
        right where playback is scheduled to start.
      </p>

      <h2>A tiny clock drift over a full minute</h2>
      <p>
        Over a full minute, the audio clock and the page clock disagreed by
        about 4 milliseconds (60.000 s against 60.0039 s, or ~65 parts per
        million). That small gap shows up as a gentle drift:
      </p>
      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Take (30 fps, 1080p)</th>
              <th>Measured drift</th>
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
              <td>+3.9 ms per minute (direction unexplained)</td>
            </tr>
            <tr>
              <td>Re-run, before the first keyframe</td>
              <td>−3.6 ms per minute</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Video timestamps appear to follow the wall clock while audio timestamps
        count audio samples <ConfidenceTag level="likely" />. At this rate,
        drift stays under one 30 fps frame for roughly seven minutes, and under
        one 60 fps frame for about three and a half. That&apos;s arithmetic from
        three takes on one Mac, not a hard guarantee.
      </p>

      <TraceChart
        title="How far the music drifts from the picture"
        subtitle="Each dot is one flash. Before the first keyframe they creep by just 3.6 ms a minute — invisible for several minutes."
        guide={[
          {
            label: 'Vertical',
            value: 'How late the flash lands after its click',
          },
          { label: 'Horizontal', value: 'Time into the take' },
          {
            label: 'Each flash',
            value: 'Measured flash-to-click gap',
            tone: 'engine',
          },
          {
            label: 'Best fit',
            value: 'Linear drift before the first keyframe',
            tone: 'default',
          },
        ]}
        platforms={SINGLE}
        noteFor={() => CHART_NOTES.drift}
        configFor={() => captureChartConfig('drift')}
      />

      <h2>The half-second that quietly vanished</h2>
      <p>
        The drift chart above stops at 47 seconds on purpose. Right past that
        point, something much bigger happens.
      </p>
      <p>
        Chrome&apos;s recorder starts a new MP4 chunk at every keyframe. The
        spacing varied — 100–101 frames in the shipped demos and the first test
        round, and 55 then 46 frames in the re-run{' '}
        <ConfidenceTag level="verified" />. Because the recorder doesn&apos;t
        know yet how long the last frame of a chunk will stay on screen, it
        writes a one-frame placeholder and stores the true start time on the
        next chunk. In the raw file, playback is completely accurate.
      </p>
      <p>
        On a Mac without FFmpeg, Showcast makes the MP4 stream-ready using{' '}
        <code>avconvert</code> (Apple&apos;s AVFoundation tool). AVFoundation
        ignores each chunk&apos;s recorded start time and glues the next chunk
        straight onto that one-frame placeholder. Whenever the last frame of a
        chunk was held on a still screen, that pause simply disappears:
      </p>
      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Chunk</th>
              <th>Frames</th>
              <th>True start</th>
              <th>End if you sum frame lengths</th>
              <th>Last frame&apos;s real hold</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>101</td>
              <td>0 s</td>
              <td>49.851 s</td>
              <td>669 ms (written as 33.3 ms)</td>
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
        After <code>avconvert</code> ran, every frame past the keyframe landed
        early against the music: 267 ms early in one take and 667 ms early in
        another. The re-run crossed two keyframes (at 27.2 s and 50.3 s) and
        jumped 667 ms early at each — finishing more than a full second ahead of
        the soundtrack while the raw file stayed flat the whole time. The jump
        always equals the held frame&apos;s duration minus one frame, and the
        WebM copy inherits the shift because it&apos;s encoded from that MP4.
      </p>
      <p>
        Calm demos pay the highest price. Trek holds frames for long stretches
        (averaging ~13 fps on a 30 fps grid), making it the most exposed{' '}
        <ConfidenceTag level="likely" />. Captions and keyframe stills are timed
        from Node&apos;s clock, so they would slip by the same amount{' '}
        <ConfidenceTag level="likely" />.
      </p>

      <TraceChart
        title="What happens to sync at each keyframe"
        subtitle="The raw recording stays flat and in time. After avconvert, the picture jumps 667 ms ahead of the music at every keyframe."
        guide={[
          {
            label: 'Vertical',
            value: 'Flash timing vs. click (below 0 is early)',
          },
          { label: 'Horizontal', value: 'Time into the take' },
          {
            label: 'Raw recording',
            value: 'Holds steady across keyframes',
            tone: 'engine',
          },
          {
            label: 'After avconvert',
            value: 'Drops 667 ms at each keyframe',
            tone: 'css',
          },
        ]}
        platforms={SINGLE}
        noteFor={() => CHART_NOTES.boundary}
        configFor={() => captureChartConfig('boundary')}
      />

      <h2>How this compares to how teams record demos today</h2>
      <p>
        Stepping back, most product demos still get made in one of two ways:
        someone records their screen by hand and edits it in a timeline, or a
        team wires up a browser test recorder like Playwright&apos;s{' '}
        <code>recordVideo</code>. Each solves half the problem and breaks on the
        other half.
      </p>
      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Approach</th>
              <th>Visual polish &amp; sync</th>
              <th>When the UI changes</th>
              <th>Best fit</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Manual screen recording</strong>
              </td>
              <td>Smooth 60 fps and full creative control on take one</td>
              <td>
                Re-record, re-trim, re-caption, and re-export every screen by
                hand
              </td>
              <td>One-off launch videos that won&apos;t need updates</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-css" aria-hidden="true" />
                <strong>Browser test recorders</strong>
              </td>
              <td>
                Built for failure debugging — stutters on motion, 25 fps
                default, no synced soundtrack
              </td>
              <td>Automated and repeatable</td>
              <td>CI failure artifacts, not customer-facing demos</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-engine" aria-hidden="true" />
                <strong>Demos as code (Showcast)</strong>
              </td>
              <td>
                58.5–60 fps GPU tab capture with soundtrack on the same clock
              </td>
              <td>
                Re-run the script to regenerate MP4, WebM, captions, and stills
              </td>
              <td>Living product walkthroughs that ship alongside the app</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>What demos as code actually achieves</h2>
      <p>
        Treating a walkthrough as code changes the economics of keeping product
        videos fresh. Instead of a demo decaying the week after a release, the
        recording pipeline stays coupled to the running app:
      </p>
      <ul>
        <li>
          <strong>Repeatable takes after every UI change:</strong> when a
          layout, copy block, or theme shifts, you re-run the script instead of
          re-recording and re-editing a timeline from scratch.
        </li>
        <li>
          <strong>One run produces the full publishing bundle:</strong> camera
          focus, cursor glides, captions, and soundtrack timing all live in one
          script, outputting stream-ready MP4, WebM, WebVTT captions, and
          post-take keyframe stills together.
        </li>
        <li>
          <strong>Real-app verification built in:</strong> because the script
          drives the live interface, a broken button or changed flow fails the
          take immediately instead of slipping into an outdated video.
        </li>
      </ul>

      <h2>Retrospective: what held up and what caught me</h2>
      <p>
        Building and measuring Showcast end to end changed what I expected the
        hard part to be. Smooth 60 fps capture from a headless browser
        wasn&apos;t the bottleneck — letting Chrome record its own tab solved
        frame pacing almost for free, and putting the seeded WAV on the same{' '}
        <code>MediaRecorder</code> stream kept audio drift down to roughly 4 ms
        per minute without post-hoc stitching.
      </p>
      <p>
        The real catch was downstream: a completely accurate raw recording being
        quietly rewritten by macOS <code>avconvert</code> whenever a frame was
        held across a keyframe. Writing a flash-and-click harness instead of
        eyeballing the output is what surfaced that bug, and the fix is now
        merged
        <Ref n={7} /> — bringing a 663 ms keyframe jump down to zero on local
        Mac verification. That leaves tab capture as a solid base for demos as
        code, with a real measurement loop to keep future changes honest.
      </p>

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
          Full method, raw tables, and open questions: the Showcast capture deep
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
