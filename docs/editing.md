# Editing a page

What the editor can do, in full. The [README](../README.md) has the short version and
the quick start; [configuration.md](configuration.md) has every setting named here.

- **Edit in place.** Outlined text is editable. Text that maps to no source, or to
  more than one place, stays read-only. Numbers and data labels in charts are
  never offered.
- **Review.** Every change is listed with its before and after, and each one can be
  reverted on its own. Edits made in the source view or proposed by the agent are
  shown as hunks of the Markdown file, changed words marked, each revertible.
- **Save to source.** Writes the source files after checking each touched file is
  unchanged since you opened the page. If the page has a build command, Copycat
  then rebuilds it and reloads on the new render. A failed build keeps the saved
  edit and shows the build output.
- **Publish.** Only on a page whose entry in the server's configuration names a
  release command. Once a save is waiting to go out, **Publish** opens a panel that
  lists what will ship: the saves since the last publication, each file and its
  revision, the artifact's status and the last build. **Publish now** runs the
  configured checks and the release command on the server and reports what its exit
  said: published, failed with its exit code, or interrupted. It is refused, with the
  reason shown, while anything is unsaved (in this browser or in the shared draft), a
  save is running, the artifact is marked draft, a section is in review or changed
  after its lock, or the last build failed. The browser never supplies a command or a
  path. [Details and the full list](publishing.md).
- **Bold, italic and new paragraphs on a React/TSX page.** Select words in a
  paragraph and press Ctrl/Cmd+B or Ctrl/Cmd+I, or use the small toolbar (B, I,
  Plain). Press Enter at the very end of a paragraph or heading to add a paragraph
  after it, or at the very start to add one before. Both are draft edits like any
  other: Review lists them (a formatting-only change, a new paragraph and where it
  goes), each can be reverted, and Save writes them. Captions, titles that come from
  a data field and text already inside emphasis cannot be formatted. A page built before the save still shows the
  formatting and the added paragraph, so they stay editable until the rebuild.
- **Source view.** For any chapter or section: the rendered text and its Markdown
  side by side (tabs on a phone). Editing either updates the same draft. Add a
  paragraph, a heading, move a figure marker or reorder in the Markdown; click
  text in the rendered pane to change words.
- **Comments.** Select text on the page or in the Markdown and choose Comment.
  Comments are anchored to the source span and file revision, shown highlighted in
  place and listed in the Comments panel, and can be resolved, reopened or deleted.
  They are stored in a plain JSON file beside the content so a person or an agent
  can work through them; anchors follow text that moves and report text that is gone.
- **Agent.** Ask the host's coding agent about the section in view, a selection or
  the whole page ("tighten this", "check this number", "apply my comments"). It
  reads the source, the open comments and the figure data, cannot write anything,
  and its proposed edits arrive as a draft you review change by change.
