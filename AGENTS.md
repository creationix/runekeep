# Runekeep: notes for coding agents

An original single-screen wizard puzzle platformer. Plain static files: no framework, no build, no npm packages in what's served.
See README.md for the layout of the code.

## Rules for this project

- **Code budget:** before raising the budget in `code-budget.json`, always spend at least one turn trying to reduce code somewhere
  (anywhere in `src/`, not only in what you just added): dead code, features made unnecessary, duplication. Only then, if the growth
  is meant, run `node code-budget.mjs --update`, and tell the user by how much and why. (Asked for by the project owner.)
- **Levels must be proven winnable.** After changing `src/levels.js`, run `npm run solve` and `npm test`. Stored solutions must win
  without losing a heart.
- **Tests:** `npm test` (budget, physics, levels, PWA) on every change; `npm run test:e2e` (headless Chromium) for anything in the UI.
- **Two hosts.** The game is served by revision (below) and by GitHub Pages from `main` (`creationix.github.io/ultimate-wizard-redux`).
  `src/update.js` registers revision's service worker when `window.appUpdate` exists and the project's own `sw.js` otherwise, so
  keep `sw.js`'s precache list current (a test checks it) and keep every path relative so the GitHub Pages subpath works.
- **Updates never interrupt play.** A level in progress, a pause, an open dialog or the editor all count as busy; a new version is taken
  at a menu, or by "Update now", which hands the level's input recording across the reload and replays it.
- **Zoom:** pinch zoom is left to the reader on menus and the help page; double-tap and pinch zoom are blocked only on the play area
  and the touch controls, which the owner asked for (accidental zoom while mashing Jump on Android).
- **Deploying:** push to GitHub `main` (and the working branch) for Pages, and `git push revision main` for revision.
- **Revision sign-in:** when the agent prints "to sign in, open <link>" with a code, don't just mention it in passing text: ask the
  owner with a blocking question (the AskUserQuestion tool), such as "Link revision now with code `ABCD-EFGH`?", giving the direct
  link from the agent's output (it already carries the code: `https://revision.studio/_revision/activate?code=ABCD-EFGH`), with the
  options "Yes, I've approved it" and "No, not now". (Asked for by the project owner.)

<!-- From https://revision.studio/_revision/AGENTS.md, version a76a7f8c. -->
## Live preview

This repository is served live by revision while you work. This section is a copy of https://revision.studio/usage.md, and it's short on purpose:
what's here always holds, and the rest is read from revision when it's needed. When the agent says this copy is out of date, replace it
with that address's, whole. If you were sent there to set a repository up, put all of it in the repository's `AGENTS.md`, with its first
line, then follow it from step 1.

1. At the start of each session, get the current agent: `curl -fsSLO https://revision.studio/_revision/agent.mjs`. Keep it in `.gitignore`.
   If a running agent prints "this agent is out of date", get it again, stop that agent and start the new one.
2. Run `node agent.mjs --server https://revision.studio` in the background, and read its output.
3. If it prints "to sign in, open <link>", show the user that link and its code, and wait.
   It carries on by itself once they approve.
4. Tell the user the URL from its "live at" line: this checkout's session, at `<project>---<id>.revision.site`.
   Leave the agent running: it publishes each save there. Once the agent has stopped, the session's pages say it ended,
   and it's removed a week later. Deploys are kept.
5. To deploy, push to the `revision` remote the agent set up. `git push revision main` is served at
   `<project>.revision.site`, any other branch at `<project>--<branch>.revision.site`, and any commit at
   `<project>--<first 7 characters of its id>.revision.site`. A pushed tag is at `<project>--<tag>.revision.site`, with
   anything but letters and digits as a dash: `v1.0` is `--v1-0`. Only commits that were pushed have an address.
   The push prints the URL, and deploys stay up without the agent.
6. Before saying a deploy is live, check it: `curl -sI <url> | grep -i x-revision-commit` is the commit being served,
   which should be `git rev-parse HEAD`. For the session, `x-revision-root` is the tree in the agent's latest "published" line.

Only files git doesn't ignore are served, so build output in an ignored directory isn't. A symbolic link is served as what it leads to,
if that's inside the repository.

## What always holds

- **No build step.** No bundler, no Vite, no `dist/`, no packages from npm in what's served: write TypeScript and plain CSS, and the
  project's own modules. A build the project had before it came here is left alone.
- **Offline first, from the first commit.** Every app registers revision's service worker, and reloads to a new version when nobody's in
  the middle of anything.
- **An app, not a page, on a phone.** Anything touched or installed follows the phone practices.
- **Data is SQL on the server, a database to each address.** No server code. Every action is public, so its SQL is its only guard.
- **Check before saying it's live,** as step 6 says, and try what matters in a real browser: with the service worker in charge, after a save.
  What involves signing in isn't tested until a person has clicked through it.
- **It must run without revision too,** if the project is ever opened from a plain copy: `window.appUpdate?.`,
  `navigator.serviceWorker?.register(...).catch(() => {})`, and `import("/_revision/sql.js")` inside a `try`.
- **A budget for the code.** The project's own code is counted, and a change that grows it past its budget is made simpler, or the
  budget is raised where the user sees it.
- **Say what you worked around.** If something about revision should change, or you had to adapt to it, tell the user, so it's fixed
  for every project.

## Read these when they're needed

Each is one page. Read it before the work it's about, not all of them at the start.

- https://revision.studio/usage/changes.md: what changed in revision, newest first. Read at the start of each session, down to the date you last did.
- https://revision.studio/usage/build.md: TypeScript, JSX, Markdown pages, the shared head, the version every page is told. Before writing code.
- https://revision.studio/usage/offline.md: the starting pattern in full, `appUpdate`, the service worker, installing. Before the first page.
- https://revision.studio/usage/phone.md: the manifest, touch, full screen, sound. Before anything that's touched.
- https://revision.studio/usage/data.md: migrations, actions, who's calling, signing in, what belongs to an address and what to a project.
  Before storing anything.
- https://revision.studio/usage/practices.md: the code budget, and how to keep a project small. When the project has more than a few files.
- https://revision.studio/usage/cloud.md: publishing with `--once`, and what else differs. Before starting the agent in a cloud coding session,
  or anywhere a process can't be kept running.
- https://revision.studio/usage/all.md: all of them together.
