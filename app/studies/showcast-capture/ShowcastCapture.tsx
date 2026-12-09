import { Callout, ConfidenceTag, StudyLayout } from '../components/StudyLayout'
import { TraceChart } from '../components/TraceChart'
import { CHART_NOTES, SINGLE, captureChartConfig } from './chart-configs'
import { CadenceCompare, KeyframeSyncCompare } from './demos'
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
      lede="I wanted product demo videos that look like a real screen recording — smooth 60 fps motion, music locked to the action, and reproducible from a script. Getting there meant ditching Playwright's built-in recorder, wiring up a flash-and-click sync test, and chasing one weird number until it exposed a real Mac bug."
      publishedOn="2026-12-09"
    >
      <Callout>
        Letting Chrome record its own tab beats Playwright&apos;s built-in
        recorder hands down, and the soundtrack stays within a few milliseconds
        of the picture <ConfidenceTag level="verified" />. The real plot twist
        showed up at the finish line: on a Mac without FFmpeg, Apple&apos;s
        fast-start tool quietly deleted paused frames at every keyframe, pushing
        the video up to two-thirds of a second ahead of the music — a bug
        that&apos;s now fixed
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
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Smoothness</strong>
              </td>
              <td>39–58 fps, with visible freezes up to 367 ms</td>
              <td>58.5–60 fps every run</td>
              <td>
                Screenshots queue behind a five-frame cap
                <Ref n={1} />
              </td>
            </tr>
            <tr>
              <td>
                <strong>Audio sync</strong>
              </td>
              <td>Not measured</td>
              <td>Drifts ~4 ms per minute</td>
              <td>Audio and page clocks run slightly apart</td>
            </tr>
            <tr>
              <td>
                <strong>Mac stream-ready MP4</strong>
              </td>
              <td>—</td>
              <td>Jumped 267–667 ms early at keyframes (now fixed)</td>
              <td>
                <code>avconvert</code> ignored chunk start times
                <Ref n={5} />
              </td>
            </tr>
            <tr>
              <td>
                <strong>CI fallback</strong>
              </td>
              <td>25 fps, padded with duplicate frames</td>
              <td>Not used on CI</td>
              <td>
                No <code>fps</code> passed to <code>recordVideo</code>
                <Ref n={2} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>How I tested it</h2>
      <p>
        Eyeballing a demo video is a great way to fool yourself. If a clip looks
        &ldquo;mostly smooth&rdquo; or sounds &ldquo;pretty close to the
        beat,&rdquo; you&apos;ll miss a half-second slip until someone else
        points it out.
      </p>
      <p>
        So I built a tiny stress test where the picture and sound share the same
        clock: a page that flashes white on every whole second, paired with a
        soundtrack that plays a sharp click on the exact same beat. When a
        recording is honest, every flash lands right on its click from start to
        finish. A small script reads every frame&apos;s brightness and every
        click&apos;s timestamp straight out of the finished file, so any drift
        or jump shows up immediately.
      </p>
      <p>
        Everything ran on an Apple silicon Mac (macOS 27, headless Chrome 158)
        with no FFmpeg installed. That forced Showcast onto its Mac-only
        finishing path — which turned out to be the luckiest accident of the
        whole project.
      </p>

      <h3>A quick reality check on my own notes</h3>
      <p>
        Midway through writing this up, I noticed my own spec claimed audio
        drift had already been measured at &ldquo;under one frame.&rdquo; It
        hadn&apos;t. That line was a goal I&apos;d written down months earlier,
        not a measurement. Every number in this post is the first time I
        actually measured it.
      </p>

      <h2>Why Playwright&apos;s built-in recorder stutters</h2>
      <p>
        Like most people, I started with Playwright&apos;s{' '}
        <code>recordVideo</code>. Under the hood, it asks Chrome for a stream of
        JPEG screenshots and stitches them into a video
        <Ref n={1} />. The catch is a hard cap: only five screenshots can be in
        flight at once. The moment the page gets busy, Chrome skips frames and
        the encoder hides the hole by repeating the last frame.
      </p>
      <p>
        That&apos;s fine for debugging a failed test, but brutal for a product
        demo — cursor glides, camera zooms, and smooth scrolls all hitch right
        in front of the viewer. Across six 1080p runs, Playwright bounced
        between 39 and 58 fps with pauses up to 367 ms. Tab capture stayed
        locked at 58.5–60 fps every single time.
      </p>
      <p>
        You don&apos;t have to take my word for it. Watch both cursors below —
        they&apos;re replaying the exact frame timestamps from the 10-second
        capture. Flip on <strong>0.5× slow-mo</strong> if you want the freezes
        to jump right out.
      </p>

      <CadenceCompare />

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
        Instead of pulling screenshots out of Chrome one by one, Showcast lets
        the browser record its own tab. The page calls{' '}
        <code>getDisplayMedia</code> and hands that live video stream straight
        to <code>MediaRecorder</code>
        <Ref n={3} />. Since headless Chrome can&apos;t click &ldquo;Allow&rdquo;
        on a share prompt, Showcast launches it with flags that auto-approve the
        tab and keep rendering on the GPU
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
        Two small choices keep frame pacing steady even on heavy pages. Above
        1440p, Showcast drops to 1× pixel density so the GPU isn&apos;t pushing
        5K textures for no reason. And it never grabs screenshots mid-take for
        stills — it just bookmarks the timestamps and pulls those frames out of
        the finished video afterwards.
      </p>

      <h2>Keeping the music on the same clock</h2>
      <p>
        The soundtrack starts as a seeded WAV file generated before the take
        begins, so the same seed always yields the exact same track. During the
        recording, the page plays that WAV and mixes its audio track right into
        the tab&apos;s video stream. One <code>MediaRecorder</code> encodes
        both together — no stitching after the fact, and no guesswork on sync
        offsets.
      </p>
      <p>
        Over a full minute, the audio clock and the page clock disagreed by just
        3.6 to 4.9 milliseconds. At that pace, a 30 fps demo would have to run
        for roughly seven minutes before audio drifted by a single frame.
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
        Notice that the drift chart above stops at 47 seconds. Right after that,
        something much stranger happened.
      </p>
      <p>
        Chrome writes an MP4 in chunks, starting a fresh chunk at every
        keyframe. When a chunk ends on a still screen, the recorder doesn&apos;t
        know yet how long that frame will stay up, so it writes a one-frame
        placeholder and records the next chunk&apos;s true start time instead.
        In the raw recording, everything plays back on time.
      </p>
      <p>
        Then came the finishing step. On a Mac without FFmpeg, Showcast runs
        Apple&apos;s <code>avconvert</code> to make the MP4 stream-ready.
        AVFoundation ignores each chunk&apos;s recorded start time and glues the
        next chunk straight onto that one-frame placeholder — silently deleting
        every millisecond the screen was paused:
      </p>
      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Chunk</th>
              <th>Frames</th>
              <th>True start</th>
              <th>Sum of frame lengths</th>
              <th>Lost pause</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>101</td>
              <td>0 s</td>
              <td>49.851 s</td>
              <td>669 ms (saved as 33.3 ms)</td>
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
        Every time a take crossed a held keyframe, the picture snapped 667 ms
        ahead of the music — and the jumps stacked up. Calm demos with lots of
        reading pauses paid the highest price, and the WebM copy inherited the
        shift because it was encoded from that MP4.
      </p>
      <p>
        Drag the timeline below past <strong>27.2 s</strong> and{' '}
        <strong>50.3 s</strong> to watch the flash detach from the click beat in
        real time.
      </p>

      <KeyframeSyncCompare />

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
        Zooming out, most product demos still come from one of two places:
        someone records their screen by hand and edits it in a timeline, or a
        team reaches for a browser test recorder like Playwright&apos;s{' '}
        <code>recordVideo</code>. Each nails half the job and falls apart on the
        other half.
      </p>
      <div className="study-table-wrap">
        <table className="study-table">
          <thead>
            <tr>
              <th>Approach</th>
              <th>Look &amp; sync</th>
              <th>When the UI changes</th>
              <th>Best fit</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Manual screen recording</strong>
              </td>
              <td>Silky 60 fps and full creative control on take one</td>
              <td>
                Re-record, re-trim, re-caption, and re-export every clip by hand
              </td>
              <td>One-off launch videos that won&apos;t change</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-css" aria-hidden="true" />
                <strong>Browser test recorders</strong>
              </td>
              <td>
                Built for debugging — hitches on motion, 25 fps default, no
                synced audio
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
                58.5–60 fps GPU tab capture with music on the same clock
              </td>
              <td>
                Re-run the script to regenerate MP4, WebM, captions, and stills
              </td>
              <td>Living walkthroughs that ship alongside the app</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>What demos as code actually buys you</h2>
      <p>
        Once a walkthrough lives in code, product videos stop going stale the
        week after launch. Instead of treating demos as a manual chore you dread
        updating, they become part of the build:
      </p>
      <ul>
        <li>
          <strong>Redesigns don&apos;t break your marketing:</strong> change a
          layout, tweak copy, or ship a new theme, then re-run the script
          instead of booking an afternoon in a video editor.
        </li>
        <li>
          <strong>One command ships the whole bundle:</strong> camera zooms,
          cursor glides, captions, and music timing all live in one file,
          producing stream-ready MP4, WebM, WebVTT captions, and keyframe
          stills together.
        </li>
        <li>
          <strong>Built-in regression check:</strong> because the script drives
          your real app, a broken button or renamed flow fails the take
          immediately instead of slipping into an outdated video.
        </li>
      </ul>

      <h2>Retrospective: what held up and what surprised me</h2>
      <p>
        Going in, I assumed getting smooth 60 fps video out of a headless
        browser would be the hardest part. It wasn&apos;t. Letting Chrome record
        its own tab solved frame pacing almost for free, and putting the seeded
        WAV on the same <code>MediaRecorder</code> stream kept audio locked
        within ~4 ms a minute without any stitching.
      </p>
      <p>
        What actually bit me was the quiet finishing step at the very end: a
        clean raw recording getting rewritten by macOS <code>avconvert</code>{' '}
        whenever a frame paused across a keyframe. Building the flash-and-click
        harness instead of trusting my eyes is what caught it, and the fix is
        now merged
        <Ref n={7} /> — bringing a 663 ms keyframe jump down to zero on local
        Mac verification. Tab capture gave Showcast the visual quality of a real
        screen recording; measuring it end to end is what made demos as code
        worth trusting.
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
