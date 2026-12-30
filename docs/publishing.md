# Publishing from the page

Publishing is off unless a page's own entry in the server's configuration names a
release command. With one, the page's owner can put **saved** source live from the
editor: Save, then **Publish**, read what will ship, **Publish now**.

```jsonc
{
  "pages": [{
    "name": "…",
    "publish": {
      "command": ["/absolute/path/to/executable", "arg", "…"],   // required; absolute executable
      "checks": [["/absolute/path/to/npm", "test"]],              // optional; run first, in order
      "label": "Website release: checks, push, deploy",      // optional; shown to the owner
      "allowDraft": false,                                         // optional; see "Artifact status"
      "artifact": "artifact.toml",                                 // optional; where the status is read
      "timeout": 1800                                              // optional; seconds per command
    }
  }]
}
```

Keep this in the ignored `copycat.local.json`. The command is whatever the site's
release really is: a script that commits, pushes and deploys, for example. Copycat does not deploy anything itself.

## What the browser can and cannot do

The browser sends the page's address and the file revisions it is showing. That is
all the server reads. A request carrying anything else (`command`, `cwd`, `checks`,
`allowDraft`, a path) is refused by name. The command, its arguments, its working
directory (the page's source root), the checks and every setting above come from the
server's configuration file only. The panel shows `label` and never the command or
its paths. The release log stays on the server.

## When Publish is offered, and when it is refused

The button appears once this page has a save that has not been published. The server
refuses a release, with the reason in the panel, while any of these holds. Each is
checked when the panel opens, when the release is asked for, and again at the head
of the save queue, immediately before the command runs.

| Guard | Why |
| --- | --- |
| Publishing is not configured, the configuration is malformed (a relative executable, an empty argument, bad `checks`), or the server is in sandbox mode | Only the operator's configuration can name a command |
| Nothing in the page's source has changed since its last successful publication | Publish is offered for any known change: a save made here, or the source changed outside Copycat (an agent, an editor, a pull). A page never published from here counts as changed. With no change there is nothing to ship. |
| The file revisions the browser reviewed are not the files on disk | What ships must be what was reviewed |
| A save is waiting or running | The source is about to change |
| The shared draft of a live file has unsaved changes, or sits on a file that changed underneath (drafts kept from before a restart count) | Reviewed words would be left behind |
| The browser has unsaved edits of its own | Checked in the editor: Publish is disabled until they are saved or reverted |
| The artifact's status is `draft`, or cannot be read | See below |
| A section is in review, or changed after it was locked | A lock that is pending or no longer holds is not an approval |
| The last build of the page failed, or the built page was made from an older revision of a file (source map) | The built page is not the saved source |
| Another publication is running | One release at a time |
| An earlier release was interrupted | See "After a restart" |

Images and diagrams cannot be added while a release runs. Comments, section status
changes, builds and saves wait in the same queue and run after it.

### Artifact status

When the page's root holds an `artifact.toml` (or `publish.artifact` names one), its
`[artifact] status` is read. `draft` refuses publication. So does a file that is
there without a readable status, because it cannot be told from a draft. Set
`"allowDraft": true` on the page to publish a draft on purpose. The setting is the
server's; the browser cannot send it. A page with no `artifact.toml` skips this
check. (The file is the manifest of [Artoo](https://github.com/lavallee/artoo), whose
pages this was first written for.)

### Section status

"Locked-pending" is read as either of: a section marked **in review** (a lock is
being decided), or a section that was locked and has changed since (the lock no
longer holds for the current text). Sections in **draft** and sections whose lock
holds do not block. The rule is in
`blockers` in `src/publish.js`.

## What runs

1. Each `checks` command, in order, in the page's source root, without a shell. A
   check that exits non-zero stops everything: the release command is not started.
2. The release command, the same way.

Each gets `COPYCAT_PUBLISH_URL`, `COPYCAT_PUBLISH_FILES` (file to SHA-256, as
reviewed) and `COPYCAT_STATE_DIR`. The whole run holds the save queue, so no save
can land in the middle of it. A browser that goes away does not cancel it. A command
with no `timeout` of its own is stopped after 30 minutes.

## What is reported

Only what the commands' exit said. "Published" means the release command exited 0;
if that command checks the live site before it exits, success includes that. A non-zero exit is "Publication failed (exit N)" and the page says the site
may be partly released. Output goes to a private log,
`<state>/publishes/<id>.log`, beside the job's receipt `<id>.json`; neither is sent
to the browser. The panel shows the last release, its time and its message.

## After a restart

A release that was running when the server stopped is marked `interrupted`. Nothing
is assumed about how far it got. Saving and publishing are refused until an operator
has read the log, confirmed the old release has stopped, set `"cleared": true` in
that job's receipt and restarted the server.

## Tests

`tests/publish.test.js` covers every guard above with a stand-in release command that
writes a receipt file. `tests/publish-browser.js` drives the page. Neither runs a real
release, and no real page in this repository is configured to publish.

