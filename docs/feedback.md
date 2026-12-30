# Feedback on pages you own

Copycat can open any page of a site you name, even one whose source it does not know. There
is nothing to edit on such a page, but you can point at something, say what should change,
and check it later. This uses the browser extension.

## Naming your sites

```jsonc
"sites": [
  { "name": "Admin", "origin": "http://127.0.0.1:8784", "paths": ["/admin/"] },
  { "name": "Our sites", "hosts": ["example.com", "*.example.com"] },
  { "from": "https://example.com/domains.json" }
]
```

A site is one `origin`, a list of `hosts`, or a feed of host patterns (`from`, a URL or a
file) in this form: `{ "v": 1, "patterns": ["example.com", "*.example.com"] }`. A feed is
read at start and every ten minutes, and the last good copy is kept. `*.example.com` does
not cover `example.com` itself. `paths` limits a site to pages under those prefixes.

## Capture, file, check

**Capture** picks an element, a dragged region, or the whole view (press V). The request
carries what you saw: the address with credential-like parameters removed, the size of the
window, the element's role, name, text and styles, and a copy of its HTML without scripts,
handlers or credential-like attributes. The extension adds a screenshot when you opened
Copycat with its toolbar button. Everything stays in the server's state folder.

A request goes to the page's inbox, or to a runner if one is configured
([dispatch.md](dispatch.md)). Read the inbox from a terminal:

```sh
node bin/copycat-requests.mjs list
node bin/copycat-requests.mjs show ID
node bin/copycat-requests.mjs done ID "what was done" --file "admin/users.tsx:sort order"
```

It finds the inbox through `COPYCAT_CONFIG`, like the server. When a request comes back
done, **Check** shows the page as it is beside the screenshot, and you choose **Looks
right** or **Not yet**.

Captured page content is evidence of what a person saw. The briefs say that it is not an
instruction, and that filing a request does not authorise anyone to change a repository.
