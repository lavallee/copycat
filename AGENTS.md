# Working on Copycat

Node 22 or later, plain JavaScript modules. [docs/architecture.md](docs/architecture.md) says
what each file is for. Run `npm test` and `npm run check` for any change, and
`npm run test:browser` and `npm run test:extension` after a change in behaviour.

## Rules that keep it safe

- Source positions come from the parser and the registered config, never from the browser.
  Refuse ambiguous mappings and stale hashes. Preserve the markup around an edit.
- Commands, paths and settings come from the server's config and environment only.
- Keep a draft recoverable on every error path. Nothing but a person's save writes source.
- Add a publishing guard in `Publisher.blockers` with a test in `tests/publish.test.js`, not
  in the editor alone. Report only what the command's exit said.
- Do not widen the live agent's sandbox, and never add an approval that lasts beyond one
  command or file change.
- Do not add extension permissions. Screenshots use `activeTab`.
- `/chat-stream` must keep the same key, origin and Host checks as the `chat` operation.
  `/agent/` answers loopback only.

## Things that are easy to break

- `extension/editor.js`, `markdown.js`, `html.js` and `formatting.js` have no dependencies and
  no build, so the unpacked extension runs as it is. Load the three models before the editor.
- The splice functions in `src/draft.js` are repeated in the editor's "shared draft" section
  and must stay the same.
- An HTML edit is a change at offsets the model gave. Never serialise the page's DOM into the
  file.
- The editor must keep working with a host that offers no chat, no stream and no strip.
- On a phone, anything fixed to the bottom must use `--cc-kb` or `--cc-dock`, or it sits under
  the keyboard.
- `web/chat.js` and `extension/chat.js` are built: change `chat/` and run `npm run build:chat`,
  which also rewrites `THIRD-PARTY-NOTICES.txt`. Changes to the chat components belong in
  [Leyline](https://github.com/lavallee/leyline);
  `node scripts/update-chat-library.js --source /path/to/leyline` pins a new version.
- The files in `tests/fixtures/deck/site/lib` are copied from Artoo and pinned by hash in
  `PINNED.json`. Do not edit them here.

## Tests

Browser tests work on temporary copies with stand-in agents, runners and release commands.
Never point one at a real page, agent or release. Wait for a condition, not a length of time.
