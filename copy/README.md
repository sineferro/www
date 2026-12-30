# The words of the home page

`home/scenarios/` has a document for each scenario of the home page, and `home/capture.mdx` is the one of the capture loops. `home.json`
has the other words of the page, in its order, `layers.json` those of the layers on the About page, and `order.json` the sections of the
home page. Edit them at http://127.0.0.1:4321/keystatic while `make dev` runs, or here.

- **Order and number are fixed.** `src/home/words.ts` says which step of a scenario fails and what the drawings show, by the number of the
  step. If you swap two steps, change it there too
- **A scenario** has its tabs, and the tool or data that it starts from, at the top. Then come the question on one line, the four steps,
  a paragraph on what is true today, and a link. Below its words, each step has a line of its own: what a tool prints as `code`, or a note
  in *italics*. All else is plain words. The site, `make test` and the editor say what they cannot read, and where
- **The capture loops** read as the section does: the two loops with their steps, the three rounds, and below a line the note and the
  link. Each step has its name in **bold**, and its words on the next line
- **Lay out a document as you like.** Wrap the lines, use quotes, and put comments at the top of a scenario after a `#`, or between two
  paragraphs as `{/* a comment */}`. The editor only writes anew the lines, paragraphs and steps in which somebody changed a word
- **A page can include a document** as plain text: `import Bmc from '#copy/home/scenarios/bmc.mdx';`, and `<Bmc />` where it goes. The
  editor cannot open a page with an import, so not on About or in the news
- **What a tool prints was recorded.** Run the tool again before you change it
- **Links** are written as `[text](/address/)` and work in `hero.text`, `dial.mix`, `catalog.order` and `catalog.begin`. So
  does `*italics*`
- **The headline** is also in the picture that shared links show, `public/social.png`. That has to be redrawn by hand
- **A new text** gets its field in the editor by itself. Give it a name there in `lib/editor/labels.ts`, if its key does not say enough
- `make test` checks some rules, for example that no text says a simulated setting is like real hardware. It says which one a text breaks

## A new project

- its sentence in `catalog.lines` of `home.json`, which makes its tile. The tiles go up through the layers. One that only goes with
  the programs, as owlet does, is a part and has it in `catalog.beside`, and one that
  nobody runs, as libhootl, in `catalog.library`
- its line for the About page in `lines` of `layers.json`, and its place in `layers`, `beside` or `library` of
  `src/home/words.ts`

One that takes part in a scenario also needs:

- its step in `src/home/facts.ts`: 1 for the data center, 2 for the machine, 3 for what is inside it
- its place beside the line, in `src/components/home/DepthLine.astro`
- its name in `uses` of each such scenario. The line goes as deep as the deepest of them

How far a project is, the page finds by itself: in development without a file in `projects/`, not released without a line in
`releases/action.yml`, and else released.

## Scenarios and the dial

A scenario that starts from real machines has `real` in `src/home/words.ts`. The line then goes from the cluster to the projects beside
the waves, and the waves rest unless `uses` has a project that simulates.

The dial has a stop in `src/home/dial.ts` for each of `settings`, and real hardware is the last. A setting that came with a later tyto
has the release in `since`, and links to its guide once the release in `releases/action.yml` is that far.
