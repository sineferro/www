# Publishing

`.github/workflows/site.yml` tests and builds each push and pull request. From `main` it puts the site on the branch `gh-pages`, which
nobody edits by hand. It also builds `main` each night, which brings out the news of that day. GitHub stops doing so once the repository has
had no activity for 60 days, and says so by mail. Turn it on again in the Actions tab.

## Previews

A pull request gets a copy of the site at `/pr-preview/pr-N/`, with a comment that links there. Closing the pull request removes it. A pull
request from a fork is built, but gets no preview.

A preview has a yellow frame, a bar that says it is not the live site, and "[Preview of pull request N]" in its tab. Search engines are
told to leave it out.

A preview is a second build with `BASE=/pr-preview/pr-N`. `scripts/rebase.mjs` puts that path before the links that pages write from
the root, so go on writing them as `/tyto/`. To see one here:

```
BASE=/pr-preview/pr-1 npm run build:preview
BASE=/pr-preview/pr-1 npm run preview
```

## Setup, once

- the repository is public, as GitHub Free has no Pages for a private one
- after the first run on `main`, Settings > Pages > Deploy from a branch: `gh-pages`, `/ (root)`
- a CNAME record of `www.sineferro.dev` to `sineferro.github.io`, and then "Enforce HTTPS" there. The bare domain is not served

## Variables

Each works with `make` and as a repository variable in CI.

- `SITE=https://example.org` builds for another address
- `CF_ANALYTICS` is a Cloudflare Web Analytics token, to count page views and load times. Previews count too, under
  `/pr-preview/`
- `SENTRY_DSN` is the DSN of a Sentry project, to get the errors of the pages, each with a replay of the minute before it, and the
  load times and a whole replay of one visit in ten. Previews report as the environment `preview`, and every visit to them.
  `sentry.client.config.ts` has the settings. Chrome and Edge also profile the visits whose load times are sent, if the page comes
  with the header `Document-Policy: js-profiling`. GitHub Pages cannot send it, so a response header rule in Cloudflare has to

Without the last two the pages load nothing from elsewhere.

## The docs of one project alone

`make PROJECT=tyto` builds only the docs of tyto, with the same look, as a site of their own. Its README is the home page, and its
address is `https://tyto.sineferro.dev` unless `SITE` names another. A link to another project's docs leads to them on GitHub.

With `LOCAL_DOCS` the docs come from a checkout. So a workflow in tyto's repository could do this with a checkout of this one:

```
make PROJECT=tyto LOCAL_DOCS=tyto=../tyto
```

The `docker-` targets build the whole site only. Nothing publishes such a site now.

## Dependencies

`overrides` in `package.json` gives svgo, which comes with Astro, versions of its parsers without known holes. Take it away once svgo
asks for them itself: `npm audit` still says 0 then.
