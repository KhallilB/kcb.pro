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
      title="Recording smooth 60 fps product demos from a headless browser"
      lede="I wanted product demo videos that look like a real screen recording: steady 60 fps motion, music locked to the action, and repeatable from a script. Getting there meant replacing Playwright's built-in recorder, building a flash-and-click sync test, and tracking down a Mac post-processing bug."
      publishedOn="2026-12-09"
    >
      <Callout>
        Letting Chrome record its own tab is much steadier than Playwright&apos;s
        built-in recorder, and the soundtrack stays within a few milliseconds of
        the picture <ConfidenceTag level="verified" />. The biggest issue showed
        up in post-processing: on a Mac without FFmpeg, Apple&apos;s fast-start
        tool dropped paused frames at every keyframe, pushing the video up to
        two-thirds of a second ahead of the music. That bug is now fixed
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
              <th>Cause</th>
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
              <td>Not applicable</td>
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
        Eyeballing a demo video is an easy way to miss real problems. A clip can
        look mostly smooth or sound close to the beat while still dropping
        frames or slipping out of sync.
      </p>
      <p>
        To measure both objectively, I built a test where the picture and sound
        share the same clock: a page that flashes white on every whole second,
        paired with a soundtrack that plays a sharp click on the exact same
        beat. In a clean recording, every flash lands right on its click from
        start to finish. A small script reads each frame&apos;s brightness and
        each click&apos;s timestamp directly from the finished file, so any
        drift or jump shows up immediately.
      </p>
      <p>
        Everything ran on an Apple silicon Mac (macOS 27, headless Chrome 158)
        with no FFmpeg installed. That forced Showcast onto its Mac-only
        finishing path, which turned out to be where the biggest sync bug lived.
      </p>

      <h3>Correcting my own notes</h3>
      <p>
        Midway through writing this up, I noticed my own spec claimed audio
        drift had already been measured at &ldquo;under one frame.&rdquo; It
        hadn&apos;t. That line was a target I had written down earlier, not a
        measurement. Every number in this post is the first real test of it.
      </p>

      <h2>Why Playwright&apos;s built-in recorder stutters</h2>
      <p>
        I started with Playwright&apos;s <code>recordVideo</code>. Under the
        hood, it asks Chrome for a stream of JPEG screenshots and encodes them
        into a video
        <Ref n={1} />. The limit is a five-frame cap on screenshots in flight.
        When the page animates quickly, Chrome skips frames and the encoder
        fills each gap by repeating the previous frame.
      </p>
      <p>
        That works fine for debugging a failed test, but it shows up immediately
        in a product demo on cursor glides, camera zooms, and smooth scrolling.
        Across six 1080p runs, Playwright ranged from 39 to 58 fps with pauses
        up to 367 ms. Tab capture stayed between 58.5 and 60 fps on every run.
      </p>
      <p>
        Watch both cursors below. They replay the exact frame timestamps from
        the 10-second capture, and turning on <strong>0.5× slow-mo</strong>{' '}
        makes the pauses easy to spot.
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
        <code>getDisplayMedia</code> and passes that live video stream straight
        to <code>MediaRecorder</code>
        <Ref n={3} />. Because headless Chrome cannot show a &ldquo;share this
        tab&rdquo; prompt, Showcast launches it with flags that auto-approve the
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
        Two small safeguards keep frame pacing steady on heavy pages. Above
        1440p, Showcast renders at 1× pixel density so the GPU does not stall on
        5K textures. It also avoids taking screenshots mid-take for stills: it
        logs the timestamps during capture and extracts those frames from the
        finished video afterwards.
      </p>

      <h2>Keeping the music on the same clock</h2>
      <p>
        The soundtrack starts as a seeded WAV file generated before the take
        begins, so the same seed always produces the exact same track. During
        capture, the page plays that WAV and mixes its audio track directly into
        the tab&apos;s video stream. One <code>MediaRecorder</code> encodes both
        together, so nothing is stitched afterwards and no sync offset has to be
        guessed.
      </p>
      <p>
        Over a full minute, the audio clock and the page clock disagreed by 3.6
        to 4.9 milliseconds. At that rate, a 30 fps demo would have to run for
        about seven minutes before audio drifted by a single frame.
      </p>

      <TraceChart
        title="How far the music drifts from the picture"
        subtitle="Each dot is one flash. Before the first keyframe they drift by about 3.6 ms a minute, too small to notice for several minutes."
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

      <h2>Where the Mac finishing step dropped sync</h2>
      <p>
        The drift chart above stops at 47 seconds on purpose. Right after that
        point, a much larger shift appeared.
      </p>
      <p>
        Chrome writes an MP4 in chunks, starting a fresh chunk at every
        keyframe. When a chunk ends on a still screen, the recorder does not yet
        know how long that frame will stay visible, so it writes a one-frame
        placeholder and stores the next chunk&apos;s true start time instead. In
        the raw recording, playback stays completely on time.
      </p>
      <p>
        The bug happened in the finishing step. On a Mac without FFmpeg,
        Showcast runs Apple&apos;s <code>avconvert</code> to make the MP4
        stream-ready. AVFoundation ignores each chunk&apos;s recorded start time
        and places the next chunk directly after the one-frame placeholder,
        erasing every millisecond the screen was paused:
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
              <td>None</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Every time a take crossed a held keyframe, the picture jumped 667 ms
        ahead of the music, and the jumps added up across the file. Slower demos
        with long reading pauses took the biggest hit, and the WebM copy
        inherited the shift because it was encoded from that MP4.
      </p>
      <p>
        Drag the timeline below past <strong>27.2 s</strong> and{' '}
        <strong>50.3 s</strong> to see the flash pull ahead of the click beat in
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

      <h2>How this compares to other ways teams record demos</h2>
      <p>
        Most product demos still come from one of two workflows: someone records
        their screen by hand and edits it in a timeline, or a team uses a
        browser test recorder like Playwright&apos;s <code>recordVideo</code>.
        Each solves half the problem and breaks down on the other half.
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
              <td>Smooth 60 fps and full creative control on take one</td>
              <td>
                Re-record, re-trim, re-caption, and re-export every clip by hand
              </td>
              <td>One-off launch videos that rarely change</td>
            </tr>
            <tr>
              <td>
                <span className="study-dot tone-css" aria-hidden="true" />
                <strong>Browser test recorders</strong>
              </td>
              <td>
                Built for debugging: hitches on motion, 25 fps default, no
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

      <h2>What demos as code achieves</h2>
      <p>
        When a walkthrough lives in code, product videos stop going stale right
        after a release. Instead of treating demos as a manual task you put off
        updating, they become part of the build:
      </p>
      <ul>
        <li>
          <strong>Repeatable updates after UI changes:</strong> change a layout,
          update copy, or ship a new theme, then re-run the script instead of
          rebuilding the timeline in a video editor.
        </li>
        <li>
          <strong>One run produces the full publishing bundle:</strong> camera
          zooms, cursor glides, captions, and music timing all live in one file,
          outputting stream-ready MP4, WebM, WebVTT captions, and keyframe
          stills together.
        </li>
        <li>
          <strong>Built-in regression check:</strong> because the script drives
          the live app, a broken button or renamed flow fails the take
          immediately instead of slipping into an outdated video.
        </li>
      </ul>

      <h2>Retrospective</h2>
      <p>
        Going in, I assumed getting smooth 60 fps video out of a headless
        browser would be the hardest part. It wasn&apos;t. Letting Chrome record
        its own tab solved frame pacing almost immediately, and mixing the
        seeded WAV into the same <code>MediaRecorder</code> stream kept audio
        within roughly 4 ms per minute without post-hoc stitching.
      </p>
      <p>
        The real failure was at the very end of the pipeline, where macOS{' '}
        <code>avconvert</code> rewrote an accurate raw recording whenever a
        frame paused across a keyframe. Measuring the output with a
        flash-and-click harness is what surfaced it, and the fix is now merged
        <Ref n={7} />, bringing a 663 ms keyframe jump down to zero on local Mac
        verification. Tab capture gave Showcast the smoothness of a real screen
        recording; measuring it end to end is what made demos as code worth
        trusting.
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
