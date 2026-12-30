# One server for several projects

One Copycat can serve pages from many projects. Name a folder in its configuration:

```json
{ "state": "state", "pages": [], "pagesFrom": "pages.d" }
```

Each `.json` file in that folder registers one project, under the file's name:

```jsonc
{ "config": "/path/to/project/copycat.json" }                       // the config the project keeps
{ "config": "/path/to/project/copycat.json", "mount": "/handbook/" } // and where its pages are served
{ "root": "/path/to/project", "pages": [ … ] }                      // or the pages themselves
```

Pages are served under `/NAME/`, or under `mount`, so two projects that both serve at
`/doc/` do not collide. The folder is read again every few seconds: a project can register,
change or leave without a restart. File names are lower case letters, digits and dashes. If
two pages want the same path, the first by file name keeps it and the other is reported.

A page keeps the key it had on a server of its own, so its drafts, conversation and history
carry over if you copy them into the shared state folder.
