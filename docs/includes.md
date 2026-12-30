# Text shared between pages

A document can bring in another one with a line of its own:

```markdown
<!-- include: about -->
```

Your build draws the named document there, inside `<section data-include="about">`. Copycat
then edits the included text where it appears and saves it into its own file.

Names are looked up in one catalogue on the server's machine, never as a path in the text:
`$INCLUDES_CATALOGUE`, or `~/.config/includes/catalogue.json`.

```json
{ "v": 1, "entries": { "about": { "kind": "markdown", "path": "/absolute/path/to/about.md", "title": "About us" } } }
```

Turn it on for a source with `"includes": true`, and leave the included part out of that
source's own scope with `"exclude": "[data-include]"`. When the page's build adds a shared
document that its Markdown does not mention, name it as a source instead:
`{ "include": "about" }`.

Copycat does not draw includes itself; your build has to. After an included document is
saved, only the page you are on is rebuilt.