- **Chat.** On a page Copycat serves, the Agent button becomes **Chat**: the chat
  panel of the [Leyline](https://github.com/lavallee/leyline) package, docked beside the page, with the same agent
  and the same limits. It keeps the conversation, so a request can build on the last
  one. Select text on the page to point at it. Each suggestion shows the current and
  suggested text with **Apply to draft**, **Show on page** and **Dismiss**; nothing
  joins the draft until you apply it. A change inside one run of text is made on the
  page itself and stays editable; a structural change goes through the file's source
  draft, which holds that file's text on the page until you save. Conversations are
  kept in the state directory, one per registered page. The extension keeps the Agent
  panel.
- **Live agent.** With `"chat": { "appServer": ["/abs/codex", "app-server"], "workspace": "work" }`
  on the page, the chat runs on the Codex app-server
  and the agent works with you instead of handing back suggestions. Its steps show in
  the chat as it goes (reading, editing, writing a file) and in the editor's bar. It
  edits the document while it works: each edit lands in your draft at once, the changed
  block is marked on the page, and every edit has **Undo**. It reads your draft as it
  is on the page, unsaved edits included. On a live page (`"live": true`) the agent's
  edit is made once, in the page's shared draft on the server, against the text as it is
  at that moment, and every open browser receives it from there: "made" means made.
  Up to four requests run side by side, each
  with its own agent; send another while one is running. Work that belongs outside the
  document (a spec, research notes) is written to the page's `workspace` folder, the
  only place it can write. It cannot write the page's source: saving stays with you.
  If you undo an edit, the agent is told so and does not repeat it. (On a page that is
  not live, the browser still applies each edit to its own draft, and also tells the
  agent when you had changed the text an edit was aimed at.) Blocks that differ from the saved source carry a
  thin rail in the margin: green where an agent's edit is in them, grey where only
  yours are.
  The agent reaches the page through `bin/copycat-doc.mjs` (show, edit, comments,
  reply), over loopback, with a key that server holds for it.
- **A live conversation.** On a served page the chat is a stream from the server, not a
  question asked every second: the reply appears as it is written, a command's output
  as it comes, and an edit the moment it is made. A connection that drops is taken up
  again from the last event received, so nothing is missed and nothing arrives twice.
  A page in a background tab, or on a phone in a pocket, holds no connection and
  catches up when it is shown again. Where there is no stream (the browser extension,
  an older host, a proxy that will not pass one) the chat asks every second as before.
- **The agent can ask.** The live agent's sandbox is unchanged: it writes only under
  the page's `workspace` folder. When what you asked for needs one thing the sandbox
  refuses (a note in another folder, say), the agent stops and asks. The request in the
  chat shows the whole command or the files, with **Allow once** and **Decline**; the
  bar says "Agent is waiting for you", the Chat button is marked, and with the chat
  closed a note says where to answer. Allowing covers that one thing, once; nothing
  grants a standing permission, and a request for wider access is declined without
  asking you. A question nobody answers is declined after five minutes
  (`"chat": { "askTimeout": seconds }`), and the chat says so. Edits to the document
  never need this: they go through your draft as before.
- **Steering.** A message sent from the composer while the live agent is working is
  added to the request it is on ("Added while it was working") and the agent takes it
  up at its next step. **Send as a new request**, above the composer while that
  applies, starts a separate request beside it instead; **Stop this** is unchanged. A
  message that arrives as the request ends becomes a request of its own. A routine, a
  comment handed over and a note from a place on the page are always requests of
  their own.
- **Memory.** The live agent remembers the conversation after the editor restarts.
  If it cannot take its memory up again, the chat says so once, on the first request
  that began without it. **New chat** still starts afresh on purpose.
- **Comments as requests.** With a live agent a new comment is handed to it unless
  you untick the box; **Ask agent** hands over an existing one. It does the work and
  replies on the comment, and leaves resolving it to you.
- **Comment threads.** Each comment in the Comments panel is a conversation: the
  comment, then the replies in order, each with who wrote it and when, and a reply box
  (Enter sends, Shift+Enter makes a new line). Your reply is stored on the comment.
  With a live agent it also hands the comment back: the agent is given the comment and
  every reply so far, carries on the same piece of work, and answers in the thread.
  "The agent is working on this" shows while it does. A resolved comment keeps its
  thread and loses the reply box until reopened. Without a live agent a reply is only
  stored. **Send all open comments** runs the Work through the comments routine as one
  request, handing over the open comments that are waiting on the agent: those it has
  not replied on, and those where you replied after it did. It does not resolve
  comments, and a reply cannot be edited or deleted once sent.
- **Routines.** Saved requests run with one click from the chat's **Routines** menu or
  by typing `/name`: Proofread, Work through the comments, Tighten, Plain English, and
  any you bank. The bar's **Proofread** button runs `/proofread`. Routines
  are prompts, kept in the state directory.
- **Edits apply by default.** Whichever agent is behind the chat, its edits go straight
  into the draft, where they are easier to judge than in a card, and it asks in the
  chat only about a consequential decision. Suggestions from before this default stay
  as cards to apply by hand. **Undo everything from this request** takes back one
  request's edits together, and the next request tells the agent what you undid.
- **Step through changes.** On a live page with unsaved changes the bar shows
  **Changes** (the chat's **Review N changes** opens the same thing). It walks the
  blocks that differ from the saved source, in page order: each is scrolled into view
  and outlined, with "3 of 7", who changed it (you, or the agent with the request it
  came from and its reason), **Keep** and **Undo**. Alt+↓ and Alt+↑ move, Alt+K keeps,
  Alt+U undoes, Esc closes. Undo on an agent's block takes back its latest edit there
  (the chat's own Undo); on your own block it puts back that block's saved text, or
  removes a block you added. Keep only takes the block out of this walk, until the
  page is reloaded; the change stays in the draft. The list is worked out again from the
  draft every time, so typing or an agent's edit while it is open cannot leave it on the
  wrong block. It does not show deleted blocks or moves (Review lists those), does not
  save, and is not offered on pages that are not live. A block that was split from or
  joined with another has no saved text of its own: the walk says so and leaves it to
  Ctrl+Z or Review.
- **Markers.** With the chat available, a **¶** appears in the margin of the paragraph,
  heading or list item under the pointer (or holding the caret). Click it, write a note,
  and the request goes to the chat from that spot: the agent is told where you are
  pointing and reads "this" and "here" from there, but may change any part of the page.
  A text selection points the same way. On a live page, drag the ¶ to move its block:
  a paragraph or list item by itself, a heading with everything under it. A line shows
  where it will land; Undo puts it back.
- **Live page.** A Markdown source registered with `"live": true` is drawn on the page
  from the draft itself, so the page behaves like a document:
  - **Enter** breaks a paragraph or starts a new list item; **Backspace** and **Delete**
    at a block's edge join it to its neighbour; arrow keys move through the text
    across bold words, links and blocks.
  - Selecting words offers **B**, **I**, **Link**, block types (**H2**, **H3**, list,
    quote), **Ask** and **Comment**. Keys: Ctrl+B, Ctrl+I, Ctrl+K, Ctrl+Alt+2/3/0,
    Ctrl+Shift+8/9. Markdown typed in place works too: `## ` at the start of a
    paragraph, `- `, `> `, `**bold**`.
  - The **¶** in the margin moves a block when dragged (a heading takes its section);
    the **+** beside it adds a block below: text, heading, list, quote, divider, table,
    and an image where the page has an images folder.
  - Table cells are edited in place. Blocks the editor cannot draw itself (a figure
    built from data, a `:::` block, code, an image on its own line) are shown as built
    and can be moved.
  - Source in place: click one of those blocks, or press Enter with it focused (Tab
    reaches them), and its Markdown opens in a small editor beside it, saying what kind
    of block it is. **Apply** (Ctrl+Enter) writes it into the draft as one Undo step;
    **Cancel** (Esc) leaves it. The page is redrawn from the draft, so a figure marker
    turned into a paragraph becomes an editable paragraph at once, and emptying the
    box removes the block. A block whose source changed is shown as raw Markdown until
    you save and the build draws it; it opens the same way. It edits one block: to
    reorder or work across blocks use the Source view. Text inside a built block that
    already edits in place (a figure's title), and links and controls in it, keep their
    own click. If the draft changes under an open editor, Apply finds the block again
    by its text, and refuses if it is no longer there.
  - Images: with `"assets": { "dir": "assets", "url": "assets/" }` on the page, paste
    or drop a PNG, JPEG, GIF or WebP and it is stored in that folder (typed by its
    bytes, named by its content) and written as `![](assets/name.png)`. Double-click an
    image to describe it. The site's build must carry that folder into the built page.
  - Diagrams: with `"diagrams": { "toucan": "/abs/path/to/toucan" }` as well, the +
    menu offers **Diagram**: choose a Toucan canvas and Toucan exports it into the images
    folder as `diagram-NAME.png`, with its title and description as the alt text.
    Choosing it again refreshes the picture. Toucan needs the canvas open in a tab, or
    its headless mode; its own message says so when neither is the case.
  - Layout containers: a source may list the fenced blocks its build knows, as
    `"containers": { "wide": "div.article-breakout", "callout": "aside.callout" }`
    (name to element and class). Text inside one is then edited in place, and the + menu
    puts a block into a container, changes it, or takes it out.
  - Footnotes: a source registered with `"footnotes": true` reads standard Markdown
    footnotes, `[^1]` in the text and `[^1]: the note` on a line of its own. Set it only
    where the page's build renders them the way `markdown-it-footnote` does (a
    superscript link in the text, then a rule and `<section class="footnotes">` with
    the notes in a list at the end); without the option the same characters stay
    ordinary text, so other pages are unaffected. A reference is drawn as a
    superscript, numbered by the order notes are first referred to; the notes are drawn
    as that list at the end, wherever their lines sit in the source, and each note's
    words edit in place. **Footnote** on the selection toolbar, or Ctrl+Alt+F at the
    caret, adds a reference there and a new note as the last line of the source, with
    its placeholder word selected ready to type over. Backspace just after a
    reference (or Delete just before it) removes it, and its note too when that was
    the only reference; Undo brings both back. Clicking a reference goes to its note.
    Labels in the source are not renumbered: the numbers shown are worked out, as the
    build does. Not handled: a note of more than one paragraph, a note defined inside a
    layout container, and inline notes (`^[text]`); a page using those does not go
    live and says why. A note nothing refers to is not shown, as on the built page;
    it is still in the Source view. On a page that is not live, a note's words edit
    in place like any other text, and references cannot be added there.
  - Undo (Ctrl+Z) steps back through all of these, agent edits included.
  It is used only when the page, drawn this way, comes out as the same blocks saying
  the same words as the built page; otherwise the page edits as before.
- **Decks.** A page registered with `"deck": true` and a live `"html"` source, showing an
  artoo-deck deck (`body.deck-root`), is edited on the slide itself. The file is the
  source; the draft is the file's text, shared like a live page's, and every edit changes
  only the characters it names.
  - **Text.** Click a slide's text and type. **Enter** splits a paragraph or list item
    (inside bold or linked words the markup is closed and reopened; at the end of a
    heading it starts a paragraph); **Backspace** and **Delete** at an edge join two
    paragraphs or two items, and take out an empty one. Selecting words offers **B**,
    **I** and **Link** (Ctrl+B, Ctrl+I, Ctrl+K), written as `<strong>`, `<em>` and
    `<a href>`; the same control takes them off. Labels that stand alone (`<b>`,
    `<span>` in a figure row or a grid cell), table cells and words standing beside
    blocks are edited as text. What is typed is text: `<`, `>` and `&` are written as
    entities.
  - **Blocks.** The **¶** moves a block among its siblings when dragged: a paragraph
    within the slide, an item within its list, a cell within its grid. The **+** adds
    text, a heading, a list or a callout below it (a list item after a list item),
    removes it, or opens its HTML. A figure, an image, code and anything else the editor
    does not draw is shown as built and opens as HTML in the small source editor (**Apply**,
    Ctrl+Enter); Apply is refused if the file would no longer hold the deck. With
    `"svgText"` on the source, a click on a label inside such a figure edits that
    label's words. Double-click an image to describe it (`alt`).
  - **Slides.** The bar's **Slide** button: add a slide after this one (Title,
    Statement, Bullets, Two columns, Figures: the layouts of Artoo's deck scaffold),
    **Duplicate**, **Move earlier**, **Move later**, **Delete…** (asks first), the
    slide's **short label** and its **act** (renaming an act renames every slide in
    that run), **Edit slide source**. In the deck's own overview, drag a slide to
    reorder it. Each is one Undo step. A slide moved in between two slides of another
    act joins that act, so an act stays one run of slides.
  - **Speaker notes** are edited in place while the deck's Notes are on. **Add a
    speaker note** on a slide that has none writes one like the others and turns Notes
    on; **Go to its note** does the same for one that is there.
  - **Keys and swipes.** While the caret is in a slide's text, arrows, space, Home,
    End, Page Up and Down, digits and letters are the text's, and so is a swipe across
    it. Otherwise they are the deck's, as always. Keys typed in the editor's own panels
    and in the chat never reach the deck.
  - **Review.** **Changes** walks the slides that differ from the saved file and takes
    the deck to each one; the overview dots them. Review lists the change as hunks of
    the HTML. A comment is anchored to its words in the file, or to its slide when the
    words are not in the saved file, and is listed as "Slide 3 · label"; pins are
    drawn only for the slide in view. The bar shows the number of slides in place of a
    page estimate.
  - **The agent** is given the deck's HTML and told which slide is in view; its edits
    are find-and-replace on the HTML through the shared draft. The page's `chat.format`
    says what the deck's markup is (a default is used when it is absent). The Routines
    menu gains **Tighten this slide to its point**, **Write speaker notes for this
    slide**, **Check the titles tell the story** and **Split this slide in two**.
  - Adding, removing and reordering slides needs artoo-deck 0.2.0 or later in the deck
    (`artoo lib update artoo-deck` where Artoo is used); an older deck edits in every other way, and the
    Slide menu says so. A slide the browser reads differently from the file (markup
    the model cannot follow) is shown as built and edited as HTML.
- **Printed length.** With `"paper": { "size": "letter", "margin": 0.75, "target": 1 }`
  on the page (size `letter` or `a4`, margin in inches, target optional), the bar shows
  about how many sheets the draft fills, and says so when it is over the target. It lays
  the page's content out off screen at the sheet's width with the page's print styles,
  so it is an estimate: the real count comes from printing.
- **On a phone.** At phone width or on a touch screen the editor rearranges itself. The
  bar is one row on the bottom edge (**Undo**, **Chat**, **Review**) with the rest under
  **More**, and the status and page estimate on a line above it. Tap a block and a row of
  its own actions appears above the bar: **Ask**, **Add**, **Up**, **Down** (a heading
  moves with its section), **Done**; the ¶ sits on the block's top right corner and still
  drags. While the on-screen keyboard is up only that row stays, on top of the keyboard.
  A selection docks the formatting toolbar in the same row, clear of the browser's own
  copy and paste menu; swipe it sideways for the rest. Notes, menus, Review, Comments and
  the Source view are sheets that keep above the keyboard, and the chat is a bottom sheet
  with three heights: drag its grabber, or tap it. The page needs the usual
  `<meta name="viewport" content="width=device-width, initial-scale=1">`. **Read** at the left of the bar folds every control into one small **Edit** button, shows the text clean and stops taps raising the keyboard, so the page is all that is on screen; it is remembered for that browser.
- **Routines on a selection.** With the chat available, **Routines** on the selection
  toolbar runs a saved routine (Tighten, Plain English, any you bank) on the selected
  words only.
- **Chapter status.** Draft, in review, or locked to one source revision. A locked
  section is read-only until reopened; any later change to it returns it to draft.
- **Drafts survive.** The draft is kept in this browser on every change. Reload and
  it comes back. If a file changed underneath it, edits to other files are
  recovered and the stale part must be exported or discarded first.
- **One draft per live page, shared.** On a page with a `live` Markdown source the draft
  of that file is held by the server (in `<state>/drafts/`, so it survives a restart),
  and every browser and agent on the page works on it: start on a phone and carry on at
  the desktop, or two people at once. What you type shows at once and is sent as small
  changes; other people's changes appear within about a second with your caret left
  where it is, and the bar says how many others are on the page. If two changes hit the
  same characters, the one the server took first stands and the other person is shown
  their words to put back. Without the server (offline, or it restarted) you keep
  working: the browser's own copy holds your edits and they are merged in when it
  answers again. A draft that was in a browser before this existed is uploaded the first
  time that browser opens the page. **Save** from any browser, still through Review,
  saves the shared draft; it is refused if the draft changed while you were reviewing.
  The other browsers move to the saved text without reloading. If the file is changed
  outside Copycat under a shared draft, the draft is kept and everyone is asked to
  export or discard it. Text outside the live file, and pages that are not live, keep a
  draft per browser as before.

## Recovery and limits

Saving checks whole-file hashes and refuses stale source. Writes are serialized,
every edit is validated before any file is replaced, and failed multi-file writes
attempt rollback; it is not a crash-proof transaction. Each save keeps the original
bytes, hashes and a receipt in `<state>/history/<save-id>/`. To restore one file,
check its SHA-256 equals the receipt's `afterHash`, then restore `<index>.before`.
Do not replace a file that has newer edits. History holds page text and stays private.

A release that was running when the server stopped is recorded as interrupted, and
saving and publishing stay refused until an operator has checked its log and cleared
it ([publishing.md](publishing.md)). Release logs and receipts are in
`<state>/publishes/` and stay private.

On a React/TSX page, one new paragraph can wait at each place until it is saved, and
it is always a plain `<p>`. Deleting or reordering paragraphs, links and other markup
are not offered there. An agent's suggestion on such a page can change words inside
one run of text; it cannot add a paragraph or formatting.

Not editable yet: text inside SVG charts (chart labels drawn as SVG), link
destinations, images, and blocks other than `::: html` (edit those in the source
view). On a deck, not handled: text standing directly beside blocks in the same element
(it is editable, but Enter does not split it), line breaks inside a paragraph (`<br>`
can only be added in the block's source), changing a block's type or class in place,
table rows and columns, images added from the editor, a second HTML page of the same
deck, and overview dragging by touch (use Move earlier and Move later). A deck's bar
and `<title>` are outside the stage and are edited in the file. On very large pages the preview and saving modes block typing instead of
switching every text's editable state.

The pairing key authorizes source edits; keep it private. Delete it and restart to
rotate it. The host-page key changes on every restart (reload the page; the draft
is kept). A page that is open when the editor restarts says so in the chat as soon as
its stream is refused.

The conversation's stream is one open connection per visible page, and a browser
allows about six connections to one server across all its tabs. A hidden page holds
none, so this matters only with many windows of the same editor visible at once.
The chat files under `<state>/chats/` are a snapshot (`<key>.json`) and a log of
events since it (`<key>.events.jsonl`); the snapshot alone is complete only after the
server has stopped cleanly. Read a conversation with Leyline's `readConversation`,
not by opening the `.json`.

Not handled in the chat: a question from the agent that needs typed answers (those
are declined), steering a request in a side lane, and the stream in the browser
extension (it polls).
