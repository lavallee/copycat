# Copycat

Copycat lets you edit a web page where you read it. You click a sentence on the page, change
it, look over what you changed, and save. The change goes into the file the page was made
from: Markdown, hand-written HTML, or React/TSX.

It is for people who keep a site's content in files and would like to fix a headline without
hunting for the line it lives on. It runs on your own machine, on pages you list.

![The review panel beside a page: one change, with the text before and after](docs/images/review.png)

## Quick start

You need Node 22 or later, a Chromium-based browser, and a Unix shell (Linux or macOS).

```sh
git clone https://github.com/lavallee/copycat.git
cd copycat
npm ci
npm run example
```

Open <http://127.0.0.1:8940/>. The page is built from `examples/markdown/content.md`. Click
any text except the title and type, press **Review**, then **Save to source**. Copycat writes
the Markdown file and rebuilds the page. `git diff` shows what changed, and
`git checkout examples` puts it back.

`npm run example:html` does the same with a hand-written HTML file.

## Use it on your own page

Copycat needs the file your text is in, the built page it appears on, and the command that
builds one from the other. Put a `copycat.json` beside your content:

```json
{
  "root": ".",
  "state": ".copycat",
  "pages": [
    {
      "name": "My page",
      "selector": "main",
      "serve": { "dir": "site", "path": "/" },
      "conflicts": "file",
      "sources": [
        { "file": "content.md", "markdown": true, "live": true, "sourceView": true, "scope": "main" }
      ],
      "build": { "command": ["npm", "run", "build"] }
    }
  ]
}
```

`serve.dir` is the folder with the built `index.html`, and `scope` is the part of the page
your file fills. Then, from the Copycat folder:

```sh
COPYCAT_CONFIG=/path/to/copycat.json npm start
```

For a hand-written HTML file, leave out `build` and use
`{ "file": "site/index.html", "html": true, "sourceView": true, "scope": "main" }` as the
source. Add `.copycat/` to your `.gitignore`: it holds a private key and your drafts.

If a heading or other text on the page comes from a template and not from your file, name it
in `"exclude"`. Text that Copycat cannot trace to exactly one place in your files stays
read-only. [docs/configuration.md](docs/configuration.md) has every setting.

## What else it does

- Comments, a source view, version history, and images pasted into the page.
- Several browsers on one page share a draft, including a phone.
- A chat with a coding agent (Codex or Claude Code) that edits your draft and leaves saving
  to you. It is off until you [configure it](docs/agents.md).
- Slide decks made with [Artoo](https://github.com/lavallee/artoo)'s deck library, edited on
  the slide.
- [Publishing](docs/publishing.md) from the page with a release command you name.
- [Feedback](docs/feedback.md) on pages whose source it does not know.
- [One server](docs/registrations.md) for several projects,
  [shared text](docs/includes.md), and [work sent elsewhere](docs/dispatch.md).

[docs/editing.md](docs/editing.md) describes the editor in full.

## The browser extension

With the extension you edit a page at its real address, not a copy that Copycat serves. Give
the page a `"url"` in the configuration, start Copycat, and then:

1. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick the
   `extension/` folder.
2. In the extension's options, enter `http://127.0.0.1:8940` and the key from the `token` file
   in your state folder.
3. Open the page and click the Copycat button, or press Alt+Shift+E.

`npm start` with no configuration opens a sandbox where you can try this on a sample React
page. Its key is in `.copycat/token`.

## Limits

- It edits text. It does not build pages, and it does not commit or push.
- The Markdown it reads is a plain subset: no nested lists, reference links or backslash
  escapes. A page that uses them may stay partly read-only.
- On React/TSX pages you can change words, bold and italic, and add plain paragraphs. You
  cannot delete or reorder anything.
- Text drawn inside SVG charts is not editable, except in decks that ask for it.
- A save checks that no file changed underneath, and keeps the original bytes. It is not a
  crash-proof transaction, so keep your content in git.
- This release was tested on Linux with Chromium. The npm scripts use a POSIX shell, so they do
  not run in the Windows command prompt.

The server listens on your machine only. Anyone with the pairing key can change your files,
so keep it private. To reach it from another device, put it behind HTTPS with a sign-in of
your own, and list that address in `COPYCAT_HOST_ORIGINS`.

## Development

```sh
npm test                 # server, adapters, drafts, agents, publishing
npm run check            # syntax
npm run test:browser     # the editor, in an installed Chrome or Chromium
npm run test:extension   # the extension; needs Chromium or Chrome for Testing
```

`npx playwright install chromium` provides a browser if you have none, and `CHROMIUM_PATH`
names one. The browser tests use fixed local ports; `COPYCAT_TEST_PORT` moves most of them.
[docs/architecture.md](docs/architecture.md) explains the design, and [AGENTS.md](AGENTS.md)
has the rules for changing it. The CI workflow runs only when started by hand.

## Credits and licence

Copycat is by Marc Lavallee, under the [MIT licence](LICENSE). The chat panel and agent
transport come from [Leyline](https://github.com/lavallee/leyline), and the deck library in
the tests from [Artoo](https://github.com/lavallee/artoo), both by the same author and MIT.
Source mapping uses [TypeScript](https://github.com/microsoft/TypeScript) and
[entities](https://github.com/fb55/entities). The bundled chat panel contains React, Radix
UI, Lucide icons and other packages, listed with their licences in
[THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
