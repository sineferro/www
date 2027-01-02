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
- `SENTRY_DSN` is the DSN of a Sentry project, to get the errors of the pages, and nothing else. Previews report as the environment
  `preview`. `sentry.client.config.ts` has the settings

Without the last two the pages load nothing from elsewhere.

## Flame graphs

The page at `/flamegraphs/` is drawn from artifacts of the projects' CI: `timings` of the run of `ci.yml`, and `profile` of that of
`profile.yml`, both on `main` or on the tag, for the commit in `releases/action.yml`. GitHub gives an artifact only to a request with a
token. The workflow uses its own. GitHub's docs say that it is limited to this repository and do not say that it can fetch artifacts of
others, so look at the page after the first run. If it says that GitHub did not let the build fetch the data, add a repository secret
`ARTIFACTS_TOKEN`: a fine-grained token with read access to public repositories and nothing else.

What was fetched is kept in `.cache/flame/` and not asked for again until the pin moves. CI keeps that directory in the Actions cache,
which drops what nobody used for 7 days; the nightly build uses it. It is not committed, and `make clean` removes it. GitHub keeps the
artifacts themselves for 90 days at most, and some workflows for 14. If both are gone, the page says so. Run `ci` again on the tag
(`gh workflow run ci.yml -R OWNER/NAME --ref vX.Y.Z`, and the same for `profile.yml`), and the next build of the site has the data.

To see the page here, run `GITHUB_TOKEN=$(gh auth token) make`. A container build keeps what its first step fetched until the pin
changes; build with `--no-cache` to ask again.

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
