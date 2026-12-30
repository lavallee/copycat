# How it works

Copycat is a Node server, a browser editor and a small extension. There is no database and
no build step for the server or the editor.

## From a page to its source

The server reads the files a page registers and works out which pieces of text in them may be
edited, each with its exact place in the file. The editor finds the same text on the page.
Text that matches nothing, or more than one thing, stays read-only: Copycat refuses rather
than guesses. A save sends ids, new text and the hash of each file as it was read. The server
checks the hashes, prepares every edit and parses the result again, and only then replaces
files. The browser never sends a path, an offset or a command.

There is one adapter for each kind of source. TSX uses the TypeScript parser and writes new
text as escaped strings. Markdown uses a small model that keeps the source position of every
visible character. HTML uses a tokenizer with exact offsets, so an edit changes only the
characters it names. TOML fields and text in JSON files have adapters too.

## Drafts

Edits are a draft until they are saved. For most pages it lives in the browser. A page with a
`live` source has one draft on the server, shared by every browser and agent on it. A change
is a splice against a numbered revision, and the server moves it over whatever was accepted
since. When two changes touch the same characters the first one stands, and the other person
is shown their words to put back.

## Who may do what

- The server listens on loopback. A served page carries a key that is valid until the server
  stops, and its calls must come from an allowed `Host` and `Origin`. The extension uses the
  pairing key.
- Commands for building, publishing, agents and runners come from the configuration file.
- An agent proposes, or edits the draft. Only a person saves.
- A release runs only when every guard in `Publisher.blockers` passes.

## Where things are

| Path | What it is |
| --- | --- |
| `src/server.js` | The API and served pages |
| `src/source.js` | Page registration, source adapters, guarded saves |
| `src/draft.js` | The shared draft |
| `src/chat.js`, `src/agent.js` | The live and one-shot agents |
| `src/publish.js` | Guarded publishing |
| `src/work.js`, `src/sites.js` | Requests, runners and sites opened for feedback |
| `extension/editor.js` | The editor, the same file in served pages and the extension |
| `extension/markdown.js`, `html.js`, `formatting.js` | Text models shared by server and browser |
| `chat/` | The chat panel's source, bundled into `web/chat.js` and `extension/chat.js` |
| `vendor/` | The [Leyline](https://github.com/lavallee/leyline) package: chat panel, agent transport, conversations, history |

The state folder (`.copycat/` by default) holds the pairing key, drafts, conversations,
history, logs and a receipt with the original bytes for every save. It is private.
