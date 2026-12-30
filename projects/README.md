# The projects

Each project whose docs the site has is a file here, which `index.mjs` lists. `lib/projects.mjs` says what is in one.

`npm run sync`, which every build runs first, fetches the docs at the releases in `releases/action.yml`. The `README.md` of a directory
is the page of that directory. To build from docs that are not released yet, name their checkouts. A project left out comes from its
release:

```
LOCAL_DOCS=tyto=../tyto,qemu-build=../qemu-build make
```

## Which uses which

The pages in `/dependencies/` are made of the same releases. `lib/dependencies.mjs` reads what a project uses of the others:

- the packages that it imports, from `go.mod` and the import statements outside of tests
- what its container image has inside, from the `FROM`, `ADD` and `COPY` lines of its Dockerfiles
- what it starts, from the images and downloads that its YAML and `.env` files name

`.github`, `docs` and `testdata` are left out, as is what a script does. `lib/graph.mjs` groups the packages and draws them. A new
project is in the drawing once it is in `index.mjs` and has docs.

## A new release

Dependabot looks once a day, and opens a pull request that changes the line in `releases/action.yml`: the commit, and the tag behind
it. The file has the form of an action only so that Dependabot reads it, and nothing runs it. The site follows in that pull request:

- a new page outside `docs/reference` needs a place in `sidebar`
- a page that went to another project goes in `moved`, for a redirect
- a test fails if a demo shows answers of an older release. Run the program again, correct the answers if they differ, and then update
  the version
- read the project's page, `docs/NAME/index.mdx`, and its words in `copy/` beside its README

## A new project

1. A page, `docs/NAME/index.mdx`, and a file here. If a part of it has another license, `except` says so in the footer of its docs.
2. Its mark in `src/assets/marks`: `NAME.svg` for its page, `NAME-small.svg` in heavier lines, and `NAME-tiny.svg` for the line on a
   phone. roost and belfry lose their owl as they shrink: `-small` from 72 pixels, `-nest` from 48, `-tiny` from 24, and `-least`,
   the crescent or the sun, below. A project without a mark is shown without one until the files are there.
3. [Its place on the home page](../copy/README.md#a-new-project).

Before its first release it has no line in `releases/action.yml`. Its docs are then in a build only where `LOCAL_DOCS` names it, and
each of their pages says that it is not released.

With the first release, give it that line. A project that has no releases, as belfry, has no line there and
`follows: 'main'` in its file: each build takes its docs as they are then, and the site is built each night. On its page the section "When it is released" becomes "Get started", with its command and
without what is to come. The home page follows by itself. For belfry there is more: `catalog.begin` in `copy/home.json` is to lead to its
labs, as is the second button at the top of the home page (`src/components/Hero.astro`), and parliament's page says that belfry is not released.

## API pages

`lib/api.mjs` makes the page of an API out of its OpenAPI document, the `spec` of an `api`. A project with several has a list. Nothing
about a call is written here. The document needs:

- for each call an `operationId`, which is its anchor, a `summary` and a tag, or the build fails
- `tags` in the order in which the page is to have them, with descriptions
- an `example` of a body where the required members do not make a good one
- the `http` security scheme, for the header of the commands

Descriptions are Markdown, with links relative to the document. The commands on the page begin with `address` and `token`, and for an
API on a Unix socket `socket` stands for its path.
