# Agents

Copycat works without any agent. A page gets one when its entry in the server's
configuration names it, and the browser can never choose or change it. The agent's CLI
sends what it is given (the page's source, comments and your request) to its own model
provider, as it does in a terminal.

## One-shot agent

```jsonc
"agent": { "preset": "codex", "timeout": 300 }
```

`codex` runs the Codex CLI in a read-only sandbox with no shell. `claude` runs Claude Code
in print mode with Read, Grep and Glob only. `command` runs a command of your own
(`"command": ["/path/to/program", "arg"]`), which reads the prompt on stdin and prints
JSON: `{"summary": "…", "edits": [{"file": "…", "find": "…", "replace": "…", "reason": "…"}]}`.
Each edit is checked against the source, then joins your draft, where you can undo it.

## Live agent

```jsonc
"agent": { "preset": "codex" },
"chat": { "appServer": ["/absolute/path/to/codex", "app-server"], "workspace": "work" }
```

The chat then runs on the Codex app-server. The agent edits your draft while it works, and
you can steer it, stop it and take back any edit. It can write files only in the page's
`workspace` folder, and asks you once for anything beyond that. It cannot save. It reaches
the page through `bin/copycat-doc.mjs`, over loopback, with a key the server wrote to
`~/.local/state/copycat/agent-PORT.json`.

`chat.format` tells the agent about your page's own markup, `chat.askTimeout` is how many
seconds a question waits before it is declined (300), and `chat.timeout` is how long one
request may run (900).

## Profiles (optional)

A profile gives the live agent a named role: instructions and some read-only context. They
come from executables called `toucan-profiles-NAME` on the server's `PATH`, the plugin
convention of [Toucan](https://github.com/lavallee/toucan). With none installed the chat
shows no profile menu. A plugin answers two calls with JSON:

| Call | Answer |
| --- | --- |
| `toucan-profiles-NAME list` | `{ "profiles": [{ "id": "editor", "name": "Editor", "description": "…", "color": "…" }] }` |
| `toucan-profiles-NAME get editor` | `{ "name", "description", "instructions", "workdir", "context": ["style.md"], "budget": 24000 }` |

`context` files are read from inside `workdir` only, up to `budget` characters. A profile
does not widen what the agent may write.
