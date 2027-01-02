# Working on the site

It is built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build). `main` is what is published, and a pull
request gets a preview.

The site takes each project's docs from that project's repository, so fix a mistake in them there.

## Run it

With Node:

```
make dev            # a local server that follows edits, at http://127.0.0.1:4321
make                # the site, in dist/; a broken internal link fails it
make test check     # the tests, and the types
```

With only Docker or nerdctl, use `make docker-dev` and `make docker-build`. `make help` lists the rest.

## Write

The words of the home page, the About page and the news have an editor, [Keystatic](https://keystatic.com). It runs on your machine, needs
no account, and writes to the files of your checkout.

1. Make a branch and run `make dev`.
2. Open http://127.0.0.1:4321/keystatic and pick what to change.
3. Press "Save", or "Create" for a new piece of news. That writes the file, and http://127.0.0.1:4321 shows it.
4. Look at what changed with `git status` and `git diff`, and run `make test`.
5. Commit it and open a pull request. CI builds it, checks its links, and comments with a link to a
   preview.
6. Merge it, and the site is published.

### What you can edit

- **Home page**: you see the page itself. Click a text and type. On a tab or a button, double-click. Enter ends a text, and Escape puts
  back what was there. Text with links, text in a drawing and what a tool printed open in a field beside the page. "Phone" shows the page at
  the width of a phone
- **Home page: the sections**: drag them into another order, or take one out. The headline stays at the top. Other pages link to the
  capture loops and the projects, and the build fails if you take one of those out before you change the links
- **About: the layers**: the picture on the About page, edited in the same way
- **About** and **News**: a text editor that shows the demos and drawings in place. The + button adds one. "Show the page" puts the page
  beside the text, or over it in a small window, as you last saved it

### A piece of news

It starts as a draft. A draft shows on your dev server only, not in a preview or on the site. Clear "Draft" and save once it is to
go out. The news page, its feed and the links to them appear with the first published piece.

With a date to come, a piece waits after it is merged. It goes out with the first build of that day, soon after midnight UTC, or later if
GitHub is busy. Your dev server and previews show it before, as "Scheduled for" its day.

Give each picture a description, or `make test` fails. Pictures go into `public/news/`, each with a name of its
own, so commit them too. Leave the address alone once
the piece is out, as links to it would break.

### Saving, and what you have not saved

- What you typed and did not save stays in your browser, and is there when you come back. "Reset changes", or "Reset" on the
  home page, drops it
- The editor works in one browser tab at a time. A second one says so
- "Save" says so and writes nothing if the file could not keep all of your text, such as a divider in a table cell
- The editor drops some of what one can write by hand: titles of links, the alignment of table columns, footnotes, and pictures that are
  not in the piece's own folder in `public/news/`. Edit a file with those in a text editor
- If a pull or another program changed a file after you opened it, "Save" asks first. "Replace it with mine" undoes that change, "Load the
  changed text" drops what you typed, and "Not now" leaves both as they are
- The editor is off in every build, and on a dev server that other machines can reach

### What has no editor

- **A project's page**, `docs/NAME/index.mdx`. It says what the project is, who it is for, and the first command. Leave counts, lists and
  versions to the project's own docs, because here they go out of date
- **The labels in a drawing**, in `src/home/words.ts`

[copy/README.md](copy/README.md) says more about the words of the home page.

## Where things are

| | |
|---|---|
| `docs/` | the pages of the site itself |
| `copy/` | the words of the home page, and of the layers on the About page |
| `projects/` | a file for each project: its docs, API and sidebar. [How to add one or take a release](projects/README.md) |
| `releases/` | the release of each project whose docs the site has. The build also draws from its files and CI data |
| `src/` | the look and the components |
| `lib/`, `scripts/`, `test/` | what turns a project's docs into pages, the editor, the build commands, and the tests |
| `src/content/docs/` | all pages as the build reads them. Every build rewrites it, so edit nothing there |

[PUBLISHING.md](PUBLISHING.md) has the rest: previews, the setup of GitHub Pages, and building for another address.
