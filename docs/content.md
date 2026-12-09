# Edit the portfolio

Edit `app/portfolio/content/index.ts` to change the name, headline, bio paragraphs or contact destinations. Projects live in `projects.ts` and studies in `studies.ts` in the same directory. Each visible project shows its title, summary, links and available views.

## Add a project field

1. Add a project in `projects.ts`, using the `Project` type in `app/portfolio/domain/types.ts` and an existing record as a guide. Choose a slug unique across projects and studies. Give it a short summary and the links you want visitors to use.
2. Keep the project listed and add a `field`. Choose the colours for the **new total** on the Work side from the table below. Give each visible project one of those colours exactly once.
3. Choose a mark. Use `ring` for a project without a custom mark. Its window shows the mark if there’s no other view.
4. Run `bun run build` and `bun run preview`. Open `/work/<slug>` directly, then go home and open the same field. Update launch-content and route expectations if the public set changed.

Showcast uses the gold field and ring mark.

```ts
field: { colour: 'gold', mark: 'ring' }
```

Field colours set the clockwise order on each side. The source of truth is `ORDER` in `app/eclipse/palette.ts`.

| Visible fields on one side | Colours in clockwise order |
| --- | --- |
| 2 | `ultra`, `verm` |
| 3 | `ultra`, `verm`, `gold` |
| 4 | `gold`, `verm`, `bone`, `ultra` |
| 5 | `ultra`, `gold`, `green`, `bone`, `verm` |
| 6 | `ultra`, `gold`, `verm`, `bone`, `green`, `lilac` |

Work needs two to six fields. Studies may have zero, or two to six. One shipped study with a field fails validation. The count fixes the entire colour set. The current home lists Waveboard, kbui and Showcast in that order.

When the home layout changes, run `bun scripts/capture-og.ts` against your local preview to recapture `public/og.png`. Check the screenshot and update `SHARE_ALT` in `app/site/meta.ts` to describe it. Check any colour-specific guide copy. The Waveboard game launcher is reserved for the `waveboard` slug.

To keep an entry in the catalog without publishing a field, omit `field`. Setting a project’s `listed` to `false` also hides it. The build validates the overall catalog, including hidden entries. [Why we check hidden entries](adr/003-validate-the-full-catalog.md).

## Give a project more views

The project window opens on the first view its content supports. When two or more views are available, visitors can switch between them with the moons.

| View | What to add in `projects.ts` |
| --- | --- |
| Try | Set `field.playground` to the embedded playground URL. With no available views, Try shows the project mark. |
| Watch | Add videos to `media` in playback order. Give each an MP4 or WebM `src`, a `poster`, descriptive `alt`, and its width and height. Use `caption` for the demo selector label and `captions` for an English WebVTT track. A WebM can also have an `mp4` fallback. |
| Look | Add `image` entries to `media` in display order. Give each a descriptive `alt` and a short `caption` beneath the image. Visitors can choose thumbnails or open a screenshot at full size. |
| Read | Add at least one section to `brief`. The write-up opens with `about` and ends with the project's role and stack. |

The views follow the order above. The first uses `/work/<slug>`. The others add their phase name, as in `/work/waveboard/read`. Waveboard opens on its recorded walkthrough. Watch plays muted in a larger window and pauses when you leave. With reduced motion, you start playback yourself. Studies have a single Try view. [Why content determines the views](adr/004-derive-views-from-content.md).

## Write a project’s Read page

Give a first-time visitor the point in the opening paragraph. In `about`, name the project, who uses it, and the job it helps them do. Write in third person. A reader who stops there should still be able to describe the project to a friend.

Use three headings in `brief` so visitors can move between projects easily.

| Heading | What to write |
| --- | --- |
| In practice | Show a decision or task the project helps with. Ground it in a documented use or label it as an example. |
| How it works | Explain what the project provides and what the person using it decides. Introduce a term through what it does. For example, explain which tasks can start together before calling that group a wave. |
| What comes next | Name one practical goal or open question. Say what someone could observe to tell whether it worked. Use future tense for planned work. |

Check present-tense claims against the running project or its source. This format borrows the news-writing principle of putting the most important information first, then supporting it with specific details. [Purdue OWL’s guide to the inverted pyramid](https://owl.purdue.edu/owl/subject_specific_writing/journalism_and_journalistic_writing/the_inverted_pyramid.html)

## Add a custom mark

A project mark uses up to three rectangles, circles or curved paths on a 520 × 380 grid. Add its ID to `MarkId` in `app/portfolio/domain/types.ts`. Define its parts and two poses in `MARKS` in `app/eclipse/marks.ts`. The field animates between those poses and the project heading shows the second pose.

## Publish studies

Give each study a unique slug, title and question. A study appears on the Studies side when it is shipped and has a field. The question becomes the line beneath its title. The first publication needs at least two such studies and follows the same colour table as Work.

Once published, the side switch links to `/studies`, and each study has a direct `/studies/<slug>` link. With zero published study fields, these URLs return 404.
