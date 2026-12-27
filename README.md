# www.sineferro.dev

The website of the [sineferro](https://github.com/sineferro) projects, built with [Astro](https://astro.build) and
[Starlight](https://starlight.astro.build) and published to GitHub Pages from `main`. A pull request gets a preview.

```
make                # the site, in dist/; a broken internal link fails it
make dev            # a local server that follows edits, at http://localhost:4321
make test           # the tests of the docs conversion
make check          # types
```

Those need Node. With only Docker or nerdctl, use these instead:

```
make docker-dev     # a local server that follows edits
make docker-build   # everything CI runs, and the site in dist/
make docker-serve   # the built site, served as it will be published
make docker-stop    # stops either server from another terminal
```

`make SITE=https://example.org` builds for another address, as does a repository variable named `SITE` in CI.
`make help` lists the rest. `PORT=8080` moves the server, and `ENGINE=nerdctl` picks the engine where both are installed.

## Where things are

- `docs/`: the pages of the site itself, a directory for each project among them. Write here
- `projects/`: a file for each project whose docs the site has: its repository, license, API and sidebar
- `releases/`: the release of each project whose docs the site has
- `src/`: the look and the components. A page imports them as `#components/NAME.astro`
- `lib/`: what a build is of, and how a project's Markdown and OpenAPI become pages
- `scripts/`: the commands around `astro build`
- `src/content/docs/`: all pages as the build reads them. It is written anew by each build, so edit nothing there

## Publishing

`.github/workflows/site.yml` tests and builds each push and pull request. From `main` it puts the site on the branch `gh-pages`. A pull
request goes to `/pr-preview/pr-N/` beside it, with a comment that links there, until it is closed. One from a fork is only built.
Nobody edits `gh-pages` by hand.

A preview is a second build with `BASE=/pr-preview/pr-N`. `scripts/rebase.mjs` puts that path before the links that pages write from
the root, so go on writing them as `/tyto/`. To see one here: `BASE=/pr-preview/pr-1 npm run build:preview`, then
`BASE=/pr-preview/pr-1 npm run preview`.

It needs, once:

- the repository to be public, as GitHub Free has no Pages for a private one
- after the first run on `main`, Settings > Pages > Deploy from a branch: `gh-pages`, `/ (root)`
- a CNAME record of `www.sineferro.dev` to `sineferro.github.io`, and then "Enforce HTTPS" there. The bare domain is not served

## Where the pages come from

The site's own pages are in `docs`: the home page, and a page for a project, such as `tyto/index.mdx`.
The projects' docs are not kept here: `npm run sync`, which the targets above run first, fetches them at the releases in
`releases/action.yml` and writes them to `src/content/docs/NAME/docs`. The `README.md`
of a directory is the page of that directory. Fix a mistake in one of those in its project.

To build from docs that are not released yet, name their checkouts:
`LOCAL_DOCS=tyto=../tyto,qemu-build=../qemu-build make`. A project left out comes from its pin. The `docker-` targets do not read it.

`overrides` in `package.json` gives svgo, which comes with Astro, versions of its parsers without known holes. Take it away once svgo
asks for them itself: `npm audit` still says 0 then.

A new release needs one line changed in `releases/action.yml`: the commit, and the tag behind it. Dependabot looks once a day and
opens a pull request that does it, whose checks build the site with the new docs. The file has the form of an action only so that
Dependabot reads it, and nothing runs it. When a check fails, the site has to follow in that pull request. A new page outside
`docs/reference` also needs a place in the `sidebar` of `projects/NAME.mjs`. A page that moves from one project to another goes in
`moved` there, for a redirect. Then read the project's page again, `docs/NAME/index.mdx`, and its words in `src/home/words.ts`,
beside its README. If the page of tyto shows answers of an older release, run them anew.

A project that is not released yet has its file in `projects/`, and no line in `releases/action.yml`. Its docs are in a build
only where `LOCAL_DOCS` names it, and each of their pages says that it is not released. With its first release, give it a line
there. On its page the section "When it is released" becomes "Get started",
with its command and without what is to come. Read the whole page again, too. The home page follows by itself. With that of
belfry, also have `begin` in `src/home/words.ts` lead to its labs, give the home page a first button that does (`actions` in
`docs/index.mdx`), and mend parliament's page,
which says that belfry is not released yet.

To add a project, give it a page in `docs/NAME`, a place on the home page, and a file in `projects/`, which `projects/index.mjs`
lists. `lib/projects.mjs` says what is in it. If a part of it has another license, `except`
says so in the footer of its docs. Its mark goes in `src/assets/marks`: as `NAME.svg` for
its page, in heavier lines as `NAME-small.svg`, and as `NAME-tiny.svg` for the line on a phone.

A project's page says what the project is, for whom, and the first command. Counts, lists, versions and how far it is stay in its
README and docs, which the site takes from the project. Written here too, they grow old.

The demos on the projects' pages show answers that were recorded. A test fails once `releases/action.yml` has a later release than
theirs: run the program anew, mend the answers if they differ, and then the version.

## The docs of one project alone

`make PROJECT=tyto` builds only the docs of tyto, with the same look, as a site of their own: its README is the home page, and its
address is `https://tyto.sineferro.dev` unless `SITE` names another. With `LOCAL_DOCS` the docs come from a checkout, so a workflow in
tyto's repository could build its docs with a checkout of this one:

```
make PROJECT=tyto LOCAL_DOCS=tyto=../tyto
```

A link to another project's docs leads to them on GitHub there. The `docker-` targets build the whole site only. Nothing publishes
such a site now.

## The home page

All words of its cards, dial, engine, capture and tiles are in `src/home/words.ts`. A new project needs these things there and beside it:

- its sentence in `catalog.lines`, which makes its tile. The tiles go up through the layers. One that is no program of its own but
  goes with them, as owlet does, is a part: it has it in `catalog.beside`, which puts it under the rule and gives its mark the
  colours of the parts, and its line for the About page in `beside`
- its place in `layers`, for the picture on the About page, unless it is in `beside`
- its step in `src/home/facts.ts`: 1 for the data center, 2 for the machine, 3 for what is inside it
- its place beside the line, in `src/components/home/DepthLine.astro`
- its name in `uses` of each scenario that it takes part in. The line goes as deep as the deepest of them

belfry and qemu-build are in no scenario, so they have only their words in `catalog.beside` and `beside`.

How far a project is, the page takes from the same two places: in development without a file in `projects/`, not released without a
line in `releases/action.yml`, and else released. So a release is the edit above and none here.

Where a scenario starts from real machines, `real` names what comes from them in place of a `tool`. The line then goes from the
cluster to the projects beside the waves, and so does the light. The waves rest, unless `uses` has a project that simulates.

The dial has a stop in `src/home/dial.ts` for each of `settings`, and real hardware is the last. A setting that came with a later
tyto has the release in `since`, and links to its guide once the release of tyto in `releases/action.yml` is that far.

The picture for links, `public/social.png`, has the headline in it. No build makes it, so draw it anew when that changes.

The engine below it is drawn by `src/home/engine.ts` from one angle of the crank: `pose` says where each part is, for the page
as it is built and for the script that runs it.

A piece of news is a page in `docs/news` with a `date`. One with `draft: true` shows on the dev server only. The
news page, its feed and the links to them are built once there is a piece that is not a draft.

## The API pages

`lib/api.mjs` makes the page of an API out of its OpenAPI document, the `spec` of an `api` in `projects/NAME.mjs`. Nothing about a
call is written here: a new one is on the page once the document has it. The document needs:

- for each call an `operationId`, which is its anchor, a `summary` and a tag, or the build fails
- `tags` in the order in which the page is to have them, with descriptions
- an `example` of a body where the required members do not make a good one
- the `http` security scheme, for the header of the commands

A project with several APIs has a list of them as its `api`. For one that is served over a Unix socket, `socket` is what stands for
the path of the socket in the commands.

All descriptions are Markdown, with links relative to the document. `address` and `token` there are what the commands
on the page begin with. What all paths begin with is part of the address.

The document of tyto's last release has no words of its own yet. Until it does, `guide`, `about`, `notes` and `groups` say where they
come from: the tables of its operator guide. A call that is in no group comes last, under Other. One that the tables leave out
needs a note there, or the build fails. Take the four away once the document has a summary and a tag for each call.

After the build `scripts/links.mjs` checks the links of all pages, those in components too.

## Analytics

A build with `CF_ANALYTICS` set to a Cloudflare Web Analytics token, by `make` or as a repository variable in CI, counts page
views and load times. Without it the pages load nothing from elsewhere.

## License

Copyright (c) 2026 Nick Cammorato.

The site's own text and drawings, wherever they are kept, are under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (`LICENSE-CONTENT`). The code is under BSD-3-Clause (`LICENSE`).

The docs that the build fetches keep the licenses of their projects, and the Red Hat typefaces are under
the SIL Open Font License (`public/OFL.txt`).
