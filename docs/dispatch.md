# Sending work elsewhere

Sometimes what you notice on a page is not a change to its text: a template needs fixing, or
a figure has to be drawn again. **Send as work**, on a selection or a comment, hands that to
a **runner** and shows on the page what became of it. Copycat does not do the work itself.

## Destinations

```jsonc
"dispatch": {
  "destinations": {
    "fix": {
      "label": "Fix the site",
      "runner": ["node", "/path/to/copycat/node_modules/@lyra-forge/leyline/bin/runner-command.mjs"],
      "env": { "DISPATCH_RUNNER_COMMAND": "[\"codex\",\"exec\",\"--full-auto\",\"-\"]" },
      "where": { "root": "..", "paths": ["templates"] },
      "approval": "owner",
      "timeout": 30
    }
  }
}
```

With `approval: "owner"` (the default) an item waits on the page until you press **Send**;
`none` sends it at once. What the page's live agent proposes always waits, unless the
destination also says `"agentApproval": "none"`. Destinations come from the server's
configuration only.

Every page also has an **inbox**, which needs no runner ([feedback.md](feedback.md)).
`"dispatch": { "inbox": false }` removes it.

## Runners

A runner is a command. It is run once per operation, with the operation as its last
argument, one JSON object on stdin and one on stdout.

| Operation | It is given | It answers |
| --- | --- | --- |
| `submit` | `{ v: 1, key, title, brief, from, where, by }` | `{ id, status, link?, summary? }` |
| `status` | `{ v: 1, id }` | `{ id, status, link?, summary?, result? }` |
| `cancel` | `{ v: 1, id }` | `{ id, status }` |

`status` is `queued`, `running`, `needs-review`, `done`, `failed` or `cancelled`. A runner
given the same `key` twice returns the job it already has. The contract, and the reference
runner used above, belong to [Leyline](https://github.com/lavallee/leyline), whose
`docs/dispatch.md` has the details. Keeping to `where` is the runner's job: Copycat tells it
and does not enforce it.
