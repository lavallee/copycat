(() => {
  if (globalThis.Copycat) return;
  const normalize = text => text.replace(/\s+/g, ' ').trim();
  const style = `
    :host{all:initial;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#21352d;--green:#205e48}
    *{box-sizing:border-box}button,select{font:inherit;cursor:pointer;border:1px solid #ced8cf;border-radius:7px;background:#fff;color:inherit;padding:9px 13px;white-space:nowrap}button:hover{background:#edf2eb}button:focus-visible,a:focus-visible,textarea:focus-visible,select:focus-visible{outline:3px solid #93bba5;outline-offset:3px}button:disabled{opacity:.45;cursor:default}.primary{background:var(--green);color:#fff;border-color:var(--green)}.primary:hover{background:#174a38}.quiet{border:0;background:transparent}.small{padding:5px 9px;font-size:12px}.mark{font:italic bold 26px Georgia;letter-spacing:-2px;color:var(--green)}
    .bar{position:fixed;z-index:2147483646;bottom:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:10px 12px 10px 18px;background:#fbfcf8;border:1px solid #cad3c7;border-radius:13px;box-shadow:0 4px 30px #182b2220}.divider{height:28px;width:1px;background:#d8dfd5;flex:none}.context{min-width:132px}.context strong{display:block;font-size:13px}.context small{font-size:11px;color:#5a6b61}.dot{color:#2d8060}.error{color:#a13c26}
    .panel{position:fixed;right:20px;top:20px;bottom:110px;z-index:2147483646;width:400px;max-width:calc(100vw - 24px);background:#fbfcf8;border:1px solid #cbd5c8;box-shadow:0 6px 40px #182b2220;border-radius:12px;display:flex;flex-direction:column;overflow:hidden}.head{padding:21px 22px 16px;border-bottom:1px solid #dce2d8}.eyebrow{font-size:10px;letter-spacing:1.5px;text-transform:uppercase;font-weight:700;color:#5a6b61}.head-row{display:flex;justify-content:space-between;align-items:center;gap:8px}h2{font:25px Georgia;margin:8px 0}h3{font:600 13px system-ui;margin:16px 0 6px}p{margin:7px 0}.sub{font-size:12px;color:#5c6b61}.list{overflow:auto;flex:1;padding:4px 20px 20px}.edit{padding:18px 0;border-bottom:1px solid #dce2d8}.edit-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.location{font-size:10px;overflow-wrap:anywhere;color:#627265}.before,.after{padding:10px 12px;border-radius:5px;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}.before{background:#f7eae5;color:#8a4332;border-left:2px solid #cf927e}.after{background:#e9f1e7;color:#245b3f;border-left:2px solid #73a180}.label{font-size:9px;letter-spacing:1px;font-weight:700;display:block;margin-bottom:4px}.foot{padding:16px 20px;border-top:1px solid #dce2d8;background:#f1f5ed}.foot button{width:100%;margin-top:8px}.notice{padding:12px;font-size:12px;border:1px solid #d5ded0;background:#f1f5ed;border-radius:6px;margin:12px 0;overflow-wrap:anywhere}.notice pre{white-space:pre-wrap;max-height:180px;overflow:auto;font-size:11px}.empty{padding:34px 0;text-align:center;color:#657468}.toast{position:fixed;bottom:107px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#213c2d;color:#fff;padding:11px 18px;border-radius:8px;max-width:calc(100vw - 24px);font-size:13px}.fatal{position:fixed;top:24px;right:24px;max-width:360px;padding:22px;background:#fbfcf8;border:1px solid #d4c7bc;border-radius:10px;z-index:2147483647}.fatal h2{font-size:22px}.fatal button{margin:6px 6px 0 0}
    .hunk{margin-top:8px}.hunk .edit-head>span:last-child{display:flex;gap:2px;flex:none}.before mark{background:#efc9bb;color:inherit;text-decoration:line-through}.after mark{background:#c4e0c2;color:inherit}.hunk .before,.hunk .after{font:12px/1.5 ui-monospace,Menlo,monospace}.row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.badge{display:inline-block;font-size:10px;letter-spacing:.5px;text-transform:uppercase;font-weight:700;border:1px solid #c8d7c0;border-radius:4px;padding:1px 6px;color:#3d6a4c;background:#fff}.badge.locked{color:#8a4332;border-color:#dfb8aa}.badge.review{color:#6b5a1d;border-color:#dccf9c}
    textarea{font:inherit;width:100%;border:1px solid #c5d0c3;border-radius:7px;padding:10px;background:#fff;color:inherit;resize:vertical}.quote{font:italic 13px Georgia;border-left:3px solid #e4c363;padding:4px 10px;margin:6px 0;color:#4d4a33;overflow-wrap:anywhere;max-height:7.5em;overflow:hidden}.comment{padding:14px 0;border-bottom:1px solid #dce2d8}.comment.resolved{opacity:.62}.comment.active{background:#fff8de;margin:0 -20px;padding:14px 20px}.comment .text{white-space:pre-wrap;overflow-wrap:anywhere}.meta{font-size:11px;color:#627265}
    .chip{position:fixed;z-index:2147483647;background:#213c2d;color:#fff;border:0;border-radius:18px;padding:7px 13px;font-size:13px;box-shadow:0 3px 14px #0003}.chip:hover{background:#2e533f}.pin{position:fixed;z-index:2147483645;width:20px;height:20px;border-radius:10px;background:#e4b93a;color:#3d2f00;border:2px solid #fff;font:700 11px/16px system-ui;text-align:center;padding:0;box-shadow:0 1px 4px #0004}
    .composer{position:fixed;z-index:2147483647;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,calc(100vw - 24px));background:#fbfcf8;border:1px solid #cbd5c8;border-radius:12px;box-shadow:0 10px 50px #182b2240;padding:18px 20px}
    .modal{position:fixed;inset:16px;z-index:2147483647;background:#fbfcf8;border:1px solid #cbd5c8;border-radius:12px;box-shadow:0 10px 60px #182b2250;display:flex;flex-direction:column;overflow:hidden}.modal-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #dce2d8;flex-wrap:wrap}.modal-head select{max-width:min(380px,60vw)}.modal-head .grow{flex:1}.panes{flex:1;display:grid;grid-template-columns:1fr 1fr;min-height:0}.pane{display:flex;flex-direction:column;min-height:0;border-right:1px solid #dce2d8}.pane-title{padding:8px 16px;font-size:10px;letter-spacing:1.5px;text-transform:uppercase;font-weight:700;color:#5a6b61;border-bottom:1px solid #e4e9e1}.rendered{overflow:auto;flex:1;background:#fff;padding:8px 22px 40px}.markdown textarea{flex:1;border:0;border-radius:0;font:13px/1.6 ui-monospace,Menlo,monospace;font-variant-ligatures:none;padding:14px 16px;resize:none;white-space:pre-wrap}.modal-foot{display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid #dce2d8;background:#f1f5ed;flex-wrap:wrap}.modal-foot .grow{flex:1}.tabs{display:none}.file-comments{max-height:120px;overflow:auto;border-top:1px solid #e4e9e1;padding:6px 16px;font-size:12px}.file-comments button{margin:2px 0}
    .cc-run{outline:1px dashed #7f9c8855;outline-offset:2px;border-radius:2px}.cc-run:focus{outline:2px solid #568064;background:#e4efe2aa}.cc-figure{border:1px dashed #9fb1a2;border-radius:6px;padding:10px 12px;margin:14px 0;color:#496052;font:13px system-ui;background:#f4f7f2}.cc-directive{font:12px ui-monospace,monospace;color:#6b7a70;margin:12px 0}
    .agent-out{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.proposal{border-left:3px solid #b9c9b8;padding:4px 10px;margin:10px 0;font-size:12px}.proposal.bad{border-color:#d9a08d}.status-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 0;border-bottom:1px solid #dce2d8}.status-row .row{margin-top:4px}
    .bar button[data-waiting]::after{content:" ●";color:#b45309}
    @media(max-width:700px){.bar{bottom:8px;left:8px;right:8px;transform:none;max-width:none;gap:6px;padding:7px 8px;flex-wrap:wrap;justify-content:flex-end}.bar>*{flex:none}.bar button{padding:7px 9px;font-size:13px}.bar .primary{order:-1;flex:1}.bar .mark{order:-2}.bar [aria-label='Close editor']{order:-1}.context,.divider,.undo{display:none}.mark{font-size:22px}.panel{right:8px;left:8px;top:8px;bottom:104px;width:auto}.toast{bottom:104px}.head{padding:14px 16px}.list{padding:4px 16px 16px}.modal{inset:0;border-radius:0}.panes{display:block;position:relative}.pane{position:absolute;inset:0;border:0}.pane[hidden]{display:none}.tabs{display:flex;gap:6px}.fatal{left:12px;right:12px;top:12px;max-width:none}}`;
  const chatStyle = `
    .paper{color:#5b6d62}.paper.over{color:#a4521c;font-weight:600}
    .marker.adder{font:500 18px/1 system-ui;cursor:pointer}.note.diagrams .list{display:flex;flex-direction:column;gap:2px;max-height:260px;overflow:auto;margin:6px 0}.note.diagrams .list button{text-align:left;white-space:normal}.note.inserts .label{flex-basis:100%;font-size:11px;margin:2px 4px 0}.note.inserts{width:auto;display:flex;flex-wrap:wrap;gap:4px;max-width:330px;padding:8px}
    .marker{cursor:grab;touch-action:none}.marker.grabbing{cursor:grabbing;background:#205e48;color:#fff;box-shadow:0 6px 18px #182b2244}.dropline{position:fixed;z-index:2147483644;height:4px;border-radius:2px;background:#205e48;pointer-events:none}
    .reply{margin:8px 0 0;padding:6px 10px;border-left:3px solid #b9c9b8;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}.reply.agent{border-color:#205e48;background:#edf3ec}.reply .meta{display:block;font-size:10px;letter-spacing:.5px;text-transform:uppercase;color:#5b6d62}
    .chips{display:flex;gap:2px;padding:4px 6px}.chips .fmt{background:none;border:0;color:#fff;padding:4px 10px;border-radius:12px;font-size:13px;min-width:30px}.chips .fmt:hover{background:#ffffff2e}.chips .sep{width:1px;background:#ffffff40;margin:4px 3px}
    .marker{position:fixed;z-index:2147483645;width:28px;height:28px;padding:0;border-radius:14px;border:1px solid #cad3c7;background:#fbfcf8;color:#205e48;font:600 15px/1 Georgia,serif;box-shadow:0 1px 6px #182b2218}.marker:hover{background:#205e48;color:#fff}
    .note{position:fixed;z-index:2147483647;width:340px;max-width:calc(100vw - 16px);background:#fbfcf8;border:1px solid #cbd5c8;border-radius:12px;box-shadow:0 10px 40px #182b2233;padding:12px}.note textarea{resize:none}
    @media(min-width:701px){.bar,.toast{left:calc(50% + (var(--cc-chat-left,0px) - var(--cc-chat-right,0px))/2)}.bar{bottom:calc(24px + var(--cc-chat-bottom,0px))}.toast{bottom:calc(107px + var(--cc-chat-bottom,0px))}.panel{right:calc(20px + var(--cc-chat-right,0px));bottom:calc(110px + var(--cc-chat-bottom,0px))}}
    @media(max-width:700px){.bar{bottom:calc(8px + var(--cc-chat-bottom,0px))}}`;
  const pageStyle = `.copycat-edited{box-shadow:-11px 0 0 -8px #9aa7a0}.copycat-by-agent{box-shadow:-11px 0 0 -8px #205e48}li.copycat-edited{box-shadow:-31px 0 0 -28px #9aa7a0}li.copycat-by-agent{box-shadow:-31px 0 0 -28px #205e48}html.copycat-preview .copycat-edited,html.copycat-preview .copycat-by-agent{box-shadow:none}.copycat-image img{max-width:100%;height:auto}.copycat-opaque{outline:1px dotted #9fb1a288;outline-offset:4px}.copycat-moving{opacity:.35}@keyframes copycat-agent{0%{background:#cfe9d6;box-shadow:-4px 0 0 #205e48}70%{background:#cfe9d655;box-shadow:-4px 0 0 #205e4888}100%{background:transparent;box-shadow:-4px 0 0 transparent}}.copycat-agent-edit{animation:copycat-agent 6s ease-out}.copycat-live:empty::before{content:'\\200b'}.copycat-raw{white-space:pre-wrap;font:12px/1.5 ui-monospace,Menlo,monospace;border:1px dashed #9fb1a2;border-radius:6px;padding:8px 10px;color:#496052}.copycat-marked{background:#fff3c9aa;box-shadow:-4px 0 0 #e4b93a}html.copycat-chat{box-sizing:border-box;padding-left:var(--cc-chat-left,0px);padding-right:var(--cc-chat-right,0px);padding-bottom:var(--cc-chat-bottom,0px);transition:padding .15s}.copycat-text{outline:1px dashed #7f9c8866;outline-offset:4px;border-radius:2px;cursor:text}.copycat-text:hover{outline-color:#46735a;background:#e0efdf77}.copycat-text:focus{outline:2px solid #568064;background:#e4efe2aa}.copycat-text.copycat-changed{background:#e4eedc;box-shadow:0 2px #6a9362}.copycat-text.copycat-held{outline-style:dotted;outline-color:#b59a5a88;cursor:default}.copycat-preview .copycat-text{outline:none!important;background:none!important;box-shadow:none!important;cursor:inherit}.copycat-drop-line{position:fixed;z-index:2147483645;height:3px;border-radius:2px;background:#205e48;pointer-events:none;box-shadow:0 0 0 1px #ffffffcc}.copycat-drop-replace{outline:3px solid #205e48!important;outline-offset:2px;border-radius:3px;filter:brightness(.94)}.copycat-drop-badge{position:fixed;z-index:2147483646;pointer-events:none;background:#205e48;color:#fff;font:600 12px/1.3 system-ui,sans-serif;padding:4px 10px;border-radius:999px;box-shadow:0 4px 14px #182b2233;white-space:nowrap}::highlight(copycat-comment){background-color:#fbe7a6}::highlight(copycat-comment-active){background-color:#f5c94d}`;
  // ---- phone and touch (the "mobile" section in open() uses these). New rules live here,
  // after the ones above, so the two can change without colliding. --cc-kb is the height
  // the on-screen keyboard covers, --cc-dock where the context row sits above the bar (or
  // the keyboard), --cc-vv-top/-h the visual viewport: all set from visualViewport.
  const mobileStyle = `
    :host([data-reading]) .toast{display:none}
    :host{--cc-kb:0px;--cc-dock:0px;--cc-ctx-h:0px;--cc-vv-top:0px;--cc-vv-h:100%;--cc-sb:env(safe-area-inset-bottom,0px);--cc-sl:env(safe-area-inset-left,0px);--cc-sr:env(safe-area-inset-right,0px)}
    .note.routines{width:auto;min-width:220px;max-width:320px;padding:6px;display:flex;flex-direction:column;gap:2px}.note.routines .label{margin:4px 8px 2px;font-size:11px}.note.routines button{text-align:left;white-space:normal;border:0;background:none;border-radius:8px;padding:7px 10px}.note.routines button:hover{background:#edf2eb}.note.routines button small{display:block;font-size:11px;color:#5c6b61}
    @media(max-width:700px),(pointer:coarse){
      button,select{min-height:44px;min-width:44px}.pin,.marker{min-height:0;min-width:0}.pin{z-index:2147483639}.pin::after{content:'';position:absolute;inset:-12px}
      textarea,select,input,.markdown textarea{font-size:16px}label.sub{display:flex;align-items:center;gap:10px;min-height:44px}input[type=checkbox]{width:20px;height:20px;flex:none}
      .chip.docked{left:0;right:0;top:auto;bottom:var(--cc-dock);border-radius:0;max-width:none;box-shadow:0 -2px 14px #0002}button.chip.docked{min-height:52px}
      .chips.docked{display:flex;align-items:center;gap:2px;padding:4px calc(8px + var(--cc-sr)) 4px calc(8px + var(--cc-sl));overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;white-space:nowrap}.chips.docked::-webkit-scrollbar{display:none}
      .chips.docked .fmt{flex:none;min-width:44px;min-height:44px;font-size:15px;border-radius:8px;padding:4px 12px}.chips.docked .sep{flex:none;align-self:stretch;margin:9px 4px}
      .chips.docked::after{content:'›';display:none;flex:none;position:sticky;right:0;width:56px;margin-left:-56px;align-self:stretch;align-items:center;justify-content:flex-end;font-size:22px;color:#fff;background:linear-gradient(to right,transparent,#213c2d 45%);pointer-events:none}.chips.docked.clipped::after{display:flex}
      .list,.rendered,.note{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}.bar,.blockbar,.chip,.marker,.pin,.tabs{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
      @media(hover:none){button:hover{background:#fff}.primary:hover{background:var(--green)}.quiet:hover,.blockbar button:hover,.note.routines button:hover{background:transparent}.chips .fmt:hover{background:none}.chip:hover{background:#213c2d}.marker:hover{background:#fbfcf8;color:#205e48}.tabs [aria-selected=true]:hover{background:var(--green)}}
    }
    @media(max-width:700px){
      :host([data-chat=full]) .blockbar,:host([data-chat=full]) .marker{display:none}
      .blockbar{position:fixed;z-index:2147483645;left:0;right:0;bottom:var(--cc-dock);display:flex;align-items:center;gap:2px;padding:4px calc(8px + var(--cc-sr)) 4px calc(8px + var(--cc-sl));background:#eef3ea;border-top:1px solid #cad3c7;overflow-x:auto;scrollbar-width:none;white-space:nowrap}.blockbar::-webkit-scrollbar{display:none}
      .blockbar button{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;background:transparent;border-radius:8px;padding:6px 11px;font-size:14px}.blockbar button:active{background:#dbe6d7}.blockbar .glyph{font:600 17px/1 Georgia,serif;color:var(--green)}.blockbar .grow{flex:1}.blockbar .done{font-weight:600;color:var(--green)}
      :host(:not([data-typing])) .blockbar .undo{display:none}
      .toast{left:8px;right:8px;transform:none;max-width:none;bottom:calc(var(--cc-dock) + var(--cc-ctx-h) + 8px)}
      .marker{width:44px;height:44px;border-radius:22px;border:6px solid transparent;background-clip:padding-box;box-shadow:none;filter:drop-shadow(0 1px 3px #182b2240);font-size:16px}.marker.adder{display:none}
      .panel{left:0;right:0;top:calc(var(--cc-vv-top) + 36px);bottom:var(--cc-kb);width:auto;max-width:none;border-radius:16px 16px 0 0;border-width:1px 0 0;box-shadow:0 -8px 50px #182b2240}.head{padding:14px 16px 8px}h2{font-size:22px;margin:2px 0}.head .sub{margin:0 0 4px}.foot{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:10px 16px calc(10px + var(--cc-sb))}.foot>*{grid-column:1/-1;margin:0}.foot .sub{font-size:11.5px}.foot button{margin:0}.foot .primary{grid-column:1}.foot .primary+button{grid-column:2;width:auto}.edit-head .quiet,.head-row .quiet{flex:none}
      .note{left:0!important;right:0;top:auto!important;bottom:var(--cc-kb);width:auto;max-width:none;border-radius:16px 16px 0 0;border-width:1px 0 0;padding:12px calc(12px + var(--cc-sr)) calc(12px + var(--cc-sb)) calc(12px + var(--cc-sl));box-shadow:0 -8px 40px #182b2233;max-height:calc(var(--cc-vv-h) - 60px);overflow:auto}.note .row{margin-top:10px}.note .row button{flex:1}
      .note.inserts{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:none;padding:12px calc(12px + var(--cc-sr)) calc(12px + var(--cc-sb)) calc(12px + var(--cc-sl))}.note.inserts button{border:1px solid #ced8cf;background:#fff;font-size:14px}.note.inserts .label{grid-column:1/-1;margin:0 2px}.note.inserts:not(:has(.label))::before{content:'Add below this block';grid-column:1/-1;font-size:11px;color:#5c6b61;margin:0 2px}
      .note.routines{max-width:none;min-width:0;padding:10px calc(10px + var(--cc-sr)) calc(10px + var(--cc-sb)) calc(10px + var(--cc-sl))}.note.diagrams .list{max-height:40vh}
      .composer{left:0;top:auto;bottom:var(--cc-kb);transform:none;width:100%;border-radius:16px 16px 0 0;border-width:1px 0 0;padding:14px 16px calc(14px + var(--cc-sb));max-height:calc(var(--cc-vv-h) - 40px);overflow:auto}.composer .row button{flex:1}
      .modal{inset:auto;left:0;right:0;top:var(--cc-vv-top);height:var(--cc-vv-h);border:0}.modal-head{gap:8px;padding:8px 12px}.modal-head .mark{display:none}.modal-head select{order:-1;flex:1 1 100%;max-width:none}.tabs{gap:0}.tabs button{border-radius:0}.tabs button:first-child{border-radius:8px 0 0 8px}.tabs button:last-child{border-radius:0 8px 8px 0;border-left:0}.tabs [aria-selected=true]{background:var(--green);color:#fff;border-color:var(--green)}.rendered{padding:8px 16px 40px}.pane-title{padding:6px 16px}.modal-foot{padding:8px 12px calc(8px + var(--cc-sb))}
      .fatal{bottom:auto;max-height:calc(var(--cc-vv-h) - 24px);overflow:auto}
    }`;
  const mobilePageStyle = `.copycat-text{-webkit-tap-highlight-color:transparent}@media(pointer:coarse){.copycat-text{touch-action:manipulation}}@media(max-width:700px){html.copycat-phone{padding-bottom:calc(var(--cc-dock,0px) + var(--cc-ctx-h,0px) + 24px)!important}}@media(max-width:767px){copycat-chat{inset:auto!important;left:0!important;right:0!important;top:var(--cc-vv-top,0px)!important;height:var(--cc-vv-h,100%)!important}}`;
  // ---- the strip (the "strip" section in open() uses these). With the shared shell (the
  // host's bridge.chat.shell, from web/chat.js) the editor's controls are the strip across the
  // top of the page, and its own panels sit under it on the right, in the strip's colours.
  const stripStyle = `
    :host([data-strip]){--green:#171717;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif}
    :host([data-strip]) .panel{top:52px;right:8px;bottom:calc(8px + var(--cc-kb,0px));width:360px;background:#fff;border-color:#e5e5e5;border-radius:12px;box-shadow:0 10px 15px -3px #0000001a,0 4px 6px -4px #0000001a}
    :host([data-strip]) .head{border-color:#e5e5e5}
    :host([data-strip]) .toast{bottom:calc(24px + var(--cc-kb,0px) + var(--cc-chat-bottom,0px));background:#171717}
    :host([data-strip]) .deckmenu{top:52px;bottom:auto}
    @media(max-width:700px){:host([data-strip]) .panel{left:0;right:0;top:calc(var(--cc-vv-top,0px) + 52px);bottom:var(--cc-kb,0px);width:auto;border-radius:16px 16px 0 0;border-width:1px 0 0;box-shadow:0 -8px 50px #182b2240}
      :host([data-strip]) .toast{left:8px;right:8px;bottom:calc(var(--cc-dock,0px) + var(--cc-ctx-h,0px) + 8px)}}`;
  const stripPageStyle = `html.copycat-strip{padding-top:44px!important;box-sizing:border-box;scroll-padding-top:52px}html.copycat-strip.copycat-strip-over{padding-top:0!important}copycat-strip{position:fixed;inset:0;z-index:2147483645;pointer-events:none;display:block}@media(min-width:768px){html.copycat-strip copycat-chat{top:52px!important}}@media(max-width:767px){copycat-strip{top:var(--cc-vv-top,0px)}html.copycat-strip copycat-chat{top:calc(var(--cc-vv-top,0px) + 44px)!important;height:calc(var(--cc-vv-h,100%) - 44px)!important}}`;
  // contenteditable="plaintext-only" is in every current engine (Chrome and Safari for
  // years, Firefox since 136). Where it is missing the same text is edited as ordinary
  // contenteditable, with formatting and rich paste refused by hand (wirePlain).
  const PLAIN = (() => { try { const probe = document.createElement('span'); probe.contentEditable = 'plaintext-only'; return probe.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; } catch { return 'true'; } })();
  function element(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat()) if (child != null && child !== false) node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    return node;
  }
  const button = (label, action, attributes = {}) => element('button', { type: 'button', onClick: action, ...attributes }, label);
  const download = (name, data) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    element('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  // Nodes arrive with an index into shared placement groups; expand them in place.
  const expand = value => {
    if (value?.groups) for (const node of value.nodes) if (Number.isInteger(node.g)) Object.assign(node, value.groups[node.g]);
    return value;
  };
  const LARGE = 1500;
  const SKIP_TAGS = new Set(['script', 'style', 'textarea', 'input', 'button', 'svg', 'select', 'copycat-editor', 'copycat-chat']);
  let session;
  async function open(bridge) {
    if (session) { session.show(); return; }
    const M = globalThis.CopycatMarkdown;
    if (M && typeof DOMParser !== 'undefined') M.setDecoder(text => new DOMParser().parseFromString(`<!doctype html><body>${text}`, 'text/html').body.textContent);
    // The HTML model (extension/html.js; absent on older hosts, and then HTML text is edited run by run only).
    const H = globalThis.CopycatHtml;
    if (H && typeof document !== 'undefined') { const probe = document.createElement('textarea'); H.setDecoder(text => { probe.innerHTML = text; return probe.value; }); }
    const can = name => typeof bridge.call === 'function' && !!page?.features?.[name];
    const host = element('copycat-editor');
    const root = host.attachShadow({ mode: 'open' });
    root.append(element('style', {}, style + chatStyle + mobileStyle + stripStyle));
    document.documentElement.append(host);
    let page, bindings = [], panel = null, previewing = false, busy = false, message = '', failed = false, detail = '';
    let draftTimer, toastTimer, draftQueue = Promise.resolve(), restored = false;
    // Guarded publishing (the "publish" section): a release under way, and what the server said would ship.
    let publishing = false, publishTimer, publishView = null;
    // Whole-file drafts: structural edits made in the source view or proposed by the agent.
    let sourceDrafts = {};
    const bases = {};
    let comments = [], commentsError = '', composer = null, activeComment = null;
    let agent = { prompt: '', about: 'section', includeComments: true, job: null, result: null, error: '', started: 0 };
    let modal = null;
    // Edits to text that is not on the page (a figure's text alternative), by node id.
    const hiddenEdits = new Map();
    // Bold and italic for editable JSX text (extension/formatting.js; absent on older hosts,
    // and then text is edited plain as before). A binding's runs are read from its own
    // elements, so whatever sets its text plainly also clears its formatting, visibly.
    const F = globalThis.CopycatFormatting;
    const formats = b => !!F && !!b.node.canFormat;
    const readRuns = span => {
      const runs = [], walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        let bold = false, italic = false;
        for (let up = walker.currentNode.parentElement; up && up !== span; up = up.parentElement) { bold ||= ['STRONG', 'B'].includes(up.tagName); italic ||= ['EM', 'I'].includes(up.tagName); }
        runs.push({ text: walker.currentNode.textContent, bold, italic });
      }
      return F.validateRuns(span.textContent, runs);
    };
    const runsOf = b => formats(b) && b.span.firstElementChild ? readRuns(b.span) : null;
    const runsKey = runs => runs && F?.styled(runs) ? JSON.stringify(runs) : '';
    const formatted = (text, runs) => runs && F?.styled(runs) ? runs.map(run => {
      let node = document.createTextNode(run.text);
      if (run.italic) node = element('em', {}, node);
      if (run.bold) node = element('strong', {}, node);
      return node;
    }) : [text];
    const setText = (b, text, runs) => { if (runs && F?.styled(runs)) b.span.replaceChildren(...formatted(text, runs)); else b.span.textContent = text; };
    const isChanged = b => !!b.insert || b.span.textContent !== b.before || (formats(b) && runsKey(runsOf(b)) !== runsKey(b.beforeRuns));
    const changed = () => bindings.filter(isChanged);
    // What a binding's edit is, as it is drafted and saved: a replacement, or a new paragraph beside its anchor.
    const changeOf = b => {
      const runs = runsOf(b);
      return { ...(b.insert ? { id: b.insert.id, type: b.insert.type, draftId: b.insert.draftId } : { id: b.node.id }), file: b.node.file, text: b.span.textContent,
        ...(runsKey(runs) || runsKey(b.beforeRuns) ? { runs: runs || F.validateRuns(b.span.textContent) } : {}) };
    };
    const dirtySources = () => Object.entries(sourceDrafts).filter(([file, text]) => bases[file] && text !== bases[file].text);
    const editCount = () => changed().length + hiddenEdits.size + dirtySources().reduce((sum, [file, text]) => sum + hunks(file, text).length, 0);
    const info = file => page.sources?.find(s => s.file === file);
    const labelFor = file => info(file)?.label || file;
    // Edits from a draft made on another page of the same site, kept untouched so moving
    // between pages never drops them; they are saved from the page that shows them.
    let carried = { changes: [], sources: {}, files: {} };
    const carriedCount = () => carried.changes.length + Object.keys(carried.sources).length;
    const pageDraft = () => ({ url: page.url, files: page.files,
      changes: [...changed().map(changeOf),
        ...[...hiddenEdits].map(([id, text]) => ({ id, file: page.nodes.find(n => n.id === id)?.file, text }))],
      ...(dirtySources().length ? { sources: Object.fromEntries(dirtySources()) } : {}), ...sharedMeta(), updatedAt: new Date().toISOString() });
    const withCarried = value => carriedCount() ? { ...value, files: { ...carried.files, ...value.files },
      changes: [...value.changes, ...carried.changes],
      ...(value.sources || Object.keys(carried.sources).length ? { sources: { ...carried.sources, ...(value.sources || {}) } } : {}) } : value;
    const draft = () => withCarried(pageDraft());
    const empty = value => !value.changes.length && !value.sources && !sharedUnsent(value);
    function carriedNote() {
      const pages = [...new Set([...carried.changes.map(c => c.file), ...Object.keys(carried.sources)]
        .map(file => page.mapped?.elsewhere?.[file]?.page).filter(Boolean))];
      const n = carriedCount();
      return `Your draft also holds ${n} ${n === 1 ? 'edit' : 'edits'} on ${pages.length === 1 ? pages[0] : `${pages.length} other pages`}; open ${pages.length === 1 ? 'that page' : 'each page'} to review and save ${n === 1 ? 'it' : 'them'}.`;
    }
    function persist() {
      syncDraft(); measurePaper(); sharedSoon();
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        const value = draft();
        draftQueue = draftQueue.catch(() => {}).then(() => bridge.setDraft(empty(value) ? null : value))
          .catch(error => { message = `Draft could not be stored: ${error.message}`; failed = true; render(); });
      }, 180);
    }
    const hunks = (file, text) => M ? M.diffLines(bases[file].text, text).filter(s => !s.same) : [];
    // Inline edits of a file applied to its source text, as the server would save them.
    function withSpans(file, text) {
      let out = text;
      for (const b of changed().filter(b => b.node.file === file && Number.isInteger(b.node.start)).sort((a, c) => c.node.start - a.node.start)) {
        const value = b.node.kind === 'htmltext' && H ? H.patchText(text.slice(b.node.start, b.node.end), b.span.textContent) : b.node.kind === 'html' ? M.escapeHtml(b.span.textContent.trim()) : b.node.kind === 'title' || b.node.kind === 'front' ? normalize(b.span.textContent) : b.span.textContent.replace(/\s+/g, ' ');
        out = out.slice(0, b.node.start) + value + out.slice(b.node.end);
      }
      return out;
    }
    async function base(file) {
      if (!bases[file]) bases[file] = await bridge.call('source', { file });
      return bases[file];
    }
    const sourceOptions = file => info(file)?.options || { figureMarker: page.figureMarker };

    // ------------------------------------------------------------ rendering
    function render() {
      syncReading();
      root.querySelectorAll('.bar,.panel,.toast,.chip').forEach(n => n.remove());
      if (!page) return;
      const edits = editCount();
      // Touch the page's text only when the editing mode or an edit actually changed.
      // On a large page, switching contenteditable on every text costs seconds, so the
      // page-wide modes (preview, saving, recovery) block typing with a beforeinput guard
      // there instead, and only held sections change their attribute.
      const large = bindings.length > LARGE;
      const mode = large ? Object.keys(sourceDrafts).join('|') : `${previewing}${busy}${restored}${Object.keys(sourceDrafts).join('|')}`;
      for (const b of bindings) {
        const held = b.node.file in sourceDrafts;
        const now = isChanged(b);
        if (b.mode === mode && b.isChanged === now) continue;
        b.mode = mode; b.isChanged = now;
        const editable = !held && (large || !(previewing || busy || restored));
        if ((b.span.contentEditable === PLAIN) !== editable) b.span.contentEditable = editable ? PLAIN : 'false';
        b.span.classList.toggle('copycat-changed', now);
        b.span.classList.toggle('copycat-held', held);
      }
      if (liveState && (liveState.drawn !== currentText(liveState.file) || liveState.mode !== !(previewing || busy || restored))) drawLive();
      document.documentElement.classList.toggle('copycat-preview', previewing);
      const status = publishing ? 'Publishing saved source…' : busy ? 'Saving to source…' : chat.sending ? agentLine() : page.sandbox ? 'Sandbox · edit a copy' : 'Connected to source';
      const open = comments.filter(c => c.status !== 'resolved').length;
      const tool = (name, label, action, extra = {}) => can(name) ? button(label, action, { 'aria-pressed': String(panel === name), ...extra }) : null;
      const bar = element('section', { class: 'bar', 'aria-label': 'Copycat editor' },
        element('span', { class: 'mark', 'aria-label': 'Copycat' }, 'cc.'),
        element('span', { class: 'divider' }),
        element('div', { class: 'context' }, element('strong', {}, previewing ? 'Previewing your edits' : 'Click text to edit'),
          element('small', {}, element('span', { class: 'dot' }, '● '), status)),
        button('Undo', undo, { class: 'quiet undo', 'aria-label': 'Undo last changed text', ...((changed().length || liveState?.undo.length) && !busy ? {} : { disabled: '' }) }),
        button(previewing ? 'Edit' : 'Preview', () => { previewing = !previewing; render(); }, { class: 'preview', 'aria-pressed': String(previewing) }),
        tool('comments', `Comments${open ? ` · ${open}` : ''}`, () => toggle('comments')),
        can('sourceView') && M && (page.sources || []).some(s => s.sourceView && s.kind !== 'html') ? button('Source', () => openSource(), { 'aria-label': 'Open the rendered and Markdown source view' }) : null,
        hasChat() ? button(runningTurn()?.routine === 'proofread' ? 'Proofreading…' : 'Proofread', () => runRoutine('proofread'), { title: 'Check the whole page for spelling, grammar and consistency', ...((chat.sending && !chat.live) || busy ? { disabled: '' } : {}) }) : null,
        hasChat() ? button('Chat', toggleChat, { 'aria-expanded': String(chat.open), ...(waitingAsks() ? { 'data-waiting': '', title: 'The agent is waiting for your answer' } : {}) }) : tool('agent', 'Agent', () => toggle('agent')),
        tool('status', 'Chapters', () => toggle('status'), { 'aria-label': 'Chapter status' }),
        deckButton(),
        liveState && edits ? button('Changes', toggleStepper, { class: 'changes', 'aria-pressed': String(!!step), title: 'Step through the changed blocks (Alt+↓, Alt+↑)' }) : null,
        button(`Review${edits ? ` · ${edits}` : ''}`, () => { toggle('review'); root.querySelector('.panel button')?.focus(); }, { class: 'primary', 'aria-expanded': String(panel === 'review') }),
        publishButton(edits),
        button('×', close, { class: 'quiet', 'aria-label': 'Close editor' }));
      // The strip, on every screen. The bar below is only for a host with no shared shell.
      if (stripKit()) { renderStrip(edits, open); syncBlockbar(); measureSoon(); }
      else { stripStop(); root.append(bar); mobileBar(bar); }
      renderPaper();
      if (message && ((panel !== 'review' && panel !== 'publish') || restored) && !modal) {
        root.append(element('div', { class: 'toast', role: failed ? 'alert' : 'status', 'aria-live': 'polite' }, message));
        if (!failed && !restored) { const shown = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => { if (message === shown && panel !== 'review') { message = ''; render(); } }, 8000); }
      }
      if (panel === 'review' && !restored) root.append(reviewPanel(edits));
      if (panel === 'comments') root.append(commentsPanel());
      if (panel === 'agent') root.append(agentPanel());
      if (panel === 'status') root.append(statusPanel());
      if (panel === 'publish' && !restored) root.append(publishPanel(edits));
      if (selectionChip) root.append(selectionChip);
      scheduleHighlights();
      if (chat.open) renderChat();
      renderStepper();
    }
    function toggle(name) { panel = panel === name ? null : name; if (panel) { versionsPanel.open = false; workState.open = false; } if (name === 'comments' && panel) loadComments(); render(); }

    // ------------------------------------------------------------ capture
    // Feedback on anything on the page (docs/feedback.md): pick an element, drag
    // a region, or take the whole view, and file what should change with evidence of what was
    // seen. Evidence is gathered here, bounded and sanitised before it leaves the page: the
    // route, viewport and scroll, the element's role, accessible name, text, a copy of its HTML
    // with scripts, handlers and credential-like attributes removed, the styles that bear on its looks, and a screenshot when the host can
    // take one (the extension can). Captured content is evidence, never an instruction.
    const capture = { on: false, layer: null, box: null, hint: null, start: null, over: null };
    const CAPTURE_STYLES = ['display', 'position', 'width', 'height', 'margin', 'padding', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
      'color', 'background-color', 'border', 'border-radius', 'text-align', 'gap', 'opacity', 'box-shadow'];
    const routeOf = () => { const u = new URL(location.href); for (const k of [...u.searchParams.keys()]) if (/token|key|secret|password|auth|session|code|sig/i.test(k)) u.searchParams.set(k, 'redacted'); return u.pathname + u.search; };
    function selectorOf(el) {
      const parts = [];
      for (let node = el; node && node.nodeType === 1 && node !== document.documentElement && parts.length < 6; node = node.parentElement) {
        if (node.id && /^[A-Za-z][\w-]*$/.test(node.id)) { parts.unshift(`#${node.id}`); break; }
        const tag = node.tagName.toLowerCase(), cls = [...node.classList].filter(c => /^[A-Za-z][\w-]*$/.test(c) && !c.startsWith('copycat')).slice(0, 2).map(c => `.${c}`).join('');
        const same = node.parentElement ? [...node.parentElement.children].filter(c => c.tagName === node.tagName) : [];
        parts.unshift(`${tag}${cls}${same.length > 1 ? `:nth-of-type(${same.indexOf(node) + 1})` : ''}`);
      }
      return parts.join(' > ');
    }
    const roleOf = el => el.getAttribute('role') || ({ A: 'link', BUTTON: 'button', H1: 'heading', H2: 'heading', H3: 'heading', H4: 'heading', NAV: 'navigation', MAIN: 'main', IMG: 'img', INPUT: 'textbox', SELECT: 'combobox', TABLE: 'table', UL: 'list', OL: 'list', LI: 'listitem', FORM: 'form', HEADER: 'banner', FOOTER: 'contentinfo' })[el.tagName] || '';
    const nameOf = el => normalize(el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent) || el.getAttribute('alt') || el.getAttribute('title') || (['A', 'BUTTON', 'H1', 'H2', 'H3', 'H4', 'LABEL'].includes(el.tagName) ? el.textContent : '') || '').slice(0, 300);
    function sanitisedHtml(el) {
      const clone = el.cloneNode(true);
      for (const node of [clone, ...clone.querySelectorAll('*')]) {
        for (const attr of [...node.attributes]) {
          const name = attr.name.toLowerCase();
          if (/^on/.test(name) || ['ping', 'srcdoc', 'srcset', 'style', 'contenteditable', 'spellcheck'].includes(name) || /value|password|secret|token|nonce/.test(name) || name.startsWith('data-copycat')) node.removeAttribute(attr.name);
          else if (['href', 'src', 'action', 'formaction', 'poster', 'data'].includes(name) && /^\s*(javascript|data):/i.test(attr.value)) node.setAttribute(attr.name, '[removed]');
        }
        if (node.matches?.('textarea, input')) node.removeAttribute('value');
        node.classList?.remove('copycat-text', 'copycat-live', 'copycat-changed', 'copycat-edited', 'copycat-opaque');
      }
      clone.querySelectorAll('script, style, iframe, object, embed, link, meta, copycat-editor, copycat-strip, copycat-chat').forEach(n => n.remove());
      const html = clone.outerHTML;
      return html.length > 20000 ? `${html.slice(0, 19900)}<!-- copycat: evidence truncated -->` : html;
    }
    function subjectOf(el) {
      const styles = getComputedStyle(el), rect = el.getBoundingClientRect();
      return { selector: selectorOf(el), tag: el.tagName.toLowerCase(), role: roleOf(el), name: nameOf(el), text: normalize(el.innerText || el.textContent || '').slice(0, 2000),
        html: sanitisedHtml(el), rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
        styles: Object.fromEntries(CAPTURE_STYLES.map(k => [k, styles.getPropertyValue(k)]).filter(([, v]) => v && v !== 'normal' && v !== 'none' && v !== 'auto')) };
    }
    async function screenshot() {
      if (typeof bridge.capture !== 'function') return undefined;
      // Copycat's own controls are not part of what was seen: they step aside for the picture.
      const hidden = [host, strip.mount, chat.mount, capture.layer].filter(Boolean);
      const before = hidden.map(el => el.style.visibility);
      hidden.forEach(el => { el.style.visibility = 'hidden'; });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      try { return await bridge.capture(); } catch { return undefined; }
      finally { hidden.forEach((el, i) => { el.style.visibility = before[i]; }); }
    }
    async function captured(what) {
      const evidence = { route: routeOf(), viewport: { width: innerWidth, height: innerHeight, ratio: devicePixelRatio }, scroll: { x: Math.round(scrollX), y: Math.round(scrollY) },
        page: { title: document.title.slice(0, 300) }, ...what };
      stopCapture();
      evidence.screenshot = await screenshot();
      const s = evidence.subject;
      sendAsWork({ quote: s?.text && s.text.length < 600 ? s.text : '', evidence });
    }
    function startCapture() {
      if (capture.on || !canWork()) return;
      capture.on = true; panel = null; versionsPanel.open = false; workState.open = false; render();
      const layer = capture.layer = element('div', { style: 'position:fixed;inset:0;z-index:2147483644;cursor:crosshair;background:transparent' });
      const box = capture.box = element('div', { style: 'position:fixed;pointer-events:none;border:2px solid #7c3aed;background:#7c3aed14;border-radius:3px;display:none;z-index:2147483645' });
      capture.hint = element('div', { role: 'status', style: 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(16px + var(--cc-kb,0px));z-index:2147483646;background:#171717;color:#fff;font:13px/1.4 system-ui,sans-serif;padding:8px 14px;border-radius:8px;pointer-events:none' },
        'Click an element, or drag a region · V for the whole view · Esc to stop');
      const under = (x, y) => { layer.style.pointerEvents = 'none'; const el = document.elementFromPoint(x, y); layer.style.pointerEvents = ''; return el && !el.closest('copycat-editor, copycat-strip, copycat-chat') && el !== document.documentElement && el !== document.body ? el : null; };
      const show = r => Object.assign(box.style, { display: 'block', left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
      layer.addEventListener('pointermove', e => {
        if (capture.start) { const r = { x: Math.min(e.clientX, capture.start.x), y: Math.min(e.clientY, capture.start.y), width: Math.abs(e.clientX - capture.start.x), height: Math.abs(e.clientY - capture.start.y) }; show(r); return; }
        capture.over = under(e.clientX, e.clientY);
        if (capture.over) show(capture.over.getBoundingClientRect()); else box.style.display = 'none';
      });
      layer.addEventListener('pointerdown', e => { capture.start = { x: e.clientX, y: e.clientY }; e.preventDefault(); });
      layer.addEventListener('pointerup', e => {
        const from = capture.start; capture.start = null;
        if (!from) return;
        const region = { x: Math.min(e.clientX, from.x), y: Math.min(e.clientY, from.y), width: Math.abs(e.clientX - from.x), height: Math.abs(e.clientY - from.y) };
        if (region.width > 12 && region.height > 12) return captured({ region });
        const el = under(e.clientX, e.clientY);
        if (el) captured({ subject: subjectOf(el) });
      });
      document.documentElement.append(layer, box, capture.hint);
      document.addEventListener('keydown', captureKey, true);
    }
    function captureKey(e) {
      if (!capture.on) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stopCapture(); render(); }
      else if (e.key === 'v' || e.key === 'V') { e.preventDefault(); e.stopPropagation(); captured({}); }
    }
    function stopCapture() {
      capture.on = false; capture.start = null; capture.over = null;
      for (const el of [capture.layer, capture.box, capture.hint]) el?.remove();
      capture.layer = capture.box = capture.hint = null;
      document.removeEventListener('keydown', captureKey, true);
    }
    // Check: the page put back where an item was captured, the element or region marked, and
    // the screenshot taken then shown beside it, to judge whether what came back is right.
    const checking = { el: null };
    async function checkWork(item) {
      const e = item.from?.evidence || {};
      closeCheck();
      if (e.scroll) scrollTo(e.scroll.x, e.scroll.y);
      let image = null, attachments = [];
      if (e.screenshot || e.attachments?.length) { try { const ev = await bridge.call('work-evidence', { id: item.id }); image = ev.image || null; attachments = ev.attachments || []; } catch { /* the picture is gone: compare by eye */ } }
      const target = e.subject?.selector ? (() => { try { return document.querySelector(e.subject.selector); } catch { return null; } })() : null;
      const r = target?.getBoundingClientRect() || e.region;
      const mark = r ? element('div', { style: `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;border:2px dashed #7c3aed;border-radius:3px;pointer-events:none;z-index:2147483644` }) : null;
      const panelEl = element('div', { role: 'dialog', 'aria-label': 'Check against what was captured', style: 'position:fixed;left:12px;bottom:12px;z-index:2147483646;width:min(420px,calc(100vw - 24px));background:#fff;border:1px solid #e5e5e5;border-radius:12px;box-shadow:0 10px 30px #0002;font:13px/1.45 system-ui,sans-serif;color:#171717;padding:10px' },
        element('div', { style: 'display:flex;align-items:center;gap:8px;margin-bottom:6px' }, element('strong', { style: 'flex:1' }, 'As it was when filed'),
          button('Close', closeCheck, { class: 'quiet', style: 'width:auto;margin:0;font:inherit;padding:2px 8px;border:1px solid #e5e5e5;border-radius:6px;background:#fff;cursor:pointer' })),
        image ? element('img', { src: image, alt: 'The page when the request was filed', style: 'display:block;width:100%;border-radius:6px;border:1px solid #e5e5e5' }) : null,
        attachments.length ? element('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-top:6px' },
          ...attachments.map(a => element('img', { src: a.image, alt: a.name || 'Attached image', style: 'display:block;max-width:100%;max-height:180px;border-radius:6px;border:1px solid #e5e5e5' }))) : null,
        !image && !attachments.length ? element('p', {}, 'No screenshot was taken; compare with what was asked.') : null,
        element('p', { style: 'margin:6px 0 0;color:#525252' }, `${item.title}${e.viewport && (e.viewport.width !== innerWidth || e.viewport.height !== innerHeight) ? ` · captured at ${e.viewport.width}×${e.viewport.height}, now ${innerWidth}×${innerHeight}` : ''}`));
      checking.el = [mark, panelEl].filter(Boolean);
      document.documentElement.append(...checking.el);
    }
    function closeCheck() { for (const el of checking.el || []) el.remove(); checking.el = null; }

    // ------------------------------------------------------------ strip
    // With the shared shell (bridge.chat.shell: the strip, routine menu and History panel of
    // the shared package, bundled into web/chat.js) the controls are a strip across the top of
    // the page, the same as Toucan's, and the page moves down under it. Without it (the
    // extension, an older host) the bar at the bottom is drawn as before. The strip is told
    // what to show as plain data on every render(); its actions come back through stripAction.
    const stripKit = () => typeof bridge.chat?.shell?.mount === 'function' ? bridge.chat.shell : null;
    const strip = { mount: null, view: null };
    const versionsPanel = { open: false };
    const ROUTINE_ASK = 'Help me write a reusable routine for working on documents like this one.';
    function stripActions(edits, open) {
      const list = [];
      // Reading on a phone: the page, and one way back to editing.
      if (phone() && reading) return [{ id: 'preview', label: edits ? `Edit · ${edits}` : 'Edit', icon: 'edit', variant: 'default', title: 'Show the editing controls' }, { id: 'close', label: 'Close', icon: 'close', title: 'Close editor', collapse: true }];
      // What the strip's status line says on a wider screen is the first row under More on a phone.
      if (phone()) list.push({ id: 'status', label: stripStatus(), disabled: true, collapse: true, title: 'Where this page stands' });
      list.push({ id: 'undo', label: 'Undo', icon: 'undo', title: 'Undo last changed text', disabled: !((changed().length || liveState?.undo.length) && !busy), collapse: true });
      list.push(phone() ? { id: 'preview', label: 'Read', icon: 'preview', collapse: true, title: 'Hide the controls and read' }
        : { id: 'preview', label: previewing ? 'Edit' : 'Preview', icon: previewing ? 'edit' : 'preview', pressed: previewing, collapse: true });
      if (can('comments')) list.push({ id: 'comments', label: 'Comments', icon: 'comments', count: open, pressed: panel === 'comments', expands: true });
      if (can('sourceView') && M && (page.sources || []).some(s => s.sourceView && s.kind !== 'html')) list.push({ id: 'source', label: 'Source', icon: 'source', title: 'Open the rendered and Markdown source view', collapse: true });
      if (can('status')) list.push({ id: 'chapters', label: 'Chapters', icon: 'chapters', title: 'Chapter status', pressed: panel === 'status', expands: true, collapse: true });
      if (liveState?.deck) list.push({ id: 'slide', label: 'Slide', icon: 'slide', pressed: !!deckMenu, expands: true, title: 'Add, duplicate, move or delete this slide; its labels and its speaker note' , collapse: phone() });
      if (liveState && edits) list.push({ id: 'changes', label: 'Changes', icon: 'changes', pressed: !!step, title: 'Step through the changed blocks (Alt+↓, Alt+↑)', collapse: phone() });   // under More on a phone, where the strip has room for the page's name or for this, not both
      if (typeof bridge.call === 'function') list.push({ id: 'history', label: 'History', icon: 'history', pressed: versionsPanel.open, expands: true, title: 'Earlier versions of this page', collapse: true });
      if (canWork()) list.push({ id: 'capture', label: 'Capture', icon: 'capture', pressed: capture.on, title: 'Pick something on the page, or a region, and say what should change', collapse: true });
      if (canWork()) list.push({ id: 'work', label: 'Work', icon: 'work', pressed: workState.open, expands: true, count: workWaiting() || null, attention: workWaiting() > 0, title: 'Work sent from this page, and what came back', collapse: true });
      if (hasChat()) list.push({ id: 'routines', label: 'Routines', kind: 'routines' });
      if (can('pdf')) list.push({ id: 'pdf', label: pdfBusy ? 'Making PDF…' : 'PDF', icon: 'publish', collapse: true, disabled: pdfBusy || busy || !!edits || restored, title: edits ? 'Save your changes first: the PDF is made from the saved page.' : 'Download this page as a PDF' });
      list.push({ id: 'review', label: 'Review', icon: 'review', count: edits, variant: 'default', pressed: panel === 'review', expands: true });
      // "What I see is what I want": everything on the page is saved as it stands, with no review step.
      if (edits && !restored) list.push({ id: 'saveall', label: busy ? 'Saving…' : 'Save all', icon: 'review', variant: 'default', collapse: true, title: 'Save everything as it is shown, without reviewing each change', disabled: busy || publishing });
      if (canPublish() && (page.publish.unpublished || publishing || panel === 'publish' || page.publish.job?.status === 'interrupted')) {
        const why = edits ? 'Save your changes before publishing.' : busy ? 'Wait for the save to finish.' : restored ? 'Settle the recovered draft first.' : '';
        list.push({ id: 'publish', label: publishing ? 'Publishing…' : 'Publish', icon: 'publish', pressed: panel === 'publish', expands: true, title: why || 'See what will ship, then publish the saved source', disabled: !!why && !publishing , collapse: phone() });   // under More on a phone, as it was on the phone's bar
      }
      if (hasChat()) list.push({ id: 'chat', label: 'Chat', icon: 'chat', variant: 'outline', pressed: chat.open, expands: true, attention: !!waitingAsks(), title: waitingAsks() ? 'The agent is waiting for your answer' : chat.open ? 'Hide chat' : 'Show chat' });
      else if (can('agent')) list.push({ id: 'agent', label: 'Agent', icon: 'agent', pressed: panel === 'agent', expands: true });
      list.push({ id: 'close', label: 'Close', icon: 'close', title: 'Close editor', collapse: true });
      return list;
    }
    function stripAction(id) {
      if (id === 'undo') undo();
      else if (id === 'preview') { if (phone()) setReading(!reading); else { previewing = !previewing; render(); } }
      else if (id === 'comments') toggle('comments');
      else if (id === 'source') openSource();
      else if (id === 'chapters') toggle('status');
      else if (id === 'slide') toggleDeckMenu();
      else if (id === 'changes') toggleStepper();
      else if (id === 'history') { versionsPanel.open = !versionsPanel.open; if (versionsPanel.open) { panel = null; workState.open = false; } render(); }
      else if (id === 'capture') { if (capture.on) { stopCapture(); render(); } else startCapture(); }
      else if (id === 'work') { workState.open = !workState.open; workState.compose = null; if (workState.open) { panel = null; versionsPanel.open = false; } render(); }
      else if (id === 'review') { toggle('review'); root.querySelector('.panel button')?.focus(); }
      else if (id === 'saveall') { stepKeepAll(); save(); }
      else if (id === 'pdf') exportPdf();
      else if (id === 'publish') openPublish();
      else if (id === 'chat') toggleChat();
      else if (id === 'agent') toggle('agent');
      else if (id === 'close') close();
    }
    // The History panel's calls. Made once, so the panel does not reload on every render().
    // Restoring puts the version's text into the draft (the shared draft on a live page),
    // where it is reviewed and saved like any other edit: nothing is written here.
    const historyCalls = {
      loadVersions: () => bridge.call('versions'),
      readVersion: n => bridge.call('version', { n }),
      saveVersion: label => bridge.call('version-name', { label }),
      onClose: () => { versionsPanel.open = false; render(); },
      async restoreVersion(n) {
        if (busy || restored || publishing) throw new Error('Wait until the page is settled, then put this version back.');
        const version = await bridge.call('version', { n });
        let count = 0;
        for (const [file, text] of Object.entries(version.data?.files || {})) {
          if (!info(file)?.sourceView || typeof text !== 'string') continue;
          await base(file);
          if (currentText(file) === text) continue;
          if (liveState && liveState.file === file) liveSet(text, 'restore'); else setSource(file, text);
          count++;
        }
        persist(); render();
        return { note: count ? `Version ${n} is in your draft (${count} ${count === 1 ? 'file' : 'files'}). Review and save to keep it.` : `Your draft already matches version ${n}.` };
      },
    };
    const historyWords = { document: 'page', part: 'file', restoredFor: 'into your draft', restore: n => `Put v${n} into my draft`,
      restoreNote: 'Nothing is saved until you review and save.', now: 'the page as it is', nowChanged: 'the page as it is, changed since the last version', empty: 'No versions yet. One is kept at each save and when an agent request begins, or name this moment above.' };
    // Work sent from this page to a runner (src/work.js; Leyline's Work panel). Only with the
    // strip: on a phone, where the bar stays, there is no panel to show it in yet.
    const workState = { open: false, compose: null, items: null };
    const canWork = () => typeof bridge.call === 'function' && !!page?.work?.length && !!stripKit();
    const workWaiting = () => (workState.items || []).filter(i => i.status === 'held' || i.status === 'needs-review').length;
    const workCalls = {
      loadWork: async () => { const result = await bridge.call('work'); const before = workWaiting(); workState.items = result.items; if (workWaiting() !== before) render(); return result; },
      createWork: parts => bridge.call('work-create', parts),
      sendWork: id => bridge.call('work-send', { id }),
      cancelWork: id => bridge.call('work-cancel', { id }),
      refreshWork: () => bridge.call('work-refresh'),
      verifyWork: (id, ok, note) => bridge.call('work-verify', { id, ok, ...(note ? { note } : {}) }),
      onCheck: item => checkWork(item),
      onComposed: () => { workState.compose = null; render(); },
      onClose: () => { workState.open = false; workState.compose = null; render(); },
    };
    function sendAsWork(target) {
      if (!canWork()) return;
      workState.compose = { quote: target.quote || '', file: target.file || undefined, ...(target.hint ? { hint: target.hint } : {}), ...(target.evidence ? { evidence: target.evidence } : {}) };
      workState.open = true; panel = null; versionsPanel.open = false; render();
    }
    const routineCalls = {
      onAskAgent: async text => { await openChat(); chat.composer = text || ROUTINE_ASK; keepChat(); renderChat(); },
      // The routines come with the conversation; asked for alone here, so opening the menu does not start following the chat.
      loadRoutines: async () => { if (!chat.routines?.length) chat.routines = (await bridge.call('chat')).routines || []; return { routines: chat.routines }; },
      runRoutine: async name => { const ok = await runRoutine(name); return { ok, result: { summary: 'Started. Watch the chat and the page.' }, error: 'The agent is busy. Wait for it to finish.' }; },
      saveRoutine: async (name, parts) => { const result = await bridge.call('chat-routine-save', { name, title: parts.title, description: parts.description, prompt: parts.code }); chat.routines = result.routines; renderChat(); return result; },
      removeRoutine: async name => { const result = await bridge.call('chat-routine-remove', { name }); chat.routines = result.routines; renderChat(); return result; },
    };
    function stripStatus() {
      const lead = publishing ? 'Publishing saved source…' : busy ? 'Saving to source…' : chat.sending ? agentLine() : previewing ? 'Previewing your edits' : page.sandbox ? 'Sandbox · edit a copy' : touch() ? 'Tap text to edit' : 'Click text to edit';
      // What the bar's second line said beside it: the printed length and who else is here.
      const length = liveState?.deck ? ` · ${liveState.slides.length} ${liveState.slides.length === 1 ? 'slide' : 'slides'}` : paperLine();
      return `${lead}${length}${sharedLine()}`;
    }
    const stripShifted = new Map();
    function stripUnshift() {
      for (const [el, prev] of stripShifted) {
        if (prev.value) el.style.setProperty('top', prev.value, prev.priority);
        else el.style.removeProperty('top');
      }
      stripShifted.clear();
    }
    function stripShift() {
      if (liveState?.deck) { stripUnshift(); return; }
      for (const el of document.body ? document.body.querySelectorAll('*') : []) {
        if (stripShifted.has(el)) continue;
        if (el.closest('copycat-editor, copycat-strip, copycat-chat')) continue;
        const cs = getComputedStyle(el);
        if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
        const topPx = parseFloat(cs.top);
        if (!Number.isFinite(topPx) || topPx >= 44) continue;
        if (cs.position === 'fixed') {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || r.top >= 44) continue;
        }
        // Skip elements nested inside an already-shifted fixed/sticky ancestor.
        let anc = el.parentElement, nested = false;
        while (anc) { if (stripShifted.has(anc)) { nested = true; break; } anc = anc.parentElement; }
        if (nested) continue;
        stripShifted.set(el, { value: el.style.getPropertyValue('top'), priority: el.style.getPropertyPriority('top') });
        el.style.setProperty('top', `${topPx + 44}px`, 'important');
      }
    }
    function renderStrip(edits = editCount(), open = comments.filter(c => c.status !== 'resolved').length) {
      const kit = stripKit();
      if (!kit || !page) return;
      const status = stripStatus();
      const running = runningTurn()?.routine;
      const props = {
        product: 'copycat', productTitle: 'Copycat', title: page.name || document.title, titleHint: page.url, live: !failed, liveLabel: failed ? 'Something needs your attention' : 'Connected to source',
        tag: page.sandbox ? 'sandbox' : null, status, actions: stripActions(edits, open), onAction: stripAction,
        routines: hasChat() ? { engine: 'page', ...routineCalls, closeOnRun: phone(),   // on a phone the menu would cover the chat sheet where the run shows
          running: running ? (chat.routines || []).find(r => r.name === running)?.title || running : undefined,
          scopeLabel: 'page', productName: 'Copycat', askLabel: 'Draft a routine with the agent', namePlaceholder: 'Name, like Check the figures', bodyLabel: 'Routine prompt',
          bodyPlaceholder: 'Describe the work to repeat', description: 'Requests saved once and run on any page with one click.' } : null,
        history: versionsPanel.open ? { ...historyCalls, words: historyWords } : null,
        work: workState.open && canWork() ? { ...workCalls, destinations: page.work, compose: workState.compose } : null,
      };
      // The count of work waiting on the owner, read once when the strip first appears.
      if (!strip.view && canWork() && workState.items === null) { workState.items = []; workCalls.loadWork().catch(() => {}); }
      if (!strip.view) {
        host.setAttribute('data-strip', '');
        document.documentElement.classList.add('copycat-strip');
        strip.mount = element('copycat-strip');
        document.documentElement.append(strip.mount);
        strip.view = kit.mount(strip.mount, props);
      } else strip.view.update(props);
      document.documentElement.classList.toggle('copycat-strip-over', !!liveState?.deck);
      stripShift();
    }
    function stripStop() {
      if (strip.view) { strip.view.unmount(); strip.mount.remove(); strip.view = null; strip.mount = null; }
      host.removeAttribute('data-strip');
      document.documentElement.classList.remove('copycat-strip', 'copycat-strip-over');
      stripUnshift();
    }
    function shell(eyebrow, title, sub, body, foot, label) {
      return element('aside', { class: 'panel', 'aria-label': label },
        element('div', { class: 'head' }, element('span', { class: 'eyebrow' }, eyebrow),
          element('div', { class: 'head-row' }, element('h2', {}, title), button('×', () => { panel = null; render(); }, { class: 'quiet', 'aria-label': `Close ${label.toLowerCase()}` })),
          sub ? element('p', { class: 'sub' }, sub) : null), body, foot);
    }
    function reviewPanel(edits) {
      const list = element('div', { class: 'list' });
      if (!edits) list.append(element('div', { class: 'empty' }, element('p', {}, 'No changes to review.'), element('p', { class: 'sub' }, 'Click any outlined text on the page to begin.')));
      for (const b of changed()) {
        const where = b.node.kind === 'figure' ? `${labelFor(b.node.file)} · figure text` : labelFor(b.node.file);
        list.append(element('section', { class: 'edit' },
          element('div', { class: 'edit-head' }, element('span', { class: 'location' }, where === b.node.file ? b.node.file : `${where} · ${b.node.file}`),
            button(b.insert ? 'Remove' : 'Revert', () => revert(b), { class: 'quiet', 'aria-label': b.insert ? `Remove new paragraph ${b.span.textContent.slice(0, 40)}` : `Revert ${b.before.slice(0, 40)}`, ...(busy ? { disabled: '' } : {}) })),
          b.insert ? null : element('div', { class: 'before' }, element('span', { class: 'label' }, 'BEFORE'), ...formatted(b.before, b.beforeRuns)),
          element('div', { class: 'after' }, element('span', { class: 'label' }, b.insert ? `NEW PARAGRAPH · ${b.insert.type === 'insertBefore' ? 'before' : 'after'} “${(bindings.find(a => a.node.id === b.insert.id)?.span.textContent || '').slice(0, 40)}”`
            : b.span.textContent === b.before ? 'AFTER · formatting only' : 'AFTER'), ...formatted(b.span.textContent, runsOf(b))),
          b.node.kind === 'figure' && b.node.path?.at(-1) === 'title' ? altEditor(b) : null));
      }
      for (const [file, text] of dirtySources()) {
        const segments = M.diffLines(bases[file].text, text);
        let index = 0;
        for (const segment of segments) {
          if (segment.same) continue;
          const hunk = index++;
          list.append(element('section', { class: 'edit hunk' },
            element('div', { class: 'edit-head' }, element('span', { class: 'location' }, `${labelFor(file)} · source edit · ${file}`),
              element('span', {}, button('Show', () => openSource(file), { class: 'quiet small', 'aria-label': `Show ${labelFor(file)} source` }),
                button('Revert', () => revertHunk(file, hunk), { class: 'quiet', 'aria-label': `Revert source change ${hunk + 1} in ${labelFor(file)}`, ...(busy ? { disabled: '' } : {}) }))),
            ...wordDiff(segment.before.join('\n'), segment.after.join('\n'))));
        }
      }
      const earlier = typeof bridge.earlierDrafts === 'function' ? bridge.earlierDrafts() : [];
      if (earlier.length) list.append(element('div', { class: 'notice', role: 'status' },
        element('strong', {}, 'An earlier editor left a draft in this browser'),
        element('p', {}, 'It was made with the previous editor and cannot be merged automatically. Export it and reapply what you need; it stays stored until you clear it.'),
        ...earlier.map(d => button(`Export ${d.key}`, () => { let value; try { value = JSON.parse(d.value); } catch { value = d.value; } download(`${d.key.replace(/[^a-z0-9-]+/gi, '-')}.json`, value); }, { class: 'small' }))));
      if (page.stale?.length) list.append(element('div', { class: 'notice', role: 'status' },
        element('strong', {}, `${page.stale.length} figure text ${page.stale.length === 1 ? 'edit no longer matches its' : 'edits no longer match their'} chart`),
        element('p', {}, 'The chart data was regenerated and the text the edit replaced has changed. The build leaves these out and reports them. Edit the figure text again, or remove the entry from the overrides file.'),
        ...page.stale.map(s => element('p', { class: 'sub' }, `${s.spec} · ${s.path.join('.')}: “${s.text}” (was “${s.original}”, now “${s.current ?? 'missing'}”)`))));
      return shell('Copycat / change review', `${edits} ${edits === 1 ? 'change' : 'changes'}`, page.name, list,
        element('div', { class: 'foot' }, message ? element('div', { class: failed ? 'notice error' : 'notice', role: failed ? 'alert' : 'status' }, message, detail ? element('pre', {}, detail) : null) : null,
          element('p', { class: 'sub' }, page.sandbox ? 'Saves update the bundled source copy. Publish your own content through its release flow.'
            : page.publish?.enabled ? 'Save writes to the source repository. Once saved, Publish shows what will ship and puts it live.'
            : page.checkAfterSave ? 'Save writes to the source file, then runs its checks. Publish through your usual release flow.'
            : page.features?.build ? 'Save writes to the source repository, then rebuilds the page. Publish through your usual release flow.' : 'Save writes to the source repository. Publish through your usual release flow.'),
          button(busy ? 'Saving…' : page.sandbox ? 'Save to sandbox source' : 'Save to source', save, { class: 'primary', ...(!edits || busy || publishing ? { disabled: '' } : {}) }),
          button('Export changes', exportChanges, { class: 'quiet', ...(!edits ? { disabled: '' } : {}) })), 'Review changes');
    }
    // Before and after of a source hunk, with the changed words marked.
    function wordDiff(before, after) {
      const a = before.split(/(\s+)/), b = after.split(/(\s+)/);
      const marked = [[], []];
      if (a.length * b.length <= 250_000 && before && after) {
        const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
        for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
          table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
        let i = 0, j = 0;
        while (i < a.length || j < b.length) {
          if (i < a.length && j < b.length && a[i] === b[j]) { marked[0].push(a[i]); marked[1].push(b[j]); i++; j++; }
          else if (j < b.length && (i >= a.length || table[i][j + 1] >= table[i + 1][j])) { marked[1].push(element('mark', {}, b[j])); j++; }
          else { marked[0].push(element('mark', {}, a[i])); i++; }
        }
      } else { marked[0] = [before]; marked[1] = [after]; }
      return [before ? element('div', { class: 'before' }, element('span', { class: 'label' }, 'BEFORE'), ...marked[0]) : null,
        after ? element('div', { class: 'after' }, element('span', { class: 'label' }, 'AFTER'), ...marked[1]) : null];
    }
    // A title edit and the figure's text alternative (read by screen readers).
    function altEditor(b) {
      const want = JSON.stringify([...b.node.path.slice(0, -1), 'alt']);
      const alt = page.nodes.find(n => n.hidden && n.file === b.node.file && JSON.stringify(n.path) === want);
      if (!alt) return element('p', { class: 'sub' }, 'This figure’s text alternative is its title, so it follows the edit.');
      if (normalize(alt.text).includes(normalize(b.before)) && !hiddenEdits.has(alt.id))
        return element('p', { class: 'sub' }, 'The figure’s text alternative repeats its title; the build carries this edit into it.');
      const area = element('textarea', { rows: '3', 'aria-label': 'Figure text alternative' });
      area.value = hiddenEdits.get(alt.id) ?? alt.text;
      area.addEventListener('input', () => {
        if (normalize(area.value) && area.value !== alt.text) hiddenEdits.set(alt.id, area.value); else hiddenEdits.delete(alt.id);
        persist();
        const title = root.querySelector('.panel h2');
        if (title) title.textContent = `${editCount()} ${editCount() === 1 ? 'change' : 'changes'}`;
      });
      return element('div', {}, element('span', { class: 'label' }, 'TEXT ALTERNATIVE · read aloud in place of the chart; check it still fits the new title'), area);
    }
    function revert(b) {
      if (busy) return;
      if (b.insert) { b.createdElement.remove(); bindings = bindings.filter(n => n !== b); }
      else setText(b, b.before, b.beforeRuns);
      message = ''; persist(); render();
    }
    function revertHunk(file, hunk) {
      if (busy) return;
      const text = M.joinDiff(M.diffLines(bases[file].text, sourceDrafts[file]), new Set([hunk]));
      setSource(file, text);
      if (modal?.file === file) { modal.text = text; renderModal(); }
      persist(); render();
    }
    function undo() { if (liveState?.undo.length && !changed().length) { liveUndo(); return; } const b = changed().sort((a, c) => c.editedAt - a.editedAt)[0]; if (b) revert(b); }
    function exportChanges() { download('copycat-changes.json', draft()); }
    // The saved page as a PDF, printed by the editor's server so it has none of the editor in it.
    let pdfBusy = false;
    async function exportPdf() {
      if (pdfBusy) return;
      pdfBusy = true; message = ''; failed = false; render();
      try {
        const made = await bridge.call('pdf');
        const bytes = Uint8Array.from(atob(made.data), c => c.charCodeAt(0));
        const link = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        element('a', { href: link, download: made.name }).click();
        setTimeout(() => URL.revokeObjectURL(link), 1000);
        message = `PDF made${made.pages ? `: ${made.pages} page${made.pages === 1 ? '' : 's'}` : ''}.`;
      } catch (error) { message = error.message; failed = true; }
      pdfBusy = false; render();
    }
    async function save() {
      if (busy || publishing) return;
      if (changed().some(b => !normalize(b.span.textContent))) { message = 'An edit is empty. Add text or revert it before saving.'; failed = true; render(); return; }
      busy = true; message = ''; failed = false; detail = ''; render();
      clearTimeout(draftTimer);
      let request = pageDraft();
      try {
        await draftQueue;
        if (shared.on) { await sharedReady(); request = pageDraft(); }
        await bridge.setDraft(withCarried(request));
        const result = await bridge.save(request);
        expand(result.page);
        await bridge.setDraft(carriedCount() ? withCarried({ url: page.url, files: {}, changes: [], updatedAt: new Date().toISOString() }) : null);
        const count = result.count;
        const summary = `${count} ${count === 1 ? 'change' : 'changes'} saved to ${page.sandbox ? 'sandbox source' : 'source'}.`;
        if (result.build && !result.build.ok) {
          message = page.checkAfterSave ? `${summary} The checks that run after a save reported problems (below). Your edits are saved in the source.`
            : `${summary} The page rebuild failed, so the page still shows the previous version. Your edits are saved in the source.`;
          detail = result.build.output || ''; failed = true;
        } else if (result.build?.ok && page.reloadAfterSave) {
          try { sessionStorage.setItem('copycat:notice', `${summary} The page was rebuilt.${result.page.publish?.unpublished ? ' Choose Publish to put it live.' : ''}`); } catch { /* the reload still shows the new page */ }
          window.removeEventListener('beforeunload', beforeUnload);
          location.reload();
          return;
        } else message = `${summary} ${result.build?.ok ? (page.checkAfterSave ? 'Its checks passed.' : 'The page was rebuilt.') : result.page.publish?.enabled ? '' : 'Ready for the site’s release flow.'}${result.page.publish?.unpublished ? ' Choose Publish to put it live.' : ''}`.trim();
        // Saving gives source nodes new positions and identities; rebase every binding.
        for (const b of bindings) {
          const match = result.page.nodes.find(n => normalize(n.text) === normalize(b.span.textContent));
          b.beforeRuns = runsOf(b);
          b.before = b.span.textContent;
          if (match) { b.node = match; b.span.dataset.copycatId = match.id; delete b.insert; }
          else b.unmapped = true;
        }
        page = { ...result.page, sandbox: page.sandbox };
        sourceDrafts = {};
        hiddenEdits.clear();
        for (const key of Object.keys(bases)) delete bases[key];
        if (shared.on) { await sharedBase(request.sources?.[shared.file]); sharedSoon(); }
        panel = failed ? 'review' : null;
        for (const b of bindings.filter(b => b.unmapped && !b.createdElement)) b.span.replaceWith(document.createTextNode(b.span.textContent));
        bindings = bindings.filter(b => !b.unmapped);
      } catch (error) { message = `${error.message} Your draft is kept on this browser.`; failed = true; }
      busy = false; render();
    }

    // ------------------------------------------------------------ JSX text: bold, italic, new paragraphs
    // For React/TSX pages. The server says which text can take formatting (`canFormat`) and
    // beside which elements a paragraph can be added (`insertion`); the positions are its
    // parser's. Both are ordinary draft edits: listed in Review, kept in the draft, saved by Save.
    // The binding the selection is in, with its offsets in that binding's text, when it can be formatted.
    function formatTarget() {
      if (!F || !page || previewing || busy || restored) return null;
      const selection = document.getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
      const range = selection.getRangeAt(0);
      const b = bindings.find(b => b.span.contains(range.startContainer) && b.span.contains(range.endContainer));
      if (!b || !formats(b) || b.node.file in sourceDrafts || b.span.classList.contains('copycat-live')) return null;
      const offset = (node, at) => { const r = document.createRange(); r.setStart(b.span, 0); r.setEnd(node, at); return r.toString().length; };
      const start = offset(range.startContainer, range.startOffset), end = offset(range.endContainer, range.endOffset);
      return end > start ? { b, start, end } : null;
    }
    const selectIn = (span, start, end = start) => {
      const point = at => {
        const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
        let left = at, last = null;
        while (walker.nextNode()) { last = walker.currentNode; if (left <= last.length) return [last, left]; left -= last.length; }
        return last ? [last, last.length] : [span, 0];
      };
      const range = document.createRange();
      range.setStart(...point(start)); range.setEnd(...point(end));
      const selection = document.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    };
    function formatText(style) {
      const target = formatTarget();
      if (!target) return false;
      const { b, start, end } = target, text = b.span.textContent;
      try { setText(b, text, F.applyRange(text, runsOf(b) || undefined, start, end, style, true)); }
      catch (error) { message = error.message; failed = true; render(); return true; }
      selectIn(b.span, start, end);
      b.editedAt = Date.now(); message = ''; failed = false; persist(); render();
      return true;
    }
    // The page's own element a paragraph can be added beside: the <p> or heading the anchor's text is in.
    function paragraphTarget(anchor) {
      const target = anchor?.span.closest('p,h1,h2,h3,h4,h5,h6');
      return target && anchor.node.insertion?.tag === target.tagName.toLowerCase() ? target : null;
    }
    const boundary = (b, type) => b?.node.insertion ? `${b.node.file}:${b.node.insertion[type === 'insertBefore' ? 'start' : 'end']}` : null;
    const boundaryTaken = (anchor, type) => bindings.some(n => n.insert && boundary(bindings.find(a => a.node.id === n.insert.id), n.insert.type) === boundary(anchor, type));
    // Adds a paragraph beside its anchor: a draft edit (`change` from the draft or a key), or
    // one already saved in the source that the built page does not show yet (`saved`, its node).
    function addParagraph(change, saved) {
      const anchor = bindings.find(b => b.node.id === change.id && !b.insert), target = paragraphTarget(anchor);
      if (!target) throw new Error('This paragraph location no longer matches the page.');
      if (!saved && boundaryTaken(anchor, change.type)) throw new Error('A new paragraph is already waiting there. Save it first.');
      const id = saved?.id || change.draftId;
      const b = bind(saved || { id, file: anchor.node.file, text: '', kind: 'jsx', canFormat: true }, change.text, '', 'p');
      setText(b, change.text, change.runs);
      b.createdElement = element('p', { 'data-copycat-paragraph': id }, b.span);
      if (saved) { b.before = change.text; b.beforeRuns = runsOf(b); }
      else { b.before = ''; b.beforeRuns = null; b.insert = { id: change.id, type: change.type, draftId: id }; b.editedAt = Date.now(); }
      target[change.type === 'insertBefore' ? 'before' : 'after'](b.createdElement);
      bindings.push(b);
      return b;
    }
    // Enter at the very end of a paragraph or heading starts a new paragraph after it, and at
    // its very start one before it. Anywhere else Enter does nothing, as before.
    function enterParagraph(b) {
      if (previewing || busy || restored || b.insert || !b.node.insertion || b.node.file in sourceDrafts) return false;
      const target = paragraphTarget(b), selection = document.getSelection();
      if (!target || !selection?.isCollapsed || !selection.rangeCount || !b.span.contains(selection.anchorNode)) return false;
      const caret = selection.getRangeAt(0), rest = document.createRange(), lead = document.createRange();
      rest.setStart(caret.endContainer, caret.endOffset); rest.setEnd(target, target.childNodes.length);
      lead.setStart(target, 0); lead.setEnd(caret.startContainer, caret.startOffset);
      const type = !rest.toString().trim() ? 'insertAfter' : !lead.toString().trim() ? 'insertBefore' : null;
      if (!type) return false;
      try {
        const added = addParagraph({ id: b.node.id, type, text: '', draftId: `draft:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` });
        render(); added.span.focus();
      } catch (error) { message = error.message; failed = true; render(); }
      return true;
    }
    // A new paragraph left empty is not an edit: it goes when the caret leaves it.
    function dropEmptyParagraph(b) {
      if (!b.insert || normalize(b.span.textContent) || !bindings.includes(b)) return;
      b.createdElement.remove(); bindings = bindings.filter(n => n !== b);
      persist(); render();
    }
    // One editable run of page text. Used for the page's own text and for added paragraphs.
    function bind(node, initial, original, tag) {
      const span = element('span', { class: 'copycat-text', role: 'textbox', 'aria-label': `Edit ${tag} text`, 'data-copycat-id': node.id, spellcheck: 'true', tabindex: '0', contenteditable: PLAIN }, initial);
      const b = { node, span, before: initial, original, editedAt: 0, beforeRuns: null };
      span.addEventListener('beforeinput', event => {
        if (previewing || busy || restored || b.node.file in sourceDrafts) { event.preventDefault(); return; }
        if (event.inputType === 'insertParagraph' && enterParagraph(b)) event.preventDefault();
      });
      span.addEventListener('click', event => { if (!previewing) { event.preventDefault(); event.stopPropagation(); } });
      span.addEventListener('keydown', event => {
        if (previewing) return;
        if (event.key === 'Enter') { event.preventDefault(); enterParagraph(b); }
        if (event.key === 'Backspace' && b.insert && !b.span.textContent) { event.preventDefault(); const anchor = bindings.find(a => a.node.id === b.insert.id); dropEmptyParagraph(b); anchor?.span.focus(); }
      });
      span.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== span) dropEmptyParagraph(b); }, 0));
      span.addEventListener('input', () => { b.editedAt = Date.now(); message = ''; failed = false; persist(); render(); });
      wirePlain(span);
      return b;
    }

    // ------------------------------------------------------------ publish
    // Offered only when the server says this page has a release command and holds a save not
    // yet published. The browser sends the page and the revisions it shows, nothing else;
    // every other check is the server's (src/publish.js), and its words are shown as they come.
    const canPublish = () => typeof bridge.call === 'function' && !!page.publish?.enabled && !page.sandbox;
    function publishButton(edits) {
      if (!canPublish() || !(page.publish.unpublished || publishing || panel === 'publish' || page.publish.job?.status === 'interrupted')) return null;
      const why = edits ? 'Save your changes before publishing.' : busy ? 'Wait for the save to finish.' : restored ? 'Settle the recovered draft first.' : '';
      return button(publishing ? 'Publishing…' : 'Publish', openPublish, { class: 'publish', 'aria-expanded': String(panel === 'publish'),
        title: why || 'See what will ship, then publish the saved source', ...(why && !publishing ? { disabled: '' } : {}) });
    }
    async function openPublish() {
      if (panel === 'publish') { panel = null; render(); return; }
      panel = 'publish'; publishView = null; if (!publishing) { message = ''; failed = false; } render();
      await refreshPublish();
    }
    async function refreshPublish() {
      try { publishView = await bridge.call('publish-preview'); }
      catch (error) { publishView = { ready: false, reasons: [error.message], files: [], saves: [] }; }
      if (panel === 'publish') render();
    }
    function publishPanel(edits) {
      const v = publishView, list = element('div', { class: 'list' });
      const when = at => { try { return new Date(at).toLocaleString(); } catch { return at; } };
      if (!v) list.append(element('div', { class: 'empty' }, element('p', {}, 'Checking what will ship…')));
      else {
        const reasons = [...(edits ? ['This browser has changes that are not saved. Save them first.'] : []), ...v.reasons];
        if (reasons.length && !publishing) list.append(element('div', { class: 'notice error', role: 'alert' }, element('strong', {}, 'Not ready to publish'), ...reasons.map(r => element('p', {}, r))));
        list.append(element('section', { class: 'edit ship-saves' }, element('span', { class: 'label' }, 'SAVED SINCE THE LAST PUBLICATION'),
          ...(v.saves.length ? v.saves.map(s => element('p', {}, `${when(s.savedAt)} · ${s.count} ${s.count === 1 ? 'change' : 'changes'} · ${s.files.map(labelFor).join(', ')}`)) : [element('p', { class: 'sub' }, v.first ? 'This page has not been published from here before, so all of its source counts as new.'
            : v.outside ? `Nothing was saved here, but the source changed outside Copycat${v.changed?.length ? `: ${v.changed.join(', ')}` : ''}.` : 'Nothing.')])));
        list.append(element('section', { class: 'edit ship-files' }, element('span', { class: 'label' }, 'SOURCE THAT WILL SHIP'),
          ...v.files.map(f => element('p', {}, `${labelFor(f.file) === f.file ? f.file : `${labelFor(f.file)} · ${f.file}`} `, element('code', {}, f.revision)))));
        const facts = [v.artifact ? `Artifact status: ${v.artifact.status}${v.artifact.status === 'draft' && v.artifact.allowDraft ? ' (drafts are allowed for this page)' : ''}` : null,
          v.build ? `Last page build: ${v.build.ok ? 'passed' : 'failed'} · ${when(v.build.at)}` : null,
          v.checks ? `${v.checks} ${v.checks === 1 ? 'check runs' : 'checks run'} before the release` : null,
          `Release: ${v.label || 'the command set for this page on the editor server'}`].filter(Boolean);
        list.append(element('section', { class: 'edit ship-facts' }, element('span', { class: 'label' }, 'HOW'), ...facts.map(f => element('p', {}, f))));
        const job = page.publish.job;
        if (job) list.append(element('section', { class: 'edit ship-last' }, element('span', { class: 'label' }, 'LAST RELEASE'),
          element('p', {}, `${job.status} · ${when(job.finishedAt || job.startedAt)}`), element('p', { class: 'sub' }, `${job.message} Log on the editor server: ${job.log}`)));
      }
      return shell('Copycat / publish', publishing ? 'Publishing…' : 'Publish saved source', page.name, list,
        element('div', { class: 'foot' }, message ? element('div', { class: failed ? 'notice error' : 'notice', role: failed ? 'alert' : 'status' }, message) : null,
          element('p', { class: 'sub' }, 'Publishing runs the release command set for this page on the editor server, on the saved source listed above. It cannot be undone from here.'),
          button(publishing ? 'Publishing…' : 'Publish now', publish, { class: 'primary', ...(!v?.ready || publishing || edits || busy ? { disabled: '' } : {}) })), 'Publish');
    }
    function applyPublication(job) {
      page.publish.job = job;
      if (job.status === 'interrupted') page.publish.blocked = job.message;
      const was = publishing;
      publishing = job.status === 'running';
      failed = !['running', 'succeeded'].includes(job.status);
      message = job.message;
      clearTimeout(publishTimer);
      if (publishing) publishTimer = setTimeout(pollPublication, 1200);
      // Finished: ask the server again what is left to publish, rather than assume.
      else if (was) bridge.page().then(fresh => { page.publish = fresh.publish || page.publish; return panel === 'publish' ? refreshPublish() : render(); }).catch(() => {});
      render();
    }
    async function pollPublication() {
      try { applyPublication(await bridge.call('publish-status', { id: page.publish.job.id })); }
      catch (error) {
        // The release runs on the server whether or not this page can reach it: say so, and keep asking.
        message = `Could not read the release’s progress (${error.message}). It may still be running; checking again.`; failed = true; render();
        clearTimeout(publishTimer); publishTimer = setTimeout(pollPublication, 3000);
      }
    }
    async function publish() {
      if (busy || publishing || restored || editCount() || !canPublish() || !publishView?.ready) return;
      const previous = page.publish.job?.id;
      publishing = true; failed = false; message = 'Starting publication of saved source…'; render();
      try { applyPublication(await bridge.call('publish', { files: page.files })); }
      catch (error) {
        publishing = false; failed = true;
        message = `${error.message} Nothing was started from this page.`;
        // The request may have been taken although its answer was lost: look before saying more.
        try {
          const fresh = await bridge.page();
          if (fresh.publish?.job && (fresh.publish.job.status === 'running' || fresh.publish.job.id !== previous)) { page.publish = fresh.publish; applyPublication(fresh.publish.job); }
          else { page.publish = fresh.publish || page.publish; await refreshPublish(); }
        } catch { /* the first message stands */ }
        render();
      }
    }

    // ------------------------------------------------------------ comments
    async function loadComments() {
      if (!can('comments')) return;
      try { const result = await bridge.call('comments'); comments = result.comments; commentsError = ''; }
      catch (error) { commentsError = error.message; }
      render();
    }
    async function commentOp(data) {
      try { const result = await bridge.call('comment', data); comments = result.comments; commentsError = ''; return true; }
      catch (error) { commentsError = error.message; return false; }
      finally { render(); }
    }
    function commentsPanel() {
      const list = element('div', { class: 'list' });
      if (commentsError) list.append(element('div', { class: 'notice error', role: 'alert' }, commentsError));
      list.append(element('p', { class: 'sub' }, 'Select text on the page or in the Markdown view, then choose Comment. Comments are saved beside the source, where the agent and the team can read them.'));
      list.append(...commentTools());
      const ordered = [...comments].sort((a, c) => (a.status === 'resolved') - (c.status === 'resolved') || (a.createdAt < c.createdAt ? 1 : -1));
      if (!ordered.length) list.append(element('div', { class: 'empty' }, element('p', {}, 'No comments yet.')));
      for (const c of ordered) {
        const where = (liveState?.deck && deckWhere(c)) || (c.file ? `${labelFor(c.file)}${c.anchor?.line ? ` · line ${c.anchor.line}` : ''}` : 'Whole page');
        const state = { moved: 'source moved; anchor followed it', changed: 'text has changed since', detached: 'commented text is gone from the source', unplaced: 'not tied to an exact span', elsewhere: `on ${c.anchor?.page || 'another page'}` }[c.anchor?.state];
        list.append(element('section', { class: `comment${c.status === 'resolved' ? ' resolved' : ''}${activeComment === c.id ? ' active' : ''}`, 'data-comment': c.id },
          element('div', { class: 'meta' }, `${where}${c.status === 'resolved' ? ' · resolved' : ''}${state ? ` · ${state}` : ''}`),
          c.quote ? element('div', { class: 'quote' }, c.quote) : null,
          element('div', { class: 'text' }, c.text),
          ...commentThread(c),
          chat.turns.some(t => t.comment === c.id && (t.status === 'running' || t.status === 'queued')) ? element('div', { class: 'sub', role: 'status' }, '● The agent is working on this…') : null,
          commentReply(c),
          element('div', { class: 'row' },
            chat.live && c.status !== 'resolved' ? button('Ask agent', () => askAboutComment(c), { class: 'small', 'aria-label': `Hand comment to the agent: ${c.text.slice(0, 30)}`, ...(chat.turns.some(t => t.comment === c.id && (t.status === 'running' || t.status === 'queued')) ? { disabled: '' } : {}) }) : null,
            button('Show', () => c.anchor?.state === 'elsewhere' && c.anchor.page ? location.assign(c.anchor.page) : showComment(c), { class: 'small', 'aria-label': `Show comment ${c.text.slice(0, 30)}` }),
            canWork() && c.status !== 'resolved' ? button('Send as work', () => sendAsWork({ quote: c.quote || '', file: c.file || undefined, hint: c.text }), { class: 'small', 'aria-label': `Send comment as work: ${c.text.slice(0, 30)}` }) : null,
            c.status === 'resolved' ? button('Reopen', () => commentOp({ op: 'reopen', id: c.id }), { class: 'small' })
              : button('Resolve', () => commentOp({ op: 'resolve', id: c.id }), { class: 'small' }),
            button('Delete', () => { if (confirm('Delete this comment?')) commentOp({ op: 'delete', id: c.id }); }, { class: 'small quiet' }))));
      }
      return shell('Copycat / comments', `${comments.filter(c => c.status !== 'resolved').length} open`, page.name, list, null, 'Comments');
    }
    function openComposer(target) {
      composer = { text: '', ...target };
      root.querySelector('.composer')?.remove();
      const area = element('textarea', { rows: '4', 'aria-label': 'Comment text', placeholder: 'What should change here?' });
      const note = element('p', { class: 'sub', role: 'status' });
      const hand = chat.live ? element('input', { type: 'checkbox', id: 'cc-hand', ...(chat.handOff !== false ? { checked: '' } : {}), onChange: event => { chat.handOff = event.target.checked; } }) : null;
      const handRow = hand ? element('label', { class: 'sub', for: 'cc-hand' }, hand, ' Have the agent act on this now') : null;
      const box = element('div', { class: 'composer', role: 'dialog', 'aria-label': 'Add a comment' },
        element('span', { class: 'eyebrow' }, composer.origin === 'source' ? 'Comment on Markdown' : 'Comment'),
        composer.quote ? element('div', { class: 'quote' }, composer.quote) : null,
        element('p', { class: 'sub' }, composer.file ? labelFor(composer.file) : 'Whole page'),
        area, note, handRow,
        element('div', { class: 'row' },
          button('Save comment', async () => {
            if (!area.value.trim()) { note.textContent = 'Write the comment first.'; return; }
            const { text, ...rest } = composer;
            const before = new Set(comments.map(c => c.id));
            if (await commentOp({ op: 'add', ...rest, text: area.value })) {
              box.remove(); composer = null; if (!modal) { panel = 'comments'; render(); }
              // With a live agent a comment is a request: it starts on it now unless told not to.
              const added = comments.find(c => !before.has(c.id));
              if (added && chat.live && hand?.checked) askAboutComment(added);
            }
            else note.textContent = commentsError;
          }, { class: 'primary' }),
          button('Cancel', () => { box.remove(); composer = null; }, { class: 'quiet' })));
      root.append(box);
      area.focus();
    }
    function scopeOf(file) {
      const s = info(file)?.scope || page.nodes.find(n => n.file === file)?.scope || page.selector;
      return { scope: s, exclude: info(file)?.exclude || page.nodes.find(n => n.file === file)?.exclude };
    }
    // Map rendered text (whitespace-collapsed) to DOM positions inside an element.
    function textIndex(element, exclude) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const map = [];
      let text = '', space = false;
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement;
        if (!parent || parent.closest('script,style,copycat-editor')) continue;
        if (exclude) { const ex = parent.closest(exclude); if (ex && ex !== element && element.contains(ex)) continue; }
        const value = node.textContent;
        for (let i = 0; i < value.length; i++) {
          if (/\s/.test(value[i])) { space = text.length > 0; continue; }
          if (space) { text += ' '; map.push([node, i]); space = false; }
          text += value[i]; map.push([node, i]);
        }
        space = space || /\s$/.test(value);
      }
      return { text, map };
    }
    function findRange(c) {
      if (!c.quote) return null;
      const { scope, exclude } = scopeOf(c.file);
      const quote = normalize(c.quote);
      for (const el of document.querySelectorAll(scope)) {
        const index = textIndex(el, exclude);
        const at = index.text.indexOf(quote);
        if (at < 0) continue;
        const range = document.createRange();
        const [startNode, startOffset] = index.map[at];
        const [endNode, endOffset] = index.map[at + quote.length - 1];
        range.setStart(startNode, startOffset);
        range.setEnd(endNode, endOffset + 1);
        return range;
      }
      return null;
    }
    let highlightTimer, pinFrame;
    const pins = [];
    function scheduleHighlights() { clearTimeout(highlightTimer); highlightTimer = setTimeout(highlights, 60); }
    function highlights() {
      pins.splice(0).forEach(p => p.el.remove());
      const supported = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';
      const open = comments.filter(c => c.status !== 'resolved');
      const ranges = [];
      let number = 0;
      for (const c of open) {
        const range = findRange(c);
        number++;
        if (!range || deckHidden(range)) continue;
        ranges.push({ c, range });
        const pin = button(String(number), () => { activeComment = c.id; panel = 'comments'; render(); root.querySelector(`[data-comment="${c.id}"]`)?.scrollIntoView({ block: 'center' }); },
          { class: 'pin', 'aria-label': `Comment ${number}: ${c.text.slice(0, 60)}` });
        pins.push({ el: pin, range });
        root.append(pin);
      }
      if (supported) {
        CSS.highlights.set('copycat-comment', new Highlight(...ranges.filter(r => r.c.id !== activeComment).map(r => r.range)));
        CSS.highlights.set('copycat-comment-active', new Highlight(...ranges.filter(r => r.c.id === activeComment).map(r => r.range)));
      }
      placePins();
    }
    function placePins() {
      for (const pin of pins) {
        const rects = pin.range.getClientRects();
        const rect = rects[rects.length - 1];
        const visible = rect && rect.bottom > 0 && rect.top < innerHeight && !previewing;
        pin.el.style.display = visible ? '' : 'none';
        if (visible) { pin.el.style.left = `${Math.min(innerWidth - 24, rect.right + 2)}px`; pin.el.style.top = `${rect.top - 12}px`; }
      }
    }
    const onScroll = () => { cancelAnimationFrame(pinFrame); pinFrame = requestAnimationFrame(() => { placePins(); if (selectionChip) placeChip(); placeMarker(); }); };
    function showComment(c) {
      activeComment = c.id;
      if (liveState?.deck) deckShowComment(c);
      const range = findRange(c);
      if (range) {
        const rect = range.getBoundingClientRect();
        window.scrollTo({ top: scrollY + rect.top - innerHeight / 3, behavior: 'smooth' });
      } else if (c.file && can('sourceView') && info(c.file)?.sourceView) openSource(c.file, c.anchor?.start);
      render();
    }
    // A floating Comment button for a text selection on the page.
    let selectionChip = null, selectionTarget = null, selectionTimer;
    function sourceAt(node) {
      let best = null;
      const scopes = new Map();
      for (const s of page.sources || []) scopes.set(s.file, { scope: s.scope, exclude: s.exclude });
      for (const n of page.nodes) if (!scopes.has(n.file)) scopes.set(n.file, { scope: n.scope, exclude: n.exclude });
      for (const [file, { scope, exclude }] of scopes) {
        for (const el of document.querySelectorAll(scope)) {
          if (!el.contains(node)) continue;
          const parent = node.nodeType === 1 ? node : node.parentElement;
          const ex = exclude && parent?.closest(exclude);
          if (ex && ex !== el && el.contains(ex)) continue;
          if (!best || best.el.contains(el)) best = { file, el, exclude };
        }
      }
      return best;
    }
    function onSelection() {
      clearTimeout(selectionTimer);
      selectionTimer = setTimeout(() => {
        const selection = document.getSelection();
        const scope = page && document.querySelector(page.selector);
        const jsx = formatTarget();
        const valid = (can('comments') || chat.open || liveState || jsx) && !modal && selection && !selection.isCollapsed && scope && scope.contains(selection.anchorNode) && scope.contains(selection.focusNode) && normalize(selection.toString());
        if (!valid) { if (selectionChip) { selectionChip.remove(); selectionChip = null; } return; }
        const range = selection.getRangeAt(0);
        const at = sourceAt(range.startContainer);
        const before = at ? (() => { const r = document.createRange(); r.setStart(at.el, 0); r.setEnd(range.startContainer, range.startOffset); return r.toString().slice(-80); })() : '';
        const after = at ? (() => { const r = document.createRange(); r.setStart(range.endContainer, range.endOffset); r.setEnd(at.el, at.el.childNodes.length); return r.toString().slice(0, 80); })() : '';
        selectionTarget = deckFocus({ quote: normalize(selection.toString()).slice(0, 2000), file: at?.file || null, before, after, origin: 'page', range: range.cloneRange() });
        if (chat.open && at?.file && info(at.file)?.sourceView) { chat.focus = { quote: selectionTarget.quote, file: at.file }; renderChat(); }
        const formatting = !!liveState && !previewing && liveState.scope.contains(range.commonAncestorContainer);
        if (!can('comments') && !formatting && !jsx && !canWork()) return;
        const hold = { onPointerdown: event => event.preventDefault() };
        const work = () => { const { range: _, ...target } = selectionTarget; selectionChip?.remove(); selectionChip = null; sendAsWork(target); };
        const workButton = canWork() ? button('Send as work', work, { class: 'fmt', title: 'Send this to be worked on elsewhere', 'aria-label': 'Send the selected text as work', ...hold }) : null;
        const comment = () => {
          const { range: _, ...target } = selectionTarget;
          selectionChip?.remove(); selectionChip = null;
          openComposer(target);
        };
        const kind = `${formatting ? 'live' : jsx ? 'jsx' : 'comment'}${workButton ? '+work' : ''}`;
        if (selectionChip && selectionChip.dataset.kind !== kind) { selectionChip.remove(); selectionChip = null; }
        if (!selectionChip) selectionChip = formatting && liveState.deck ? deckChip(hold, comment) : jsx && !formatting
          ? element('div', { class: 'chip chips', role: 'toolbar', 'aria-label': 'Format the selected text' },
              button('B', () => formatText('bold'), { class: 'fmt', style: 'font-weight:700', title: 'Bold (Ctrl+B)', 'aria-label': 'Bold', ...hold }),
              button('I', () => formatText('italic'), { class: 'fmt', style: 'font-style:italic;font-family:Georgia,serif', title: 'Italic (Ctrl+I)', 'aria-label': 'Italic', ...hold }),
              button('Plain', () => formatText('plain'), { class: 'fmt', title: 'Clear bold and italic', 'aria-label': 'Clear formatting', ...hold }),
              can('comments') ? button('Comment', comment, { class: 'fmt', 'aria-label': 'Comment on selected text', ...hold }) : null, workButton)
          : formatting
          ? element('div', { class: 'chip chips', role: 'toolbar', 'aria-label': 'Format the selected text' },
              button('B', () => liveFormat('strong'), { class: 'fmt', style: 'font-weight:700', title: 'Bold (Ctrl+B)', 'aria-label': 'Bold', ...hold }),
              button('I', () => liveFormat('em'), { class: 'fmt', style: 'font-style:italic;font-family:Georgia,serif', title: 'Italic (Ctrl+I)', 'aria-label': 'Italic', ...hold }),
              button('Link', () => liveFormat('a'), { class: 'fmt', title: 'Link (Ctrl+K)', 'aria-label': 'Link', ...hold }),
              sourceOptions(liveState.file).footnotes ? button('Footnote', liveFootnote, { class: 'fmt', title: 'Footnote at the end of the selection (Ctrl+Alt+F)', 'aria-label': 'Footnote', ...hold }) : null,
              element('span', { class: 'sep' }),
              button('H2', () => liveBlockType('h2'), { class: 'fmt', title: 'Heading (Ctrl+Alt+2)', 'aria-label': 'Heading', ...hold }),
              button('H3', () => liveBlockType('h3'), { class: 'fmt', title: 'Subheading (Ctrl+Alt+3)', 'aria-label': 'Subheading', ...hold }),
              button('•', () => liveBlockType('li'), { class: 'fmt', title: 'List item (Ctrl+Shift+8)', 'aria-label': 'List item', ...hold }),
              button('❝', () => liveBlockType('quote'), { class: 'fmt', title: 'Quote (Ctrl+Shift+9)', 'aria-label': 'Quote', ...hold }),
              element('span', { class: 'sep' }),
              hasChat() ? button('Ask', () => { const target = blockOf(selectionTarget.range.startContainer); if (!target) return; const quote = selectionTarget.quote; markerBlock = target; selectionChip?.remove(); selectionChip = null; openNote(quote); }, { class: 'fmt', title: 'Ask the agent about the selected words', 'aria-label': 'Ask the agent about the selection', ...hold }) : null,
              hasChat() ? routineControl(hold) : null,
              can('comments') ? button('Comment', comment, { class: 'fmt', 'aria-label': 'Comment on selected text', ...hold }) : null, workButton)
          : workButton ? element('div', { class: 'chip chips', role: 'toolbar', 'aria-label': 'The selected text' },
              can('comments') ? button('Comment', comment, { class: 'fmt', 'aria-label': 'Comment on selected text', ...hold }) : null, workButton)
          : button('Comment', comment, { class: 'chip', 'aria-label': 'Comment on selected text', ...hold });
        selectionChip.dataset.kind = kind;
        root.append(selectionChip);
        placeChip();
      }, 180);
    }
    function placeChip() {
      const rect = selectionTarget?.range.getBoundingClientRect();
      if (!rect || !selectionChip) return;
      if (mobileChip()) return;
      const below = matchMedia('(pointer: coarse)').matches;
      const width = selectionChip.offsetWidth || 90;
      selectionChip.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, rect.left + rect.width / 2 - width / 2))}px`;
      selectionChip.style.top = `${below ? Math.min(innerHeight - 50, rect.bottom + 34) : Math.max(8, rect.top - 44)}px`;
    }

    // ------------------------------------------------------------ source view
    function setSource(file, text) {
      if (text === bases[file].text) { delete sourceDrafts[file]; return; }
      if (!(file in sourceDrafts)) for (const b of bindings.filter(b => b.node.file === file && !b.insert)) setText(b, b.before, b.beforeRuns);
      sourceDrafts[file] = text;
    }
    function currentText(file) { return sourceDrafts[file] ?? withSpans(file, bases[file].text); }
    function sectionInView() {
      const focused = bindings.find(b => b.span === document.activeElement || b.span.contains(document.getSelection()?.anchorNode));
      if (focused && info(focused.node.file)?.sourceView) return { file: focused.node.file, offset: focused.node.start };
      const views = (page.sources || []).filter(s => s.sourceView);
      let best = null;
      for (const s of views) for (const el of document.querySelectorAll(s.scope)) {
        const rect = el.getBoundingClientRect();
        if (rect.top < innerHeight * 0.45 && rect.bottom > innerHeight * 0.2 && (!best || best.rect.top < rect.top)) best = { file: s.file, rect };
      }
      return { file: best?.file || views[0]?.file };
    }
    async function openSource(file, offset) {
      if (!M) return;
      if (info(file)?.kind === 'html') { openStepper(); return; }   // an HTML source has no Markdown view: its changes are walked on the page
      const target = file ? { file, offset } : sectionInView();
      if (!target.file) return;
      try { await base(target.file); }
      catch (error) { message = error.message; failed = true; render(); return; }
      modal = { file: target.file, text: currentText(target.file), tab: 'rendered', offset: target.offset };
      panel = null;
      render();
      renderModal(true);
    }
    function closeSource() { root.querySelector('.modal')?.remove(); modal = null; render(); }
    function modalChanged(text) {
      modal.text = text;
      const spans = withSpans(modal.file, bases[modal.file].text);
      if (text === spans && !(modal.file in sourceDrafts)) { /* still only inline edits */ }
      else setSource(modal.file, text);
      persist();
      updateModalFoot();
      render();
    }
    function renderModal(first = false) {
      root.querySelector('.modal')?.remove();
      if (!modal) return;
      const file = modal.file;
      const meta = info(file) || {};
      const locked = bases[file].locked || meta.locked;
      const views = (page.sources || []).filter(s => s.sourceView);
      const select = element('select', { 'aria-label': 'Choose a section', onChange: async event => { const next = event.target.value; try { await base(next); } catch (error) { message = error.message; return; } modal = { file: next, text: currentText(next), tab: modal.tab }; renderModal(true); } },
        ...views.map(s => element('option', { value: s.file, ...(s.file === file ? { selected: '' } : {}) }, s.label)));
      const area = element('textarea', { 'aria-label': `Markdown source of ${meta.label || file}`, spellcheck: 'true', ...(locked ? { readonly: '' } : {}) });
      area.value = modal.text;
      let typing;
      area.addEventListener('input', () => { clearTimeout(typing); modalChanged(area.value); typing = setTimeout(() => { if (!rendered.contains(root.activeElement)) fillPreview(); }, 280); });
      const rendered = element('div', { class: 'rendered', 'aria-label': `Rendered view of ${meta.label || file}` });
      const tabs = element('div', { class: 'tabs', role: 'tablist' },
        button('Rendered', () => { modal.tab = 'rendered'; showTab(); }, { class: 'small', role: 'tab' }),
        button('Markdown', () => { modal.tab = 'markdown'; showTab(); }, { class: 'small', role: 'tab' }));
      const renderedPane = element('section', { class: 'pane' }, element('div', { class: 'pane-title' }, 'As rendered · click text to edit'), rendered);
      const markdownPane = element('section', { class: 'pane markdown' }, element('div', { class: 'pane-title' }, 'Markdown · structure, headings, figures, order'), area, fileComments(file));
      function showTab() {
        const phone = matchMedia('(max-width: 700px)').matches;
        renderedPane.hidden = phone && modal.tab !== 'rendered';
        markdownPane.hidden = phone && modal.tab !== 'markdown';
        tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.textContent.toLowerCase() === modal.tab)));
      }
      const box = element('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Source view' },
        element('div', { class: 'modal-head' }, element('span', { class: 'mark' }, 'cc.'), select,
          meta.status ? element('span', { class: `badge ${meta.status === 'locked' ? 'locked' : meta.status === 'in review' ? 'review' : ''}` }, meta.status) : null,
          element('span', { class: 'grow' }), tabs,
          can('comments') ? button('Comment', () => commentFromModal(area), { class: 'small', 'aria-label': 'Comment on the selected text in this view', onPointerdown: event => event.preventDefault() }) : null,
          button('Done', closeSource, { class: 'primary small' })),
        element('div', { class: 'panes' }, renderedPane, markdownPane),
        element('div', { class: 'modal-foot' }, element('span', { class: 'sub grow', role: 'status' }), button('Review changes', () => { closeSource(); panel = 'review'; render(); }, { class: 'small' })));
      root.append(box);
      modal.area = area; modal.rendered = rendered; modal.box = box;
      fillPreview();
      showTab();
      updateModalFoot();
      window.addEventListener('resize', showTab, { once: true });
      if (first && Number.isInteger(modal.offset)) {
        area.setSelectionRange(modal.offset, modal.offset);
        const before = modal.text.slice(0, modal.offset).split('\n').length;
        area.scrollTop = Math.max(0, (before - 4) * 20.8);
        rendered.querySelector(`[data-start="${modal.offset}"]`)?.scrollIntoView({ block: 'center' });
      }
      if (locked) box.querySelector('.modal-foot .sub').textContent = 'This section is locked. Reopen it in Chapters to edit.';
    }
    function updateModalFoot() {
      const foot = modal?.box?.querySelector('.modal-foot .sub');
      if (!foot || bases[modal.file].locked) return;
      const count = modal.file in sourceDrafts ? hunks(modal.file, sourceDrafts[modal.file]).length : changed().filter(b => b.node.file === modal.file).length;
      foot.textContent = count ? `${count} unsaved ${count === 1 ? 'change' : 'changes'} in this section · they join the same draft as edits on the page` : 'No unsaved changes in this section.';
    }
    function fileComments(file) {
      const list = comments.filter(c => c.file === file && c.status !== 'resolved');
      if (!list.length) return null;
      return element('div', { class: 'file-comments', 'aria-label': 'Open comments in this section' },
        ...list.map(c => element('div', {}, button(`${c.anchor?.line ? `Line ${c.anchor.line}` : 'Comment'}: ${c.text.slice(0, 80)}`, () => {
          if (Number.isInteger(c.anchor?.start) && modal.text === bases[file].text) { modal.area.focus(); modal.area.setSelectionRange(c.anchor.start, c.anchor.end); }
          else { const at = modal.text.indexOf(c.sourceQuote || c.quote || '\0'); if (at >= 0) { modal.area.focus(); modal.area.setSelectionRange(at, at + (c.sourceQuote || c.quote).length); } }
        }, { class: 'quiet small' }))));
    }
    function commentFromModal(area) {
      const file = modal.file;
      if (root.activeElement === area && area.selectionEnd > area.selectionStart) {
        const chosen = modal.text.slice(area.selectionStart, area.selectionEnd);
        let start = area.selectionStart;
        if (modal.text !== bases[file].text) {
          start = bases[file].text.indexOf(chosen);
          if (start < 0 || bases[file].text.indexOf(chosen, start + 1) >= 0) { modal.box.querySelector('.modal-foot .sub').textContent = 'That text has unsaved edits. Comment on saved text, or save first.'; return; }
        }
        openComposer({ file, start, end: start + chosen.length, revision: bases[file].revision, quote: normalize(chosen).slice(0, 2000), origin: 'source' });
        return;
      }
      const selection = root.getSelection ? root.getSelection() : document.getSelection();
      const quote = normalize(selection?.toString() || '');
      if (!quote) { modal.box.querySelector('.modal-foot .sub').textContent = 'Select text in either view, then choose Comment.'; return; }
      openComposer({ file, quote: quote.slice(0, 2000), origin: 'source' });
    }
    // The rendered pane: the current draft Markdown drawn with the page's own styles.
    function fillPreview() {
      const target = modal.rendered;
      const file = modal.file;
      const locked = bases[file].locked;
      target.replaceChildren();
      for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style:not(#copycat-page-style)')) {
        if (sheet.closest('copycat-editor')) continue;
        target.append(sheet.cloneNode(true));
      }
      const outer = element('main', { class: page.previewClass || '' });
      const inner = element('div', { class: info(file)?.previewClass || '' });
      outer.append(inner);
      target.append(outer);
      const { blocks } = M.parse(modal.text, sourceOptions(file));
      let list = null;
      const figureTitle = name => page.nodes.find(n => n.kind === 'figure' && n.file.endsWith(`/${name}.json`) && n.path?.length === 1 && n.path[0] === 'title')?.text
        || page.nodes.find(n => n.kind === 'figure' && n.file.endsWith(`/${name}.json`) && n.path?.at(-1) === 'title')?.text;
      const runSpan = (run, block) => {
        if (run.footnote) return element('sup', {}, `[^${run.label}]`);
        const editable = !locked && !block.unsafe && !run.locked && !run.image && run.editable !== false && normalize(run.text);
        const span = element('span', editable ? { class: 'cc-run', contenteditable: PLAIN, spellcheck: 'true', 'data-start': run.start, 'data-end': run.end, 'data-kind': run.kind || 'markdown' } : {}, run.text);
        if (editable) wireRun(span);
        let node = span;
        for (const mark of [...run.marks].reverse()) {
          const tag = mark === 'a' ? 'a' : mark;
          const wrap = element(tag, mark === 'a' ? { href: run.href, onClick: event => event.preventDefault() } : {});
          wrap.append(node); node = wrap;
        }
        return node;
      };
      const runs = (block, runs = block.runs) => runs.map(run => run.image ? element('span', { class: 'cc-directive' }, `[image: ${run.alt || run.src}]`) : runSpan(run, block));
      for (const block of blocks) {
        if (block.type !== 'li') list = null;
        if (block.type === 'front') inner.append(element('p', { class: 'article-dek' }, runs(block)));
        else if (block.type === 'title') inner.append(element('h1', { class: 'article-title' }, runs(block)));
        else if (block.type === 'heading') inner.append(element(`h${block.level}`, {}, runs(block)));
        else if (block.type === 'paragraph') inner.append(element('p', {}, runs(block)));
        else if (block.type === 'quote') inner.append(element('blockquote', {}, element('p', {}, runs(block))));
        else if (block.type === 'li') {
          if (!list || list.tagName.toLowerCase() !== block.list) { list = element(block.list); inner.append(list); }
          list.append(element('li', {}, runs(block)));
        } else if (block.type === 'table') {
          inner.append(element('div', { class: 'article-table' }, element('table', {}, ...block.rows.map(row => element('tr', {}, ...row.map(cell => element(cell.header ? 'th' : 'td', {}, runs(block, cell.runs))))))));
        } else if (block.type === 'figure') {
          inner.append(element('div', { class: 'cc-figure' }, element('strong', {}, `Figure · ${block.name}`), figureTitle(block.name) ? element('div', {}, figureTitle(block.name)) : null,
            element('div', { class: 'sub' }, 'Drawn from its data spec. Edit its words on the page; move or remove it here.')));
        } else if (block.type === 'directive' && block.html) inner.append(island(block, locked));
        else if (block.type === 'directive') inner.append(element('div', { class: 'cc-directive' }, `::: ${block.name} block`));
        else if (block.type === 'code') inner.append(element('pre', {}, element('code', {}, modal.text.slice(block.start, block.end))));
        else if (block.type === 'hr') inner.append(element('hr'));
        else if (block.type === 'footnote') inner.append(element('p', {}, element('sup', {}, `[^${block.label}] `), runs(block)));
      }
    }
    function island(block, locked) {
      let html = '';
      let last = 0;
      const local = block.runs.map((run, i) => ({ ...run, i }));
      for (const run of local) {
        const at = run.start - block.innerStart;
        const end = run.end - block.innerStart;
        html += block.html.slice(last, at) + (run.editable === false ? run.raw : `<span class="cc-run" data-run="${run.i}">${run.raw}</span>`);
        last = end;
      }
      html += block.html.slice(last);
      const doc = new DOMParser().parseFromString(`<!doctype html><body><div>${html}</div>`, 'text/html');
      doc.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style').forEach(n => n.remove());
      for (const node of doc.querySelectorAll('*')) for (const attr of [...node.attributes]) {
        if (/^on/i.test(attr.name) || /^\s*javascript:/i.test(attr.value)) node.removeAttribute(attr.name);
      }
      const container = document.importNode(doc.body.firstChild, true);
      for (const span of container.querySelectorAll('[data-run]')) {
        const run = local[Number(span.dataset.run)];
        span.removeAttribute('data-run');
        if (locked) { span.className = ''; continue; }
        Object.assign(span.dataset, { start: run.start, end: run.end, kind: 'html' });
        span.contentEditable = PLAIN;
        wireRun(span);
      }
      container.querySelectorAll('details').forEach(d => { d.open = true; });
      return container;
    }
    function wireRun(span) {
      wirePlain(span);
      span.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); });
      span.addEventListener('click', event => event.preventDefault());
      span.addEventListener('input', () => {
        const start = Number(span.dataset.start), end = Number(span.dataset.end);
        const kind = span.dataset.kind;
        const value = kind === 'html' ? M.escapeHtml(span.textContent) : span.textContent.replace(/\n/g, ' ');
        const text = modal.text.slice(0, start) + value + modal.text.slice(end);
        const delta = value.length - (end - start);
        span.dataset.end = String(start + value.length);
        for (const other of modal.rendered.querySelectorAll('.cc-run')) {
          if (other !== span && Number(other.dataset.start) >= end) {
            other.dataset.start = String(Number(other.dataset.start) + delta);
            other.dataset.end = String(Number(other.dataset.end) + delta);
          }
        }
        const scroll = modal.area.scrollTop;
        modal.area.value = text;
        modal.area.scrollTop = scroll;
        modalChanged(text);
      });
      span.addEventListener('blur', () => setTimeout(() => { if (modal && !modal.rendered.contains(root.activeElement)) fillPreviewKeepingScroll(); }, 0));
    }
    function fillPreviewKeepingScroll() { const top = modal.rendered.scrollTop; fillPreview(); modal.rendered.scrollTop = top; }

    // ------------------------------------------------------------ agent
    function agentFiles() {
      const views = (page.sources || []).filter(s => s.sourceView && !s.locked);
      if (agent.about === 'page') return views.map(s => s.file);
      if (agent.about === 'selection' && selectionTarget?.file) return [selectionTarget.file];
      const here = sectionInView().file;
      return here ? [here] : views.slice(0, 1).map(s => s.file);
    }
    async function askAgent() {
      agent.error = ''; agent.result = null;
      const files = agentFiles();
      const drafts = {};
      for (const file of files) {
        try { await base(file); } catch (error) { agent.error = error.message; render(); return; }
        const text = currentText(file);
        if (text !== bases[file].text) drafts[file] = text;
      }
      const selection = agent.about === 'selection' && selectionTarget ? { quote: selectionTarget.quote, file: selectionTarget.file } : undefined;
      try {
        const job = await bridge.call('agent', { prompt: agent.prompt, files, drafts, selection, includeComments: agent.includeComments });
        agent.job = job.id; agent.started = Date.now(); agent.files = files;
        render();
        pollAgent();
      } catch (error) { agent.error = error.message; render(); }
    }
    async function pollAgent() {
      if (!agent.job) return;
      try {
        const job = await bridge.call('agent-result', { id: agent.job });
        if (job.status === 'running') { setTimeout(pollAgent, 2000); if (panel === 'agent') { const s = root.querySelector('.agent-wait'); if (s) s.textContent = `Working on it… ${Math.round((Date.now() - agent.started) / 1000)} s`; } return; }
        agent.job = null;
        if (job.status === 'failed') { agent.error = job.error; render(); return; }
        agent.result = job;
        applyProposals(job);
      } catch (error) { agent.job = null; agent.error = error.message; }
      render();
    }
    function applyProposals(job) {
      for (const edit of job.edits) {
        if (!edit.ok) continue;
        if (!bases[edit.file]) { edit.applied = false; edit.problem = 'That section is not loaded.'; continue; }
        const text = currentText(edit.file);
        const at = text.indexOf(edit.find);
        if (at < 0 || text.indexOf(edit.find, at + 1) >= 0) { edit.applied = false; edit.problem = 'The draft changed; the text to replace is no longer unique.'; continue; }
        setSource(edit.file, text.slice(0, at) + edit.replace + text.slice(at + edit.find.length));
        edit.applied = true;
      }
      persist();
    }
    function agentPanel() {
      const list = element('div', { class: 'list' });
      const area = element('textarea', { rows: '4', 'aria-label': 'Request for the agent', placeholder: 'Tighten this section · Check this number · Apply my comments in this chapter' });
      area.value = agent.prompt;
      area.addEventListener('input', () => { agent.prompt = area.value; });
      const about = element('select', { 'aria-label': 'What the request is about', onChange: event => { agent.about = event.target.value; } },
        element('option', { value: 'section' }, 'The section in view'),
        element('option', { value: 'selection', ...(selectionTarget?.file ? {} : { disabled: '' }) }, selectionTarget?.file ? `The selection: “${selectionTarget.quote.slice(0, 40)}…”` : 'The selection (select text first)'),
        element('option', { value: 'page' }, 'The whole page'));
      about.value = agent.about;
      const include = element('input', { type: 'checkbox', id: 'cc-agent-comments', ...(agent.includeComments ? { checked: '' } : {}), onChange: event => { agent.includeComments = event.target.checked; } });
      list.append(element('p', { class: 'sub' }, 'The agent reads the source of this page and its open comments. It cannot change files: its edits arrive as a draft you review change by change.'),
        area, element('div', { class: 'row' }, about), element('label', { class: 'sub', for: 'cc-agent-comments' }, include, ' Include open comments'),
        element('div', { class: 'row' }, button(agent.job ? 'Working…' : 'Ask the agent', askAgent, { class: 'primary', ...(agent.job ? { disabled: '' } : {}) })));
      if (agent.job) list.append(element('p', { class: 'sub agent-wait', role: 'status' }, 'Working on it…'));
      if (agent.error) list.append(element('div', { class: 'notice error', role: 'alert' }, agent.error));
      if (agent.result) {
        const applied = agent.result.edits.filter(e => e.applied).length;
        list.append(element('h3', {}, 'Answer'), element('div', { class: 'agent-out' }, agent.result.summary));
        if (agent.result.edits.length) list.append(element('h3', {}, `${applied} of ${agent.result.edits.length} proposed ${agent.result.edits.length === 1 ? 'edit' : 'edits'} added to your draft`));
        for (const edit of agent.result.edits) list.append(element('div', { class: `proposal${edit.applied ? '' : ' bad'}` },
          element('div', { class: 'meta' }, `${labelFor(edit.file || '')}${edit.applied ? '' : ` · not added: ${edit.problem || 'invalid'}`}`),
          edit.reason ? element('div', {}, edit.reason) : null));
        if (applied) list.append(button('Review these changes', () => { panel = 'review'; render(); }, { class: 'primary' }));
      }
      return shell('Copycat / agent', 'Ask the agent', page.name, list, null, 'Agent');
    }

    // ------------------------------------------------------------ chat
    // The shared Toucan chat panel. It is bundled separately (web/chat.js) and handed in
    // by the host as bridge.chat, so this file stays dependency-free; without it the
    // Agent panel above is used. A reply's proposals are applied one by one: a change
    // inside a single run of text is made on the page itself, anything else through the
    // file's source draft. Either way it is a draft edit like any other, to review and save.
    const chat = { open: false, turns: [], routines: [], profile: null, profiles: [], live: false, mode: 'fast', undone: [], loading: false, sending: false, notice: '', composer: '', applied: {}, dismissed: {}, focus: null, timer: null, view: null, mount: null,
      feed: null, feedState: '', feedOff: false, sent: [], replies: 0, waiting: 0, epoch: 0, revs: new Map(), shown: new Map() };
    const hasChat = () => can('agent') && typeof bridge.chat?.mount === 'function';
    const runningTurn = () => chat.turns.find(t => t.status === 'running' || t.status === 'queued');
    const chatKey = () => `copycat:chat:${page.draftScope || location.pathname}`;
    function keepChat() {
      try { localStorage.setItem(chatKey(), JSON.stringify({ open: chat.open, applied: chat.applied, dismissed: chat.dismissed, composer: chat.composer, autoFrom: chat.autoFrom })); } catch { /* storage blocked */ }
    }
    function restoreChat() {
      if (!hasChat()) return;
      try { const kept = JSON.parse(localStorage.getItem(chatKey()) || 'null'); if (kept) Object.assign(chat, { applied: kept.applied || {}, dismissed: kept.dismissed || {}, composer: kept.composer || '', open: !!kept.open, autoFrom: kept.autoFrom }); } catch { /* none */ }
      if (!chat.autoFrom) { chat.autoFrom = new Date().toISOString(); keepChat(); }
      // Even with the panel closed, learn whether the agent is live and pick up its edits.
      loadChat();
    }
    function chatFiles() {
      // A selection or marker says where to look; it does not narrow what may change.
      const views = (page.sources || []).filter(s => s.sourceView && !s.locked);
      if (views.length <= 3) return views.map(s => s.file);
      if (chat.focus?.file) return [chat.focus.file];
      const here = sectionInView().file;
      return here ? [here] : views.slice(0, 1).map(s => s.file);
    }
    const count = (text, find) => find ? text.split(find).length - 1 : 0;
    // The one run of page text a proposal falls inside, when it can be made in place.
    function inlineTarget(p) {
      if (!M || p.file in sourceDrafts || !bases[p.file] || /[\n*_`[\]<>|\\]/.test(p.replace)) return null;
      const hits = bindings.filter(b => b.node.file === p.file && Number.isInteger(b.node.start) && !['html', 'title', 'front'].includes(b.node.kind)
        && b.span.isConnected && count(b.span.textContent, p.find) === 1);
      if (hits.length !== 1) return null;
      const after = hits[0].span.textContent.replace(p.find, () => p.replace);
      return /^\s*([-+#>]|\d+[.)])\s/.test(after) || !after.trim() ? null : hits[0];
    }
    // An agent's edit to a field (kind "field": a title or a date in the page's settings, a
    // figure's text) lands on that field's own text on the page, as typing there would.
    const fieldBinding = p => bindings.find(b => b.node.id === p.field && b.span.isConnected) || null;
    const fieldShows = (p, value) => { const b = fieldBinding(p); return !!b && normalize(b.span.textContent) === normalize(value); };
    function proposalState(turn, p) {
      if (chat.applied[`${turn.id}:${p.key}`]) return { state: 'applied' };
      if (!p.ok) return { state: 'invalid' };
      if (p.kind === 'field') return { state: fieldShows(p, p.find) ? 'ready' : 'stale' };
      if (!bases[p.file]) return { state: 'stale' };
      return { state: count(currentText(p.file), p.find) === 1 ? 'ready' : 'stale' };
    }
    // Puts one proposal into the draft. On a live page the caret stays where the owner
    // is typing, moved along if the change lands before it.
    function applyProposal(turn, p) {
      if (p.kind === 'field') {
        const b = fieldBinding(p);
        if (b) { setText(b, p.replace, null); b.editedAt = Date.now(); chat.applied[`${turn.id}:${p.key}`] = true; markChanges(); }
        return;
      }
      const target = inlineTarget(p);
      if (target) {
        // In formatted text, each styled phrase that is still there keeps its formatting.
        const was = target.span.textContent, now = was.replace(p.find, () => p.replace), runs = runsOf(target);
        setText(target, now, runs ? F.retainRuns(was, now, runs) : null); target.editedAt = Date.now();
      }
      else {
        const text = currentText(p.file), at = text.indexOf(p.find);
        const L = liveState?.file === p.file ? liveState : null;
        let caret = null;
        if (L) {
          const selection = document.getSelection(), span = (selection?.anchorNode?.nodeType === 1 ? selection.anchorNode : selection?.anchorNode?.parentElement)?.closest?.('.copycat-live');
          if (span && L.scope.contains(span) && !span.dataset.pending && selection.isCollapsed && span === document.activeElement) {
            caret = Number(span.dataset.start) + offsetIn(span, selection.anchorNode, selection.anchorOffset);
            if (at + p.find.length <= caret) caret += p.replace.length - p.find.length; else if (at < caret) caret = at + p.replace.length;
          }
          liveUndoPoint(text, 'agent'); L.pending = null;
        }
        setSource(p.file, text.slice(0, at) + p.replace + text.slice(at + p.find.length));
        if (L) { drawLive(caret ?? undefined); flash(p.replace); }
      }
      chat.applied[`${turn.id}:${p.key}`] = true;
      markChanges();
    }
    // Marks the blocks an agent just changed, briefly.
    function flash(replaced) {
      if (!liveState) return;
      if (liveState.deck) replaced = replaced.replace(/<[^>]*>/g, '\n');
      const words = replaced.split('\n').map(line => line.replace(/^\s*(?:[-*+]|\d+[.)]|#{1,6}|>)\s+/, '').replace(/[*_`]|\[|\]\([^)]*\)/g, '').trim()).filter(line => line.length > 2);
      for (const block of liveState.scope.querySelectorAll(BLOCKS)) {
        const text = normalize(block.textContent);
        if (!words.some(w => text.includes(normalize(w).slice(0, 60)))) continue;
        block.classList.add('copycat-agent-edit');
        setTimeout(() => block.classList.remove('copycat-agent-edit'), 6000);
      }
    }
    function applyChat(turnId, key) {
      const turn = chat.turns.find(t => t.id === turnId);
      if (!turn || busy || restored) return;
      for (const p of turn.proposals || []) {
        const id = `${turn.id}:${p.key}`;
        if ((key && p.key !== key) || chat.dismissed[id] || proposalState(turn, p).state !== 'ready') continue;
        applyProposal(turn, p);
      }
      message = ''; persist(); keepChat(); render();
    }
    // The agent's edits join the draft as they arrive, where they are easier to judge than
    // in a chat card; the owner undoes what they do not want, and reviews before saving.
    function applyAgentEdits() {
      if (busy || restored) return;
      sharedFates();
      if (composing()) return;   // a redraw would break the word being composed; applied when it ends (wireMobile)
      let made = 0;
      for (const turn of chat.turns) for (const p of turn.proposals || []) {
        const id = `${turn.id}:${p.key}`;
        // Only requests made since this browser began applying edits by default: an older
        // suggestion the owner left alone stays a card.
        if (p.kind === 'field' && p.ok && !chat.applied[id] && !chat.dismissed[id] && turn.startedAt >= chat.autoFrom) {
          if (fieldShows(p, p.find)) { applyProposal(turn, p); made++; } else if (fieldShows(p, p.replace)) chat.applied[id] = true;
          continue;
        }
        if (!p.ok || chat.applied[id] || chat.dismissed[id] || !bases[p.file] || !(turn.startedAt >= chat.autoFrom)) continue;
        const text = currentText(p.file);
        if (sharedElsewhere(turn, p)) { if (p.replace && count(text, p.replace) >= 1) chat.applied[id] = true; continue; }
        if (count(text, p.find) === 1) { applyProposal(turn, p); made++; }
        // Already in this draft (a reload, or the same edit made by hand).
        else if (!count(text, p.find) && p.replace && count(text, p.replace) >= 1) chat.applied[id] = true;
      }
      if (made) syncDraft(true);
      if (made) { message = `The agent made ${made === 1 ? 'a change' : `${made} changes`}. ${made === 1 ? 'It is' : 'They are'} in your draft to review.`; failed = false; persist(); keepChat(); render(); }
    }
    function undoProposal(turnId, key) {
      const turn = chat.turns.find(t => t.id === turnId), p = turn?.proposals?.find(p => p.key === key);
      if (!p || busy || restored || (p.kind !== 'field' && !bases[p.file])) return;
      const id = `${turnId}:${key}`;
      if (p.kind === 'field') {
        if (!fieldShows(p, p.replace)) { chat.notice = 'That field has changed since the agent wrote it. Change it on the page, or revert it in Review.'; renderChat(); return; }
        const b = fieldBinding(p); setText(b, p.find, null); b.editedAt = Date.now(); markChanges();
        delete chat.applied[id]; chat.dismissed[id] = true; chat.notice = '';
        chat.undone.push({ find: p.find.slice(0, 600), replace: p.replace.slice(0, 600) }); chat.undone = chat.undone.slice(-20);
        message = ''; persist(); keepChat(); render();
        return;
      }
      if (!p.replace || count(currentText(p.file), p.replace) !== 1) { chat.notice = 'That text has changed since the agent wrote it. Change it on the page, or revert it in Review.'; renderChat(); return; }
      applyProposal(turn, { ...p, find: p.replace, replace: p.find });
      delete chat.applied[id]; chat.dismissed[id] = true; chat.notice = '';
      chat.undone.push({ find: p.find.slice(0, 600), replace: p.replace.slice(0, 600) }); chat.undone = chat.undone.slice(-20);
      message = ''; persist(); keepChat(); render();
    }
    // Everything one request changed, taken back in reverse order.
    function undoTurn(turnId) {
      const turn = chat.turns.find(t => t.id === turnId);
      for (const p of [...(turn?.proposals || [])].reverse()) if (chat.applied[`${turnId}:${p.key}`]) undoProposal(turnId, p.key);
    }
    function showProposal(turnId, key) {
      const p = chat.turns.find(t => t.id === turnId)?.proposals?.find(p => p.key === key);
      if (!p) return;
      const needle = chat.applied[`${turnId}:${key}`] ? p.replace : p.find;
      const b = bindings.find(b => b.node.file === p.file && b.span.isConnected && needle && b.span.textContent.includes(needle));
      const liveSpan = !b && liveState?.file === p.file && needle ? liveSpans().find(s => s.closest(BLOCKS)?.textContent.includes(needle.replace(/[*_]/g, '').trim().slice(0, 60))) : null;
      if (liveSpan) { liveSpan.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash(needle); }
      else if (b) { b.span.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (b.span.isContentEditable) b.span.focus({ preventScroll: true }); }
      else if (can('sourceView') && info(p.file)?.sourceView) { const at = bases[p.file] ? currentText(p.file).indexOf(needle) : -1; openSource(p.file, at < 0 ? undefined : at); }
    }
    const activeTurn = () => chat.turns.find(t => t.status === 'running' || t.status === 'queued');
    async function takeHistory(history) {
      chat.turns = history.turns; chat.epoch++; chat.routines = history.routines || []; chat.live = !!history.live;
      if ('profile' in history) chat.profile = history.profile || null;
      if (Array.isArray(history.profiles)) chat.profiles = history.profiles;
      for (const file of new Set(chat.turns.flatMap(t => (t.proposals || []).map(p => p.file)))) if (info(file)?.sourceView) await base(file).catch(() => {});
      chat.sending = !!activeTurn();
      applyAgentEdits();
    }
    const repliesMade = () => chat.turns.reduce((n, t) => n + (t.replied?.length || 0), 0);
    async function loadChat() {
      chat.loading = true; chat.notice = ''; renderChat();
      try { await takeHistory(await bridge.call('chat')); chat.replies = repliesMade(); syncDraft(true); followChat(); pollChat(); }
      catch (error) { chat.notice = `Could not load the conversation: ${error.message}`; }
      chat.loading = false; renderChat();
    }
    // Asking for the whole conversation every 900 ms while a request is active: what every
    // host did before the stream, and still the way wherever there is no stream (the
    // browser extension, an older host) or it cannot be opened. Never both at once.
    function pollChat() {
      clearTimeout(chat.timer);
      if (!activeTurn() || (chat.feed && chat.feedState !== 'waiting')) return;
      chat.timer = setTimeout(async () => {
        // A stream that dropped and is already being taken up again needs no poll: one is made
        // only when it has been down for this long.
        if (chat.feed && chat.feedState !== 'waiting') return;
        try { await takeHistory(await bridge.call('chat')); chat.notice = ''; }
        catch (error) { chat.notice = error.message; }
        chatSettled(!chat.sending);
        pollChat();
      }, chat.live ? 900 : 1500);
    }
    // After the conversation changed, by either road: the agent's reply on a comment is shown
    // there too, and the whole editor is drawn again (`all`) when requests began or ended;
    // otherwise only the panel and the bar's status line are.
    function chatSettled(all) {
      const replies = repliesMade();
      if (can('comments') && replies !== chat.replies) loadComments();
      chat.replies = replies;
      // The agent has stopped to ask something: the bar says so, and with the chat closed a note says where to answer.
      const waiting = waitingAsks();
      if (waiting > chat.waiting && !chat.open) { message = 'The agent is waiting for you. Open Chat to answer it.'; failed = false; }
      if (waiting !== chat.waiting) { chat.waiting = waiting; all = true; }
      if (all) render(); else { renderChat(); renderBarStatus(); }
    }
    // Questions the agent is waiting on (a request to do one thing its sandbox does not allow).
    const waitingAsks = () => chat.turns.reduce((n, t) => n + (t.status === 'running' ? (t.asks || []).filter(a => a.status === 'pending').length : 0), 0);
    // ---- the conversation as a stream
    // Where the bridge offers it (bridge.chatStream: pages served by Copycat's own server,
    // web/host.js), the conversation is followed as a stream of events instead: the server
    // sends each change as it happens, and a connection that drops is taken up again from
    // the last event applied, so nothing is missed and nothing arrives twice. The client is
    // the shared package's (@lyra-forge/leyline/stream-client), bundled into web/chat.js; this
    // file only says what to do with a change. chat.feedState: 'connecting', 'open',
    // 'waiting' (the connection failed and is being retried: poll meanwhile), 'paused'.
    function followChat() {
      if (chat.feed || chat.feedOff || typeof bridge.chatStream !== 'function') return;
      let opened = false, failures = 0;
      chat.feedState = 'connecting';
      const feed = chat.feed = bridge.chatStream({
        onChange: (conversation, event) => { if (chat.feed === feed) chatChanged(conversation, event); },
        onStatus: (status, detail) => {
          if (chat.feed !== feed) return;
          chat.feedState = status;
          if (status === 'open') { opened = true; failures = 0; clearTimeout(chat.timer); }
          if (status !== 'waiting') return;
          // No stream to be had here (an older server, a proxy that will not pass one, a session
          // that has ended): stop asking for it. The polling above carries on, and says why if it fails too.
          const refused = [401, 403, 404, 405].includes(detail?.error?.status);
          if (refused || (!opened && ++failures >= 3)) { chat.feedOff = true; unfollowChat(); }
          // The server no longer knows this page's key: it restarted. Said now, not at the next thing the owner tries.
          if (detail?.error?.status === 401) { chat.notice = 'This editing session has ended (the editor restarted). Reload the page; your draft is kept.'; renderChat(); }
          pollChat();
        } });
      // A hidden page holds no connection (a phone in a pocket, a tab in the background; a
      // browser also allows only a few connections to one server across all its tabs).
      if (document.hidden) feed.pause();
    }
    function unfollowChat() { const feed = chat.feed; chat.feed = null; chat.feedState = ''; feed?.close(); }
    // Coming back to the page takes the stream up where it stopped, at once.
    function chatVisibility(event) {
      if (!chat.feed) return;
      if (document.hidden || event?.type === 'pagehide') chat.feed.pause(); else chat.feed.resume();
    }
    const chatOnline = () => chat.feed?.reconnect();
    // One change from the stream. `conversation` is the client's own copy, already up to
    // date; `event` is what changed it, or null when the whole copy was replaced.
    let settling = false, unsettled = false;
    function chatChanged(conversation, event) {
      // The reply growing, or an activity line: only that request's own view is told (the panel
      // is not drawn again, however long the conversation), and the bar's status line follows.
      if ((event?.type === 'turn.text' || event?.type === 'turn.activity') && chat.sending) {
        const turn = conversation.turns.findLast(t => t.id === event.turnId);
        if (turn && chat.turns.includes(turn)) { chat.view?.live?.(turn.id, { rev: turnRev(turn), preview: turn.preview, activities: turn.activities }); renderBarStatus(); return; }
      }
      if (event?.turnId) chat.revs.set(event.turnId, (chat.revs.get(event.turnId) || 0) + 1); else chat.epoch++;
      // A request this page has just sent is shown from the reply to the send, and stays until the stream has it.
      chat.sent = chat.sent.filter(turn => !conversation.turns.some(t => t.id === turn.id));
      chat.turns = [...conversation.turns, ...chat.sent];
      unsettled = true;
      if (settling) return;
      settling = true;
      // Several events can arrive in one piece of the stream, one straight after another. The
      // flag is put down in the same breath as the last look at `unsettled` (not a moment
      // later, in a promise's callback), or an event arriving in between would wait for ever.
      (async () => {
        try {
          while (unsettled) {
            unsettled = false;
            const was = chat.sending;
            for (const file of new Set(chat.turns.flatMap(t => (t.proposals || []).map(p => p.file)))) if (!bases[file] && info(file)?.sourceView) await base(file).catch(() => {});
            chat.sending = !!activeTurn();
            applyAgentEdits();
            chatSettled(was !== chat.sending);
          }
        } finally { settling = false; }
      })();
    }
    // The live agent reads the draft as it is on this page, not the saved file.
    let syncTimer = null, synced = '';
    function syncDraft(now = false) {
      if (!chat.live || !hasChat()) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        const texts = {};
        for (const s of (page.sources || []).filter(s => s.sourceView && !s.locked)) if (bases[s.file] && !sharedOwns(s.file)) texts[s.file] = currentText(s.file);
        // What became of each recent agent edit here, so the agent is not left believing in one that did not stay.
        const seen = {};
        for (const turn of chat.turns.slice(-12)) for (const p of turn.proposals || []) {
          const id = `${turn.id}:${p.key}`;
          if (chat.applied[id]) seen[id] = 'applied';
          else if (chat.dismissed[id]) seen[id] = 'undone';
          else if (p.ok && bases[p.file] && turn.startedAt >= chat.autoFrom && count(currentText(p.file), p.find) !== 1) seen[id] = 'stale';
        }
        const body = JSON.stringify([texts, seen]);
        if (body === synced || (JSON.stringify(texts) === '{}' && !shared.on)) return;
        synced = body;
        bridge.call('chat-sync', { texts, seen }).catch(() => { synced = ''; });
      }, now ? 0 : 500);
    }
    // The request the live agent is working on in the conversation's main lane, which a message
    // from the composer is added to (steering) unless the owner sends it as a request of its own.
    const steerable = () => chat.live ? chat.turns.find(t => t.live && t.status === 'running' && t.lane === 'main') : undefined;
    async function sendChat(text, extra = {}) {
      if (chat.sending && !chat.live) return false;
      chat.sending = true; chat.notice = ''; renderChat();
      try {
        const files = chatFiles(), drafts = {};
        for (const file of files) { await base(file); const now = currentText(file); if (now !== bases[file].text || chat.live) drafts[file] = now; }
        // The request is named before it is sent: the stream can show the whole of it, reply and all,
        // before the send has answered, and it must be known as this browser's own by then.
        const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
        if (shared.on) sharedAsked(requestId);
        const into = extra.steer && !text.trim().startsWith('/') ? steerable() : undefined;
        const answer = await bridge.call('chat-send', { message: text, requestId, ...(into ? { steer: into.id } : {}), files, drafts, selection: deckFocus(extra.selection || chat.focus || undefined), includeComments: true, mode: chat.mode, ...(chat.undone.length ? { undone: chat.undone } : {}), ...(extra.comment ? { comment: extra.comment } : {}), ...(extra.attachments?.length ? { attachments: extra.attachments } : {}) });
        // Added to the running request: there is no new request, and the addition is shown on the one it joined.
        // (When that request had just ended, the server made the message a request of its own, as below.)
        if (answer.steered) {
          const joined = chat.turns.find(t => t.id === answer.turn?.id);
          if (joined && !chat.feed) { joined.steers = answer.turn.steers; chat.epoch++; }
          chat.sending = !!activeTurn(); if (!extra.keepComposer) chat.composer = ''; if (chat.focus?.marker) chat.focus = null; keepChat(); render(); return true;
        }
        const turn = answer;
        chat.undone = [];
        if (shared.on) sharedAsked(turn.id);
        if (!chat.turns.some(t => t.id === turn.id)) { chat.turns.push(turn); if (chat.feed) chat.sent.push(turn); }
        // (An older server does not keep the request's name: its edits are looked at again now that its id is known.)
        else if (!turn.requestId) applyAgentEdits();
        if (!extra.keepComposer) chat.composer = ''; if (chat.focus?.marker) chat.focus = null; keepChat(); pollChat();
      } catch (error) { chat.sending = !!activeTurn(); if (!extra.keepComposer) chat.composer = chat.composer || text; chat.notice = `${error.message}${extra.keepComposer ? '' : ' Your request is kept below.'}`; renderChat(); return false; }
      render(); return true;
    }
    async function openChat() { if (!chat.open) { chat.open = true; keepChat(); render(); await loadChat(); } }
    // A routine from the bank, by its slash name: Proofread is /proofread.
    async function runRoutine(name) {
      if ((chat.sending && !chat.live) || busy || restored) return false;
      await openChat();
      const focus = chat.focus; chat.focus = null;
      const sent = await sendChat(name.startsWith('/') ? name : `/${name}`, { keepComposer: true });
      if (!sent) chat.focus = focus;
      return sent;
    }
    // Hands one comment to the live agent: it does the work and replies on the comment.
    async function askAboutComment(c) {
      if (!chat.live || busy || restored) return;
      await openChat();
      const short = c.text.length > 140 ? `${c.text.slice(0, 140)}…` : c.text;
      await sendChat(`Comment: ${short}`, { comment: c.id, keepComposer: true, selection: c.quote && c.quote.length > 3 && c.file ? { quote: c.quote, file: c.file } : undefined });
    }
    function renderBarStatus() {
      if (strip.view) return renderStrip();
      const small = root.querySelector('.bar .context small');
      if (small && chat.sending) small.lastChild.textContent = agentLine();
    }
    const agentLine = () => { if (waitingAsks()) return 'Agent is waiting for you'; const turn = chat.turns.find(t => t.status === 'running'), last = turn?.activities?.filter(a => a.title).at(-1); return turn ? `Agent: ${turn.preview ? 'writing its reply' : (last?.title || 'thinking').toLowerCase()}…` : 'Agent: waiting its turn…'; };
    // Which version of a turn the panel has: it changes when the turn does (an event of the
    // stream names its turn; a whole conversation taken at once changes them all).
    const turnRev = turn => `${chat.epoch}.${chat.revs.get(turn.id) || 0}`;
    // A turn as the panel is given it: with what has become of each proposal in this draft.
    // The same object is handed over until the turn or one of those fates changes, which is
    // how the panel knows to leave the rest of a long conversation alone.
    function shownTurn(turn) {
      const proposals = (turn.proposals || []).filter(p => !chat.dismissed[`${turn.id}:${p.key}`]).map(p => ({ ...p, ...proposalState(turn, p), label: p.reason || labelFor(p.file || '') }));
      const rev = turnRev(turn), mark = `${rev}|${proposals.map(p => `${p.key}:${p.state}:${p.label}`).join('|')}`, had = chat.shown.get(turn.id);
      if (had?.mark === mark && had.turn === turn) return had.value;
      const value = { ...turn, proposals, rev };
      chat.shown.set(turn.id, { mark, turn, value });
      return value;
    }
    function toggleChat() {
      chat.open = !chat.open; if (chat.open && panel === 'agent') panel = null;
      keepChat(); render();
      if (chat.open) loadChat().then(() => { if (!touch()) chat.mount?.shadowRoot?.querySelector('textarea')?.focus(); });
      else renderChat();
    }
    // The page and the editor's own bar move out from under a docked panel.
    function chatLayout({ dock, width = 0, height = 0, narrow } = {}) {
      const right = chat.open && !narrow && dock === 'right' ? width + 16 : 0, left = chat.open && !narrow && dock === 'left' ? width + 16 : 0;
      const bottom = chat.open && (narrow || dock === 'bottom') ? height + 16 : 0;
      for (const [name, value] of [['--cc-chat-left', left], ['--cc-chat-right', right], ['--cc-chat-bottom', bottom]]) {
        host.style.setProperty(name, `${value}px`); document.documentElement.style.setProperty(name, `${value}px`);
      }
      document.documentElement.classList.toggle('copycat-chat', !!(left || right || bottom));
      mobileChat(arguments[0]);
    }
    function renderChat() {
      if (!chat.open || !page || !hasChat()) {
        if (chat.view) { chat.view.unmount(); chat.mount.remove(); chat.view = null; chat.mount = null; chatLayout(); }
        return;
      }
      const stop = async id => { const turn = id ? chat.turns.find(t => t.id === id) : runningTurn(); if (!turn) return; try { await bridge.call('chat-stop', { turn: turn.id }); } catch (error) { chat.notice = error.message; renderChat(); } };
      // A panel that is opened anew is given every turn afresh, and turns that have gone are forgotten.
      if (!chat.view || chat.shown.size > chat.turns.length + 50) chat.shown.clear();
      const props = {
        title: page.name, draft: chat.composer, busy: chat.sending, loading: chat.loading, notice: chat.notice, disabled: busy || restored, edits: editCount(),
        focus: chat.focus ? { label: labelFor(chat.focus.file), quote: chat.focus.quote, marker: !!chat.focus.marker } : null,
        scope: chatFiles().length === 1 && (page.sources || []).filter(s => s.sourceView).length > 1 ? labelFor(chatFiles()[0]) : 'the whole page',
        live: chat.live, mode: chat.mode, onMode: mode => { chat.mode = mode; renderChat(); }, routines: chat.routines, inStrip: !!stripKit(),
        profile: chat.profile, profiles: chat.profiles,
        onSelectProfile: async ref => {
          try { chat.notice = ''; const res = await bridge.call('chat-profile', { profile: ref }); chat.profile = res.profile || null; if (Array.isArray(res.profiles)) chat.profiles = res.profiles; renderChat(); }
          catch (error) { chat.notice = error.message; renderChat(); }
        },
        onRunRoutine: runRoutine,
        onSaveRoutine: async (name, parts) => { const result = await bridge.call('chat-routine-save', { name, title: parts.title, description: parts.description, prompt: parts.code }); chat.routines = result.routines; renderChat(); return result; },
        onRemoveRoutine: async name => { const result = await bridge.call('chat-routine-remove', { name }); chat.routines = result.routines; renderChat(); return result; },
        turns: chat.turns.map(shownTurn),
        onLayout: chatLayout, onClose: toggleChat, onClearFocus: () => { chat.focus = null; renderChat(); },
        onDraftChange: value => { chat.composer = value; keepChat(); },
        // From the composer a message joins the request being worked on; "Send as a new request" starts one beside it.
        onSend: (value, attachments) => { chat.composer = value; return sendChat(value, { steer: true, attachments }); }, onStop: stop,
        onSendNew: (value, attachments) => { chat.composer = value; return sendChat(value, { attachments }); }, steering: !!steerable(),
        onNew: async () => { try { await takeHistory(await bridge.call('chat-reset')); chat.sent = []; chat.applied = {}; chat.dismissed = {}; chat.notice = ''; keepChat(); } catch (error) { chat.notice = error.message; } renderChat(); },
        onProofread: () => runRoutine('proofread'), onApply: applyChat, onUndo: undoProposal, onUndoAll: undoTurn, onShow: showProposal, onReview: () => { if (!openStepper()) { panel = 'review'; render(); } },
        onDismiss: (turnId, key) => { chat.dismissed[`${turnId}:${key}`] = true; keepChat(); renderChat(); },
        // The owner's answer to a question the agent is waiting on: 'accept' (that one thing, once) or 'decline'.
        onAnswer: async (turnId, ask, decision) => { try { await bridge.call('chat-answer', { turn: turnId, ask, decision }); chat.notice = ''; } catch (error) { chat.notice = error.message; renderChat(); } },
      };
      if (!chat.view) {
        chat.mount = element('copycat-chat', { style: 'position:fixed;inset:8px;z-index:2147483640;pointer-events:none;display:block' });
        document.documentElement.append(chat.mount); chat.view = bridge.chat.mount(chat.mount, props);
      } else chat.view.update(props);
    }

    // ------------------------------------------------------------ paper
    // For a page meant for print ("paper": { size, margin in inches, target pages }), an
    // estimate of how many sheets the draft fills: the page's own content laid out off
    // screen at the sheet's width with its print styles applied. It is an estimate; page
    // breaks and the browser's print engine can move it a little.
    let paperPages = null, paperTimer = null;
    function measurePaper(soon = true) {
      if (!page?.paper || liveState?.deck) return;
      clearTimeout(paperTimer);
      paperTimer = setTimeout(() => {
        const inch = 96, [w, h] = page.paper.size === 'a4' ? [8.27, 11.69] : [8.5, 11], margin = page.paper.margin;
        let screen = '', print = '';
        for (const sheet of document.styleSheets) {
          if (sheet.ownerNode?.id === 'copycat-page-style' || sheet.ownerNode?.closest?.('copycat-editor, copycat-chat')) continue;
          let rules; try { rules = sheet.cssRules; } catch { continue; }
          for (const rule of rules) {
            if (rule instanceof CSSMediaRule) { if (/\bprint\b/.test(rule.conditionText)) for (const r of rule.cssRules) print += r.cssText + '\n'; else if (!/\bscreen\b/.test(rule.conditionText)) screen += rule.cssText + '\n'; }
            else if (!(rule instanceof CSSPageRule)) screen += rule.cssText + '\n';
          }
        }
        const region = document.querySelector(page.selector);
        if (!region) return;
        const frame = element('iframe', { 'aria-hidden': 'true', tabindex: '-1', style: `position:fixed;left:-10000px;top:0;width:${w * inch}px;height:${h * inch}px;border:0;visibility:hidden` });
        document.documentElement.append(frame);
        try {
          const doc = frame.contentDocument;
          doc.open(); doc.write(`<!doctype html><html><head><style>${screen.replace(/<\/style/gi, '')}\n${print.replace(/<\/style/gi, '')}\nhtml,body{margin:0!important;padding:0!important}body{width:${(w - 2 * margin) * inch}px!important}</style></head><body></body></html>`); doc.close();
          const copy = doc.importNode(region, true);
          copy.querySelectorAll('.copycat-text').forEach(span => span.replaceWith(doc.createTextNode(span.textContent)));
          doc.body.append(copy);
          const next = Math.round(doc.body.scrollHeight / ((h - 2 * margin) * inch) * 20) / 20;
          if (next !== paperPages) { paperPages = next; renderPaper(); }
        } catch { /* a page that will not lay out this way simply gets no estimate */ }
        frame.remove();
      }, soon ? 900 : 0);
    }
    const paperLine = () => paperPages === null ? '' : ` · about ${paperPages <= 1 ? '1 page' : `${paperPages.toFixed(paperPages % 1 ? 1 : 0)} pages`}${page.paper.target && paperPages > page.paper.target ? ` (over ${page.paper.target})` : ''}`;
    function renderPaper() {
      sharedBadge();
      if (strip.view) return;
      const small = root.querySelector('.bar .context small');
      if (!small) return;
      if (liveState?.deck) return deckPaper(small);
      small.querySelector('.paper')?.remove();
      if (paperPages !== null) small.append(element('span', { class: `paper${page.paper.target && paperPages > page.paper.target ? ' over' : ''}`, title: 'An estimate of the printed length of this draft' }, paperLine()));
    }

    // ------------------------------------------------------------ live page
    // For a source marked `live`, the page shows the draft Markdown itself, drawn here,
    // instead of the built HTML: every edit is an edit to the draft, so a new paragraph,
    // bold, italic, a link or an agent's structural change appears at once and the text
    // stays editable. Used only when this drawing reads the same as the built page.
    let liveState = null;
    const PREFIX = /^(\s*(?:[-*+]|\d+[.)])\s+|#{1,6}\s+|>\s?)/;
    const PROBE = new Map();   // drawing only to compare with the built page
    const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/;
    const TEXT_BLOCKS = ['paragraph', 'li', 'heading', 'quote'];
    const squash = text => text.replace(/\s+/g, '');
    // Blocks the Markdown model cannot draw (a figure built from data, a ::: block, code, an
    // image) are shown as the build made them: `kept` maps a block's source to its built
    // element, which is put back wherever that source now sits. They are not editable here.
    function liveBuild(text, file, editable, kept = liveState?.opaque, shells = liveState?.shells) {
      liveFile = file;
      const { blocks } = M.parse(text, sourceOptions(file));
      const els = [];
      let list = null, tables = 0;
      const used = new Set();
      const pending = liveState?.pending;
      const pendingEl = () => {
        const span = element('span', { class: 'copycat-text copycat-live', 'data-pending': '1', 'data-start': pending.offset, 'data-end': pending.offset, spellcheck: 'true' });
        span.contentEditable = PLAIN; wireLive(span);
        return span;
      };
      for (const [index, block] of blocks.entries()) {
        if (index < (kept === PROBE ? 0 : liveState?.hide || 0)) continue;   // the heading the build shows as the page's title
        const tag = el => { el.dataset.block = String(index); el.blockType = block.type; return el; };
        if (block.type !== 'li') list = null;
        const draw = list => (list || []).map(run => {
          if (run.image) return element('img', { src: run.src, alt: run.alt || '' });
          if (run.footnote) return noteRef(run, text);
          if (run.locked || run.editable === false) return element('span', {}, run.text || '');
          const span = element('span', { class: 'copycat-text copycat-live', 'data-start': run.start, 'data-end': run.end, spellcheck: 'true' }, run.text);
          span.contentEditable = editable && !block.unsafe ? PLAIN : 'false';
          wireLive(span);
          let node = span;
          for (const mark of [...run.marks].reverse()) {
            const wrap = element(mark === 'a' ? 'a' : mark, mark === 'a' ? { href: run.href, onClick: event => event.preventDefault() } : {});
            wrap.append(node); node = wrap;
          }
          return node;
        });
        if (isContainer(block)) {
          // The container's element, then its contents drawn as blocks of their own.
          const [name, ...classes] = containers()[block.name].split('.');
          const box = element(name || 'div', classes.length ? { class: classes.join(' ') } : {});
          let inner = null;
          for (const b of innerBlocks(text, block)) {
            if (b.type !== 'li') inner = null;
            if (b.type === 'heading') box.append(element(`h${b.level}`, {}, draw(b.runs)));
            else if (b.type === 'paragraph') box.append(element('p', {}, draw(b.runs)));
            else if (b.type === 'quote') box.append(element('blockquote', {}, element('p', {}, draw(b.runs))));
            else if (b.type === 'li') { if (!inner || inner.tagName.toLowerCase() !== b.list) { inner = element(b.list); box.append(inner); } inner.append(element('li', {}, draw(b.runs))); }
            else if (b.type === 'hr') box.append(element('hr'));
            else box.append(element('pre', { class: 'copycat-raw' }, text.slice(b.start, b.end)));
            if (pending && pending.offset === b.end) { if (pending.type === 'li' && inner) inner.append(element('li', {}, pendingEl())); else { inner = null; box.append(element('p', {}, pendingEl())); } }
          }
          els.push(tag(box));
          continue;
        }
        if (block.type === 'heading') els.push(tag(element(`h${block.level}`, {}, draw(block.runs))));
        else if (block.type === 'paragraph') els.push(tag(element('p', {}, draw(block.runs))));
        else if (block.type === 'quote') els.push(tag(element('blockquote', {}, element('p', {}, draw(block.runs)))));
        else if (block.type === 'li') {
          if (!list || list.tagName.toLowerCase() !== block.list) { list = element(block.list); els.push(list); }
          list.append(tag(element('li', {}, draw(block.runs))));
        } else if (block.type === 'hr') els.push(tag(element('hr')));
        else if (block.type === 'footnote') liveNotes.push({ block, index, nodes: draw(block.runs) });
        else if (block.type === 'table' && block.rows) {
          // Cells are editable; the table keeps the wrapper and classes the build gave it.
          const shell = shells?.[Math.min(tables++, (shells?.length || 1) - 1)];
          const head = block.rows.filter(row => row.every(cell => cell.header)), body = block.rows.filter(row => !row.every(cell => cell.header));
          const rows = list => list.map(row => element('tr', {}, row.map(cell => element(cell.header ? 'th' : 'td', {}, draw(cell.runs)))));
          const table = element('table', {}, head.length ? element('thead', {}, rows(head)) : null, element('tbody', {}, rows(body)));
          let outer = table;
          if (shell) {
            const built = shell.matches('table') ? shell : shell.querySelector('table');
            for (const attr of built?.attributes || []) table.setAttribute(attr.name, attr.value);
            if (!shell.matches('table')) { outer = shell.cloneNode(false); outer.append(table); }
          }
          els.push(tag(outer));
        } else {
          const source = text.slice(block.start, block.end);
          let built = kept?.get(source);
          if (built && used.has(built)) built = built.cloneNode(true);
          if (built) { used.add(built); built.classList.add('copycat-opaque'); built.title = 'Shown as built. Change it in the Source view.'; els.push(tag(built)); }
          else if (block.type === 'image' && IMAGE.test(source) && kept !== PROBE) { const [, alt, src] = IMAGE.exec(source); els.push(tag(element('p', { class: 'copycat-image', title: 'Double-click to describe this image' }, element('img', { src, alt })))); }
          else els.push(tag(Object.assign(element('pre', { class: 'copycat-raw', title: 'Shown as built after you save' }, source), { rawSource: source })));
        }
        if (pending && pending.offset === block.end) {
          if (pending.type === 'li' && list) list.append(element('li', {}, pendingEl()));
          else { list = null; els.push(element('p', {}, pendingEl())); }
        }
      }
      els.push(...noteSection(text, editable));
      return { els };
    }
    async function startLive() {
      // Why the page is or is not live is left on the editor's element, for diagnosis.
      const why = reason => { host.dataset.live = reason; };
      why('off');
      if (await startDeck()) return;
      if (!M || restored) return why(restored ? 'an older draft is waiting' : 'no Markdown model');
      // The first live source this page shows in exactly one place (a site's page shows one chapter).
      const s = (page.sources || []).find(s => s.live && s.sourceView && !s.locked && document.querySelectorAll(s.liveScope || s.scope).length === 1);
      if (!s) return why('no live source on this page');
      try { await base(s.file); } catch { return why('source could not be read'); }
      const scope = document.querySelector(s.liveScope || s.scope);
      // Excluded elements at the top (a title drawn from elsewhere) are left alone; any
      // further down must be blocks of this source drawn by the build, such as figures.
      const children = [...scope.children];
      const lead = children.findIndex(c => !(s.exclude && c.matches(s.exclude)));
      const top = children.slice(0, lead < 0 ? children.length : lead);
      const rest = children.slice(top.length);
      // The page shows the built file plus any inline edits just restored to it. Drawn here,
      // it must come out as the same sequence of blocks saying the same words; the blocks
      // this model cannot draw are taken from the page as built. A build may add a few
      // elements of its own around the text (a date line, a key) and may lift the opening
      // heading out to be the page's title: up to four such elements at the start, three at
      // the end and that one heading are allowed for.
      const shown = s.file in sourceDrafts ? bases[s.file].text : currentText(s.file);
      const probe = liveBuild(shown, s.file, false, PROBE, []);
      const fits = (drawn, built) => drawn.rawSource !== undefined ? !/^(P|H[1-6]|UL|OL|BLOCKQUOTE|HR)$/.test(built.tagName) || built.matches('p:has(> img:only-child)')
        : squash(drawn.textContent) === squash(built.textContent) && (drawn.tagName === built.tagName || drawn.matches('table') || !!built.querySelector('table'));
      let match = null, near = '';
      // A title line and front matter are always shown by the build somewhere of its own.
      const lifted = probe.els.findIndex(el => !['title', 'front'].includes(el.blockType));
      const front = lifted < 0 ? probe.els.length : lifted;
      search: for (const hide of [front, front + 1]) {
        if (hide > front && !/^H[1-6]$/.test(probe.els[front]?.tagName || '')) break;
        const drawn = probe.els.slice(hide);
        for (let skip = 0; skip <= 4 && skip + drawn.length <= rest.length; skip++) {
          if (rest.length - skip - drawn.length > 3) continue;
          const miss = drawn.findIndex((el, i) => !fits(el, rest[skip + i]));
          if (miss < 0) { match = { hide, skip, drawn }; break search; }
          if (!near) near = `block ${miss + hide + 1} reads “${drawn[miss].textContent.slice(0, 70) || drawn[miss].tagName}” in the source and “${rest[skip + miss].textContent.replace(/\s+/g, ' ').slice(0, 70) || rest[skip + miss].tagName}” on the page`;
        }
      }
      if (!match) return why(`the page is not the source drawn block for block (${probe.els.length} blocks in the source, ${rest.length} elements on the page)${near ? `: ${near}` : ''}`);
      const own = rest.slice(match.skip, match.skip + match.drawn.length);
      const kept = [...top, ...rest.slice(0, match.skip)], tail = rest.slice(match.skip + match.drawn.length);
      const opaque = new Map(), shells = [];
      for (const [i, drawn] of match.drawn.entries()) {
        if (drawn.rawSource !== undefined) { if (!opaque.has(drawn.rawSource)) opaque.set(drawn.rawSource, own[i]); }
        else if (drawn.matches('table') || drawn.querySelector(':scope > table')) shells.push(own[i].cloneNode(true));
      }
      why('on');
      const text = currentText(s.file);
      // Text of this file shown outside the drawn region (a title the build moved) keeps its
      // ordinary binding.
      bindings = bindings.filter(b => b.node.file !== s.file || !own.some(el => el.contains(b.span)));
      if (text !== bases[s.file].text) sourceDrafts[s.file] = text;
      liveState = { file: s.file, scope, kept, tail, hide: match.hide, opaque, shells, undo: [], pending: null, drawn: null, mode: null, lastKind: null, lastAt: 0 };
      drawLive();
    }
    function drawLive(caret, caretEnd) {
      if (liveState.deck) return deckDraw(caret, caretEnd);
      const L = liveState, text = currentText(L.file);
      const editable = !(previewing || busy || restored);
      const { els } = liveBuild(text, L.file, editable);
      for (const child of [...L.scope.children]) if (!L.kept.includes(child) && !L.tail.includes(child)) child.remove();
      if (L.tail[0]?.parentNode === L.scope) L.tail[0].before(...els); else L.scope.append(...els);
      L.drawn = text; L.mode = editable; L.shape = liveShape(text);
      markChanges();
      wireSourceBlocks();
      if (L.pending) L.scope.querySelector('[data-pending]')?.focus();
      else if (Number.isInteger(caret)) liveSelect(caret, caretEnd ?? caret);
    }
    // A thin rail beside each block that differs from the saved source: green where an
    // agent's edit is in it, grey where only the owner's are. It clears on save.
    let railTimer = null;
    function markChanges(soon = false) {
      clearTimeout(railTimer);
      if (soon) { railTimer = setTimeout(() => markChanges(), 400); return; }
      if (liveState?.deck) return deckMark();
      const L = liveState; if (!L || !bases[L.file]) return;
      const text = currentText(L.file), saved = bases[L.file].text;
      const blocks = M.parse(text, sourceOptions(L.file)).blocks;
      const written = [];
      for (const turn of chat.turns) for (const p of turn.proposals || []) if (chat.applied[`${turn.id}:${p.key}`] && p.file === L.file) written.push(...p.replace.split('\n').map(line => line.trim()).filter(line => line.length > 8));
      for (const el of L.scope.querySelectorAll('[data-block]')) {
        const block = blocks[Number(el.dataset.block)];
        const source = block ? text.slice(block.start, block.end) : '';
        const changed = !!block && text !== saved && !saved.includes(source);
        el.classList.toggle('copycat-edited', changed);
        el.classList.toggle('copycat-by-agent', changed && written.some(line => source.includes(line) || line.includes(source.replace(/^\s*(?:[-*+]|\d+[.)]|#{1,6}|>)\s+/, ''))));
      }
    }
    // Layout containers (Artoo's fenced blocks, the same idea as Pandoc's fenced divs). A
    // source lists the ones its build knows as "containers": { name: "tag.class" }; their
    // contents are then drawn and edited like any other text, inside that element.
    const containers = () => info(liveState?.file ?? liveFile)?.containers || {};
    let liveFile = null;
    function innerBlocks(text, block) {
      const from = text.indexOf('\n', block.start) + 1, to = text.lastIndexOf('\n', block.end - 1);
      if (!from || to < from) return [];
      const move = n => n + from;
      const shift = run => ({ ...run, ...(Number.isInteger(run.start) ? { start: move(run.start), end: move(run.end) } : {}), ...(run.offsets ? { offsets: run.offsets.map(move) } : {}) });
      return M.parse(text.slice(from, to), noteOptions(liveState?.file ?? liveFile, text)).blocks.map(b => ({ ...b, start: move(b.start), end: move(b.end), inside: block,
        ...(b.runs ? { runs: b.runs.map(shift) } : {}), ...(b.rows ? { rows: b.rows.map(row => row.map(cell => ({ ...cell, runs: cell.runs.map(shift) }))) } : {}) }));
    }
    const isContainer = block => block.type === 'directive' && Object.hasOwn(containers(), block.name) && !block.html;
    // Every block that holds text, with those inside containers in place of the container.
    const leafBlocks = (text, blocks) => blocks.flatMap(b => isContainer(b) ? innerBlocks(text, b) : [b]);
    const liveShape = text => (blocks => leafBlocks(text, blocks).map(b => `${b.inside ? b.inside.name + '>' : ''}${b.type}${b.level || ''}${b.list || ''}:${(b.runs || []).map(r => r.marks.join('+')).join(',')}`).join('|') + blocks.length)(M.parse(text, sourceOptions(liveState.file)).blocks);
    const liveSpans = () => liveState ? [...liveState.scope.querySelectorAll('.copycat-live')] : [];
    function livePoint(offset, end) {
      const spans = liveSpans().filter(s => !s.dataset.pending);
      let span = spans.find(s => end ? Number(s.dataset.start) < offset && offset <= Number(s.dataset.end) : Number(s.dataset.start) <= offset && offset < Number(s.dataset.end))
        || spans.find(s => Number(s.dataset.start) <= offset && offset <= Number(s.dataset.end));
      if (!span) span = spans.sort((a, b) => Math.abs(Number(a.dataset.start) - offset) - Math.abs(Number(b.dataset.start) - offset))[0];
      if (!span) return null;
      const node = span.firstChild || span;
      return { span, node, at: Math.max(0, Math.min((node.textContent || '').length, offset - Number(span.dataset.start))) };
    }
    function liveSelect(from, to) {
      const a = livePoint(from, false), b = from === to ? a : livePoint(to, true);
      if (!a || !b) return;
      a.span.focus({ preventScroll: true });
      const range = document.createRange();
      range.setStart(a.node, a.at); range.setEnd(b.node, b.at);
      const selection = document.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    }
    const offsetIn = (span, node, offset) => { const r = document.createRange(); r.selectNodeContents(span); r.setEnd(node, offset); return r.toString().length; };
    function liveUndoPoint(text, kind) {
      const L = liveState, now = Date.now();
      if (!(kind === 'type' && L.lastKind === 'type' && now - L.lastAt < 1500)) { L.undo.push(text); if (L.undo.length > 100) L.undo.shift(); }
      L.lastKind = kind; L.lastAt = now;
    }
    function liveSet(next, kind, caret, caretEnd) {
      const L = liveState;
      liveUndoPoint(currentText(L.file), kind);
      setSource(L.file, next);
      message = ''; failed = false;
      if (kind === 'type') { L.drawn = next; markChanges(true); } else drawLive(caret, caretEnd);
      persist(); render();
    }
    function liveUndo() {
      const L = liveState;
      if (!L?.undo.length || busy) return false;
      setSource(L.file, L.undo.pop()); L.lastKind = null; L.pending = null;
      drawLive(); persist(); render();
      return true;
    }
    const liveNote = text => { message = text; failed = false; render(); };
    function liveBlock(text, offset) {
      const blocks = leafBlocks(text, M.parse(text, sourceOptions(liveState.file)).blocks);
      const index = blocks.findIndex(b => b.start <= offset && offset <= b.end);
      return { blocks, index, block: blocks[index] };
    }
    function liveEnter(span) {
      const L = liveState, text = currentText(L.file), selection = document.getSelection();
      if (span.dataset.pending) {
        // Enter on an empty new list item leaves the list.
        if (L.pending.type === 'li' && !span.textContent) { L.pending = { ...L.pending, type: 'p', sep: '\n\n' }; drawLive(); }
        return;
      }
      if (!selection?.isCollapsed) return;
      const start = Number(span.dataset.start), at = offsetIn(span, selection.anchorNode, selection.anchorOffset), length = span.textContent.length;
      const { block } = liveBlock(text, start);
      if (!block || !TEXT_BLOCKS.includes(block.type)) return;
      const i = block.runs.findIndex(r => r.start === start), run = block.runs[i];
      if (!run) return;
      let offset;
      if (!run.marks.length) offset = start + at;
      else if (at === length) offset = !block.runs[i + 1] ? block.end : block.runs[i + 1].marks.length ? null : block.runs[i + 1].start;
      else if (at === 0) offset = i === 0 ? block.start : block.runs[i - 1].marks.length ? null : block.runs[i - 1].end;
      else offset = null;
      if (offset === null) return liveNote('To break the paragraph here, put the caret just outside the bold, italic or linked words.');
      const prefix = block.type === 'li' ? (text.slice(block.start, block.end).match(/^\s*(?:[-*+]|\d+[.)])\s+/) || ['- '])[0] : '';
      const sep = block.type === 'li' ? '\n' + prefix : '\n\n';
      const first = block.start + (text.slice(block.start, block.end).match(PREFIX)?.[0].length || 0);
      if (offset <= first) return;
      if (!text.slice(offset, block.end).trim()) { L.pending = { offset: block.end, type: block.type === 'li' ? 'li' : 'p', sep }; drawLive(); return; }
      const head = text.slice(0, offset).replace(/[ \t]+$/, ''), tail = text.slice(offset).replace(/^[ \t]+/, '');
      liveSet(head + sep + tail, 'split', head.length + sep.length);
    }
    function liveBackspace(span, event) {
      const L = liveState, text = currentText(L.file), selection = document.getSelection();
      if (span.dataset.pending) {
        if (span.textContent) return;
        event.preventDefault();
        const at = L.pending.offset; L.pending = null; drawLive(at);
        return;
      }
      if (!selection?.isCollapsed || offsetIn(span, selection.anchorNode, selection.anchorOffset) !== 0) return;
      const start = Number(span.dataset.start);
      const { blocks, index, block } = liveBlock(text, start);
      const before = blocks[index - 1];
      if (!block || !before || before.inside !== block.inside || block.runs?.[0]?.start !== start || !TEXT_BLOCKS.includes(block.type) || !TEXT_BLOCKS.includes(before.type)) return;
      event.preventDefault();
      const first = block.start + (text.slice(block.start, block.end).match(PREFIX)?.[0].length || 0);
      liveSet(text.slice(0, before.end) + ' ' + text.slice(first), 'merge', before.end + 1);
    }

    // ---- moving the caret and deleting across the separate runs of text, as in a document
    const sameBlock = (a, b) => a.closest('[data-block]') === b.closest('[data-block]');
    function setCaret(span, at) {
      const node = span.firstChild || span;
      span.focus({ preventScroll: true });
      const range = document.createRange(); range.setStart(node, Math.max(0, Math.min((node.textContent || '').length, at))); range.collapse(true);
      const selection = document.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      span.scrollIntoView({ block: 'nearest' });
    }
    function liveArrow(span, event) {
      const selection = document.getSelection();
      if (!selection?.isCollapsed || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
      const spans = liveSpans().filter(s => s.isContentEditable), i = spans.indexOf(span);
      const at = offsetIn(span, selection.anchorNode, selection.anchorOffset), length = span.textContent.length;
      if (event.key === 'ArrowLeft' && at === 0 && spans[i - 1]) {
        // The end of one run and the start of the next are the same place on the line.
        event.preventDefault(); const to = spans[i - 1]; setCaret(to, to.textContent.length - (sameBlock(to, span) ? 1 : 0));
      } else if (event.key === 'ArrowRight' && at === length && spans[i + 1]) {
        event.preventDefault(); const to = spans[i + 1]; setCaret(to, sameBlock(to, span) ? 1 : 0);
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        const up = event.key === 'ArrowUp';
        const range = selection.getRangeAt(0).cloneRange();
        let rect = range.getClientRects()[0];
        if (!rect) { const probe = document.createRange(); probe.selectNodeContents(span); const all = probe.getClientRects(); rect = at === 0 ? all[0] : all[all.length - 1]; }
        if (!rect) return;
        const lines = span.getClientRects();
        const edge = up ? lines[0] : lines[lines.length - 1];
        if (!edge || (up ? rect.top > edge.top + 3 : rect.bottom < edge.bottom - 3)) return;   // another line of this run: the browser moves there
        const x = up || at < length ? rect.left : rect.right;
        const step = Math.max(12, rect.height * 0.9);
        for (let n = 1; n <= 12; n++) {
          const y = up ? rect.top - step * n + rect.height / 2 : rect.bottom + step * n - rect.height / 2;
          if (y < 0 || y > innerHeight) { scrollBy(0, up ? -step * 3 : step * 3); break; }
          const hit = document.caretPositionFromPoint?.(x, y) || (r => r && { offsetNode: r.startContainer, offset: r.startOffset })(document.caretRangeFromPoint?.(x, y));
          const target = (hit?.offsetNode?.nodeType === 1 ? hit.offsetNode : hit?.offsetNode?.parentElement)?.closest?.('.copycat-live');
          if (target && target !== span && target.isContentEditable && liveState.scope.contains(target)) {
            event.preventDefault(); setCaret(target, hit.offsetNode.nodeType === 3 ? hit.offset : up ? target.textContent.length : 0); return;
          }
        }
        // Nothing under that point (a margin, a figure): go to the neighbouring run.
        const to = spans[i + (up ? -1 : 1)];
        if (to) { event.preventDefault(); setCaret(to, up ? to.textContent.length : 0); }
      }
    }
    // Delete at the end of a block joins the next one; between runs of one block it removes
    // the neighbouring character, so bold or linked words do not stop the key.
    function liveDelete(span, event) {
      const L = liveState, text = currentText(L.file), selection = document.getSelection();
      const forward = event.key === 'Delete';
      if (span.dataset.pending) { if (!forward) liveBackspace(span, event); return; }
      if (!selection?.isCollapsed) return;
      const at = offsetIn(span, selection.anchorNode, selection.anchorOffset), start = Number(span.dataset.start);
      if (forward ? at !== span.textContent.length : at !== 0) return;
      const { blocks, index, block } = liveBlock(text, start);
      if (!block?.runs) return;
      const i = block.runs.findIndex(r => r.start === start), near = block.runs[i + (forward ? 1 : -1)];
      if (near) {
        event.preventDefault();
        if (near.footnote) { liveSet(withoutNote(text, near), 'delete', forward ? start + at : near.start); return; }
        const chars = Array.from(near.text), cut = (forward ? chars[0] : chars.at(-1)).length;
        const from = forward ? near.start : near.end - cut;
        liveSet(text.slice(0, from) + text.slice(from + cut), 'delete', forward ? start + at : from);
        return;
      }
      if (!forward) return liveBackspace(span, event);
      const after = blocks[index + 1];
      if (!after || after.inside !== block.inside || !TEXT_BLOCKS.includes(block.type) || !TEXT_BLOCKS.includes(after.type)) return;
      event.preventDefault();
      const first = after.start + (text.slice(after.start, after.end).match(PREFIX)?.[0].length || 0);
      liveSet(text.slice(0, block.end) + ' ' + text.slice(first), 'merge', block.end);
    }
    // Paragraph, heading, list item or quote for the block the caret is in.
    function liveBlockType(kind) {
      const L = liveState, selection = document.getSelection();
      const span = (selection?.anchorNode?.nodeType === 1 ? selection.anchorNode : selection?.anchorNode?.parentElement)?.closest?.('.copycat-live');
      if (!L || busy || previewing || !span || span.dataset.pending || !L.scope.contains(span)) return false;
      const text = currentText(L.file), start = Number(span.dataset.start);
      const { blocks, block } = liveBlock(text, start);
      if (!block || !TEXT_BLOCKS.includes(block.type)) return false;
      const prefix = text.slice(block.start, block.end).match(PREFIX)?.[0] || '';
      const is = { p: block.type === 'paragraph', h2: block.type === 'heading' && block.level === 2, h3: block.type === 'heading' && block.level === 3, li: block.type === 'li', quote: block.type === 'quote' }[kind];
      const to = is ? '' : { p: '', h2: '## ', h3: '### ', li: '- ', quote: '> ' }[kind];   // choosing the current type again returns to a paragraph
      if (to === prefix) return true;
      // A block that changes kind stands apart from its neighbours unless both are list items.
      const body = text.slice(block.start + prefix.length, block.end).replace(/\n\s*/g, ' ');
      const index = blocks.indexOf(block), near = b => b && b.inside === block.inside ? b : null, before = near(blocks[index - 1]), after = near(blocks[index + 1]);
      const gap = (a, bType, bList) => a && (a.type === 'li' && bType === 'li' && (a.list || 'ul') === bList ? '\n' : '\n\n');
      const type = to === '- ' ? 'li' : 'x';
      const head = before ? text.slice(0, before.end) + gap(before, type, 'ul') : text.slice(0, block.start);
      const tail = after ? gap(after, type, 'ul') + text.slice(after.start) : text.slice(block.end);
      const at = Number(span.dataset.start) + offsetIn(span, selection.anchorNode, selection.anchorOffset) - block.start - prefix.length;
      liveSet(head + to + body + tail, 'block', head.length + to.length + Math.max(0, at));
      return true;
    }
    // Bold, italic or a link on the selected words, written into the draft as Markdown.
    function liveFormat(kind) {
      if (liveState?.deck) return deckFormat(kind);
      const L = liveState, selection = document.getSelection();
      if (!L || busy || previewing || !selection) return false;
      if (selection.isCollapsed) {
        const inLink = (selection.anchorNode?.nodeType === 1 ? selection.anchorNode : selection.anchorNode?.parentElement)?.closest?.('a .copycat-live, a.copycat-live');
        if (kind !== 'a' || !inLink) return false;
        const range = document.createRange(); range.selectNodeContents(inLink); selection.removeAllRanges(); selection.addRange(range);
      }
      const spanOf = node => (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.copycat-live');
      const a = spanOf(selection.anchorNode), f = spanOf(selection.focusNode);
      if (!a || !f || a.dataset.pending || f.dataset.pending || !L.scope.contains(a) || !L.scope.contains(f)) return false;
      const text = currentText(L.file);
      let s = Number(a.dataset.start) + offsetIn(a, selection.anchorNode, selection.anchorOffset), e = Number(f.dataset.start) + offsetIn(f, selection.focusNode, selection.focusOffset);
      if (s > e) [s, e] = [e, s];
      while (s < e && /\s/.test(text[s])) s++;
      while (e > s && /\s/.test(text[e - 1])) e--;
      if (s === e) return true;
      const { blocks, block } = liveBlock(text, s);
      if (!block || e > block.end || !block.runs) { liveNote('Select words inside one paragraph or list item.'); return true; }
      const first = block.runs.find(r => r.start <= s && s < r.end), last = block.runs.find(r => r.start < e && e <= r.end);
      if (!first || !last) { liveNote('Select words inside one paragraph or list item.'); return true; }
      if (kind === 'a' && first === last && first.marks.includes('a')) {
        // Already a link: change where it goes, or clear the address to unlink.
        const close = text.indexOf('](', first.end - 1), end = close < 0 ? -1 : text.indexOf(')', close);
        const open = text.lastIndexOf('[', first.start);
        if (close < 0 || end < 0 || open < 0 || end > block.end) { liveNote('Change this link in the Source view.'); return true; }
        const href = prompt('Link address (leave empty to remove the link)', first.href || text.slice(close + 2, end));
        if (href === null) return true;
        const address = href.trim();
        if (address && (!/^(https?:\/\/|mailto:|#|\/)\S*$/.test(address) || /[()\s]/.test(address))) { liveNote('Use a full address starting with https://, http:// or mailto:.'); return true; }
        const label = text.slice(open + 1, close);
        liveSet(text.slice(0, open) + (address ? `[${label}](${address})` : label) + text.slice(end + 1), 'format', open + (address ? 1 : 0), open + (address ? 1 : 0) + label.length);
        return true;
      }
      const mark = kind === 'strong' ? '**' : kind === 'em' ? (first.marks.includes('em') && '*_'.includes(text[s - 1]) ? text[s - 1] : '*') : '';
      let next, from, to;
      if (kind !== 'a' && first === last && first.marks.includes(kind)) {
        const whole = s === first.start && e === first.end && text.slice(s - mark.length, s) === mark && text.slice(e, e + mark.length) === mark;
        if (!whole) { liveNote(`Select the whole ${kind === 'strong' ? 'bold' : 'italic'} stretch to remove it.`); return true; }
        next = text.slice(0, s - mark.length) + text.slice(s, e) + text.slice(e + mark.length); from = s - mark.length; to = e - mark.length;
      } else if (first !== last && (first.marks.length || last.marks.length)) {
        liveNote('Start and end the selection in plain text, or select inside one bold or italic stretch.'); return true;
      } else if (kind === 'a') {
        const href = (prompt('Link address', 'https://') || '').trim();
        if (!href) return true;
        if (!/^(https?:\/\/|mailto:)\S+$/.test(href) || /[()\s]/.test(href)) { liveNote('Use a full address starting with https://, http:// or mailto:.'); return true; }
        next = `${text.slice(0, s)}[${text.slice(s, e)}](${href})${text.slice(e)}`; from = s + 1; to = e + 1;
      } else { next = text.slice(0, s) + mark + text.slice(s, e) + mark + text.slice(e); from = s + mark.length; to = e + mark.length; }
      if (leafBlocks(next, M.parse(next, sourceOptions(L.file)).blocks).length !== blocks.length) { liveNote('That formatting would change the structure here. Use the Source view for it.'); return true; }
      liveSet(next, 'format', from, to);
      return true;
    }
    function wireLive(span) {
      wireMobile(span);
      span.addEventListener('beforeinput', event => { if (previewing || busy || restored) event.preventDefault(); });
      span.addEventListener('click', event => { if (!previewing) { event.preventDefault(); event.stopPropagation(); } });
      span.addEventListener('keydown', event => {
        if (previewing || busy) return;
        const mod = event.metaKey || event.ctrlKey;
        if (event.key === 'Enter') { event.preventDefault(); if (!event.isComposing) liveEnter(span); }
        else if ((event.key === 'Backspace' || event.key === 'Delete') && !mod) liveDelete(span, event);
        else if (event.key.startsWith('Arrow')) liveArrow(span, event);
        else if (mod && event.altKey && ['0', '2', '3'].includes(event.key)) { event.preventDefault(); liveBlockType({ 0: 'p', 2: 'h2', 3: 'h3' }[event.key]); }
        else if (mod && event.shiftKey && ['7', '8', '9'].includes(event.key)) { event.preventDefault(); liveBlockType(event.key === '9' ? 'quote' : 'li'); }
        else if (mod && !event.altKey && ['b', 'i', 'k'].includes(event.key.toLowerCase())) { event.preventDefault(); liveFormat({ b: 'strong', i: 'em', k: 'a' }[event.key.toLowerCase()]); }
        else if (mod && !event.shiftKey && event.key.toLowerCase() === 'z' && liveState.undo.length) { event.preventDefault(); liveUndo(); }
      });
      span.addEventListener('input', event => {
        const L = liveState, text = currentText(L.file);
        const value = span.textContent.replace(/\n/g, ' ');
        let start = Number(span.dataset.start), end = Number(span.dataset.end), insert = value;
        if (span.dataset.pending) {
          if (!value) return;
          // "/" in a new empty block opens the same menu as the + in the margin.
          if (value === '/') {
            const before = [...L.scope.querySelectorAll('[data-block]')].filter(el => span.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING).at(-1);
            span.textContent = '';
            if (before) { markerBlock = { block: before, file: L.file }; L.pending = null; drawLive(); openInsert(); }
            return;
          }
          insert = L.pending.sep + value; start = end = L.pending.offset;
          L.pending = null; delete span.dataset.pending;
          span.dataset.start = String(start + insert.length - value.length);
        }
        const delta = insert.length - (end - start);
        for (const other of liveSpans()) if (other !== span && Number(other.dataset.start) >= end) {
          other.dataset.start = String(Number(other.dataset.start) + delta); other.dataset.end = String(Number(other.dataset.end) + delta);
        }
        span.dataset.end = String(Number(span.dataset.start) + value.length);
        const next = text.slice(0, start) + insert + text.slice(end);
        liveSet(next, 'type');
        if (!event.isComposing && liveShape(next) !== L.shape) {
          const selection = document.getSelection();
          const at = selection?.anchorNode && span.contains(selection.anchorNode) ? offsetIn(span, selection.anchorNode, selection.anchorOffset) : value.length;
          drawLive(Number(span.dataset.start) + at);
        }
      });
      span.addEventListener('blur', () => setTimeout(() => {
        const L = liveState;
        if (!L || L.scope.contains(document.activeElement)) return;
        // Leaving the text: drop an unused new paragraph and redraw what typing left behind.
        if (L.pending) { L.pending = null; drawLive(); }
        else if (!span.textContent) drawLive();
      }, 0));
    }

    // ------------------------------------------------------------ shared draft
    // On a live page the draft of the live file is the server's (src/draft.js): one text
    // with a revision, changed by every browser and agent on the page. This browser applies
    // its own typing at once and sends it as splices { at, remove, insert } against the
    // revision it last saw; changes by others come back in order and are put into the text
    // here with the caret kept where the person is typing. `shadow` is the server's text at
    // `rev` as far as this browser knows; the page's own text is that plus whatever has not
    // been sent or confirmed yet. The draft kept in this browser (bridge.setDraft) stays as
    // the offline copy and carries shadow and rev, so edits made without the server are
    // reconciled when it answers again, also after a reload.
    // The overlap rule is the server's: of two changes to the same characters the one it
    // accepted first stands. When a change of this browser loses, its edits that overlap
    // what changed are taken out of the page and the person is shown their words; the rest
    // are sent again. Nothing is dropped without saying so.
    // Everything else on the page (text outside the live file, classic pages) is untouched.
    const shared = { on: false, file: null, rev: 0, epoch: null, shadow: '', session: '', inflight: null, timer: null, soon: null, running: null, queued: false,
      offline: false, note: '', mine: new Set(), others: 0, conflict: null, cached: null, dropped: null, composing: false };
    const sharedId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
    // The three below must stay the same as applySplice, diffSplice and transform in src/draft.js.
    const spliceApply = (text, s) => text.slice(0, s.at) + s.insert + text.slice(s.at + s.remove);
    function spliceOf(before, after) {
      if (before === after) return null;
      const max = Math.min(before.length, after.length);
      let lead = 0; while (lead < max && before[lead] === after[lead]) lead++;
      let tail = 0; while (tail < max - lead && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
      return { at: lead, remove: before.length - lead - tail, insert: after.slice(lead, after.length - tail) };
    }
    function spliceOver(s, over, after = true) {
      const tie = s.remove === 0 && over.remove === 0 && s.at === over.at;
      if (tie ? after : s.at >= over.at + over.remove) return { ...s, at: s.at + over.insert.length - over.remove };
      if (tie || s.at + s.remove <= over.at) return { ...s };
      return null;
    }
    const spliceMove = (p, r) => r.at + r.remove <= p ? p + r.insert.length - r.remove : r.at < p ? r.at + r.insert.length : p;
    // A wide change (a block moved, a draft made offline) as one splice per changed run of
    // lines, so that each part is accepted or refused on its own.
    function spliceLines(before, after) {
      const out = [], total = before.split('\n').length;
      let at = 0, line = 0;
      for (const seg of M.diffLines(before, after)) {
        if (seg.same) { at += seg.same.join('\n').length + 1; line += seg.same.length; continue; }
        const x = seg.before.join('\n'), y = seg.after.join('\n'), n = seg.before.length;
        let s;
        if (n && seg.after.length) { const inner = spliceOf(x, y); s = inner && { at: at + inner.at, remove: inner.remove, insert: inner.insert }; }
        else if (!n) s = line < total ? { at, remove: 0, insert: y + '\n' } : { at: before.length, remove: 0, insert: '\n' + y };
        else s = line + n < total ? { at, remove: x.length + 1, insert: '' } : line > 0 ? { at: at - 1, remove: x.length + 1, insert: '' } : { at: 0, remove: before.length, insert: '' };
        if (s) out.push(s);
        if (n) { at += x.length + 1; line += n; }
      }
      let check = before;
      for (const s of [...out].reverse()) check = spliceApply(check, s);
      return check === after && out.every((s, i) => !i || s.at >= out[i - 1].at + out[i - 1].remove) ? out : null;
    }
    function sharedSplices(before, after) {
      const one = spliceOf(before, after);
      if (!one) return [];
      return (M && one.remove + one.insert.length > 400 && spliceLines(before, after)) || [one];
    }
    // What the kept draft says about the shared one. `shadow` is left out while it is the
    // same as the text, which is nearly always.
    function sharedMeta() {
      if (!shared.on || !bases[shared.file]) return {};
      const text = currentText(shared.file);
      return { shared: { file: shared.file, rev: shared.rev, epoch: shared.epoch, shadow: shared.shadow === text ? null : shared.shadow,
        ...(shared.inflight ? { inflight: { id: shared.inflight.id, rev: shared.inflight.rev, splices: shared.inflight.splices } } : {}) } };
    }
    const sharedUnsent = value => value?.shared && (value.shared.shadow != null || !!value.shared.inflight);
    const sharedOwns = file => shared.on && file === shared.file;
    // The draft kept in this browser, looked at before it is restored. A copy that was only
    // ever a mirror of the shared draft says nothing once the saved file has moved (someone
    // saved it from another browser): it is set aside, not offered as an older draft.
    function sharedStored(stored) {
      const meta = stored?.shared;
      if (!meta || typeof meta.file !== 'string' || !page.features?.shared || typeof bridge.call !== 'function') return stored;
      shared.cached = meta;
      const file = meta.file;
      if (sharedUnsent(stored) || typeof stored.sources?.[file] !== 'string' || !(file in page.files) || stored.files?.[file] === page.files[file]) return stored;
      shared.dropped = { file, text: stored.sources[file], files: stored.files };
      const sources = { ...stored.sources }; delete sources[file];
      const next = { ...stored, sources }; if (!Object.keys(sources).length) delete next.sources;
      return next;
    }
    function sharedDialog(title, lines, actions) {
      const box = element('div', { class: 'fatal', role: 'alertdialog', 'aria-label': title }, element('h2', {}, title),
        lines.map((line, i) => element('p', i ? { class: 'sub' } : {}, line)), actions.map(([label, action]) => button(label, () => action(box))));
      root.append(box);
      return box;
    }
    // Words of this browser that did not make it into the shared draft: shown, never dropped quietly.
    function sharedBounced(words, before) {
      const said = words.map(w => w.trim()).filter(Boolean);
      host.dataset.sharedBounced = String(Number(host.dataset.sharedBounced || 0) + 1);
      if (said.join(' ').length > 300 || said.length > 3) {
        sharedDialog('Part of your draft was not merged', ['Someone else changed the same lines first, so the page shows the shared draft without your version of them.',
          'Export keeps your version as a file. Close carries on with the shared draft.'],
        [['Export my version', () => download('copycat-unmerged-draft.json', { file: shared.file, text: before, unmerged: said })], ['Close', box => box.remove()]]);
        return;
      }
      message = said.length ? `Someone else changed the same words at the same moment, and theirs came first. Yours, if you still want to put it back: “${said.join(' … ')}”`
        : 'Someone else changed the same words at the same moment, and theirs came first. What you removed there is still in the draft.';
      failed = true;
    }
    function sharedCaret() {
      if (liveState.deck) return deckCaret();
      const L = liveState, selection = document.getSelection();
      const spanOf = node => (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.copycat-live');
      const a = spanOf(selection?.anchorNode), f = spanOf(selection?.focusNode);
      if (!a || !f || a.dataset.pending || f.dataset.pending || !L.scope.contains(a) || !L.scope.contains(f) || !document.activeElement?.classList?.contains('copycat-live')) return null;
      return [Number(a.dataset.start) + offsetIn(a, selection.anchorNode, selection.anchorOffset), Number(f.dataset.start) + offsetIn(f, selection.focusNode, selection.focusOffset)].sort((x, y) => x - y);
    }
    // Puts the caret back after a redraw. A space just typed at the end of a block is not
    // part of the drawn text (Markdown drops it), so it is put back in the run before the
    // caret: the next letter then follows the space instead of landing in front of it.
    function sharedPlace(text, from, to) {
      if (liveState.deck) return deckSelect(from, to);
      const spans = liveSpans().filter(s => !s.dataset.pending);
      if (from === to && !spans.some(s => Number(s.dataset.start) <= from && from <= Number(s.dataset.end))) {
        const span = spans.filter(s => Number(s.dataset.end) < from).at(-1), gap = span ? text.slice(Number(span.dataset.end), from) : '';
        if (span?.isContentEditable && /^[ \t\u00a0]+$/.test(gap) && !/[^\n]/.test(text.slice(from, (i => i < 0 ? text.length : i)(text.indexOf('\n', from))).trim())) {
          span.textContent += gap; span.dataset.end = String(from);
          span.focus({ preventScroll: true });
          const range = document.createRange(); range.setStart(span.firstChild, span.textContent.length); range.collapse(true);
          const selection = document.getSelection(); selection.removeAllRanges(); selection.addRange(range);
          return;
        }
      }
      liveSelect(from, to);
    }
    // An earlier text of this page (an Undo step) with someone else's change `r` put into it,
    // so that stepping back never takes their work out. Null when the two overlap.
    function sharedCarry(snap, was, r) {
      const d = spliceOf(snap, was);
      if (!d) return spliceApply(snap, r);
      const back = spliceOver({ at: d.at, remove: d.insert.length, insert: snap.slice(d.at, d.at + d.remove) }, r);
      return back ? spliceApply(spliceApply(was, r), back) : null;
    }
    // Takes the server's answer: its changes since `rev`, in order. `sent` is this browser's
    // own change the answer is to, if any.
    function sharedTake(reply, sent = null) {
      const L = liveState, file = shared.file, before = currentText(file);
      let local = before, shadow = shared.shadow, forced = false, agent = '';
      // Which of the splices sent were made. An answer to a change sent twice (the first answer
      // was lost) does not say; then they count as made only if the log shows every one.
      const all = sent && reply.repeat ? (reply.splices || []).filter(e => e.id === sent.id).length === sent.splices.length : null;
      const made = sent ? sent.splices.filter((s, i) => all ?? reply.results?.[i] === 'made') : [];
      const refused = sent ? sent.splices.filter(s => !made.includes(s)) : [];
      // Where the caret is and what is at the top of the window, to put both back after a redraw.
      const news = refused.length || typeof reply.text === 'string' || (reply.splices || []).some(e => !(e.id && shared.mine.has(e.id)));
      let caret = news ? sharedCaret() : null, pending = L.pending ? L.pending.offset : null, anchor = null;
      const first = news ? liveSpans().find(s => !s.dataset.pending && (caret ? Number(s.dataset.start) <= caret[0] && caret[0] <= Number(s.dataset.end) : s.getBoundingClientRect().bottom > 0)) : null;
      if (first) anchor = { at: Number(first.dataset.start), top: first.getBoundingClientRect().top };
      // One change by someone else, already in this page's positions.
      const land = (r, by = '') => {
        const was = local; local = spliceApply(local, r);
        if (caret) caret = caret.map(p => spliceMove(p, r));
        if (anchor) anchor.at = spliceMove(anchor.at, r);
        if (pending !== null) pending = r.at + r.remove <= pending ? pending + r.insert.length - r.remove : r.at < pending ? null : pending;
        if (by.startsWith('agent:')) { liveUndoPoint(was, 'agent'); agent += r.insert + '\n'; }
        else L.undo = L.undo.map(snap => sharedCarry(snap, was, r)).filter(snap => snap !== null);
      };
      if (refused.length) forced = true;
      if (typeof reply.text === 'string') { shadow = reply.text; forced = true; }
      else for (const e of reply.splices || []) {
        if (e.id && shared.mine.has(e.id)) { shadow = spliceApply(shadow, e); continue; }
        const q = spliceOf(shadow, local);
        shadow = spliceApply(shadow, e);
        if (forced) continue;
        if (!q) { land(e, e.by); continue; }
        if (q.at === e.at && q.remove === e.remove && q.insert === e.insert) continue;   // the same change, already here
        const r = spliceOver(e, q, false);
        if (r && spliceOver(q, e)) land(r, e.by); else forced = true;
      }
      if (forced) {
        // A change of this browser was refused, or what is here cannot be moved over the
        // server's changes one by one. The page's text is then worked out again from three
        // texts: what both sides started from (with this browser's accepted splices in it),
        // the shared draft now, and the page. Each run of lines changed here that does not
        // overlap a change there is kept, to be sent as a new change; the rest is taken out
        // and shown to the person.
        let start = shared.shadow;
        for (const s of [...made].reverse()) start = spliceApply(start, s);
        const runs = (a, b) => (M && spliceLines(a, b)) || [spliceOf(a, b)].filter(Boolean);
        const theirs = runs(start, shadow), kept = [], lost = [];
        for (const m of runs(start, before)) {
          if (theirs.some(t => t.at === m.at && t.remove === m.remove && t.insert === m.insert)) continue;
          let at = m.at, clear = true;
          for (const t of theirs) { const x = spliceOver(m, t); if (!x) { clear = false; break; } at += x.at - m.at; }
          if (clear) kept.push({ ...m, at }); else lost.push(m);
        }
        let next = shadow;
        for (const k of kept.reverse()) next = spliceApply(next, k);
        const r = spliceOf(local, next);
        if (r) land(r);
        if (lost.length) sharedBounced(lost.map(m => m.insert), before);
      }
      Object.assign(shared, { shadow, rev: reply.rev, epoch: reply.epoch, others: reply.others || 0 });
      if (sent && shared.inflight === sent) shared.inflight = null;
      host.dataset.sharedRev = String(shared.rev); host.dataset.sharedOthers = String(shared.others);
      if (local !== before) {
        if (L.pending) L.pending = pending === null ? null : { ...L.pending, offset: pending };
        setSource(file, local);
        drawLive();
        if (caret) sharedPlace(local, caret[0], caret[1]);
        const now = anchor && livePoint(anchor.at)?.span.getBoundingClientRect().top;
        if (anchor && Number.isFinite(now) && Math.abs(now - anchor.top) > 1) scrollBy(0, now - anchor.top);
        if (agent) { flash(agent); if (!failed) { message = 'The agent changed the draft. Its changes are here to review.'; } }
        persist();
        if (!panel || panel === 'review') render(); else { renderBarStatus(); renderPaper(); }
      } else if (forced && failed) render();
      else sharedBadge();
      return local !== before;
    }
    // The saved file moved (a save from this page or another browser, or an outside change
    // with no draft): take it as the new base, with no reload.
    async function sharedBase(fallback) {
      const file = shared.file, had = !!bases[file];
      let fresh;
      try { fresh = await bridge.call('source', { file }); }
      catch (error) { if (had) throw error; fresh = { file, text: fallback ?? shared.shadow, revision: page.files[file], label: labelFor(file) }; }
      const text = had ? currentText(file) : null;
      bases[file] = fresh;
      if (file in page.files) page.files[file] = fresh.revision;
      const source = info(file); if (source && 'revision' in source) source.revision = fresh.revision;
      if (text !== null) { delete sourceDrafts[file]; setSource(file, text); }
      markChanges();
      return had && text === fresh.text;
    }
    // The file changed outside Copycat under a draft. As for a draft kept in one browser:
    // editing stops, the draft is kept, and the owner exports or discards it.
    function sharedConflict(on) {
      if (!on) {
        if (!shared.conflict) return;
        shared.conflict.remove(); shared.conflict = null; restored = false; message = 'The draft is on the current source again.'; failed = false;
        return;
      }
      if (shared.conflict) return;
      restored = true; failed = true; message = 'The source changed under the shared draft. Export it before starting new edits.';
      const label = labelFor(shared.file);
      shared.conflict = sharedDialog('Your source has changed', [`${label} was changed outside this editor after the shared draft was made. The draft is kept, here and for everyone else on this page.`,
        'Export saves the draft to a file. Discard drops it for everyone and shows the file as it is now.'],
      [['Export the draft', () => download('copycat-shared-draft.json', { file: shared.file, base: bases[shared.file]?.revision, text: currentText(shared.file) })],
        ['Discard the draft', async () => {
          try { const reply = await bridge.call('draft-discard', { file: shared.file, session: shared.session, rev: shared.rev }); sharedTake(reply); await sharedSettle(reply); }
          catch (error) { message = error.message; failed = true; }
          render();
        }]]);
    }
    // After an answer: follow a moved base, show or clear a conflict.
    async function sharedSettle(reply) {
      const file = shared.file;
      if (reply.conflict) return sharedConflict(true);
      if (reply.base !== bases[file]?.revision) {
        const clean = await sharedBase();
        if (clean && !busy) { message = 'This page was saved elsewhere. You are on the saved text now.'; failed = false; }
        if (shared.conflict) sharedConflict(false);
        render();
      } else if (shared.conflict) { sharedConflict(false); render(); }
    }
    // One exchange with the server at a time: send what changed here, or ask what changed there.
    // It waits while a redraw would get in the way (saving, an input method composing, the
    // Source view of this file open, a block being dragged); waiting is safe, because the
    // server moves a late change over whatever it missed.
    function sharedTick(force = false) {
      if (shared.queued && !force) return shared.running;
      shared.queued = true;
      const run = async () => {
        shared.queued = false;
        clearTimeout(shared.timer); clearTimeout(shared.soon); shared.soon = null;
        const file = shared.file;
        if (!shared.on || !liveState) return;
        if (bases[file] && (force || !(busy || shared.composing || modal?.file === file || moving?.active))) {
          try {
            if (!shared.inflight) {
              const text = currentText(file), splices = sharedSplices(shared.shadow, text);
              if (splices.length) {
                shared.inflight = { id: sharedId(), rev: shared.rev, splices };
                shared.mine.add(shared.inflight.id);
                // The kept draft names the change before it is sent, so a lost answer and a reload cannot apply it twice.
                clearTimeout(draftTimer); const value = draft();
                await (draftQueue = draftQueue.catch(() => {}).then(() => bridge.setDraft(empty(value) ? null : value)).catch(() => {}));
              }
            }
            const sent = shared.inflight;
            const reply = await bridge.call(sent ? 'draft-change' : 'draft-poll', { file, session: shared.session, epoch: shared.epoch, rev: sent ? sent.rev : shared.rev, ...(sent ? { id: sent.id, splices: sent.splices } : {}) });
            if (shared.offline) { shared.offline = false; if (message === shared.note) { message = ''; failed = false; } }
            sharedTake(reply, sent);
            await sharedSettle(reply);
          } catch (error) {
            // Keep working: the text is in this browser's kept draft, and the same change is sent again.
            if (!shared.offline) { shared.offline = true; shared.note = message = `${error.message} Your edits are kept in this browser and will be sent when the editor answers.`; failed = true; render(); }
          }
          host.dataset.shared = shared.offline ? 'offline' : 'on';
        }
        if (shared.on) shared.timer = setTimeout(() => sharedTick(), shared.offline ? 3000 : shared.inflight || (bases[file] && currentText(file) !== shared.shadow) ? 150 : document.hidden ? 4000 : 1000);
      };
      return shared.running = (shared.running || Promise.resolve()).catch(() => {}).then(run);
    }
    // Called on every change to the draft: a burst of typing goes out as one change.
    function sharedSoon() { if (shared.on && !shared.soon) shared.soon = setTimeout(() => { shared.soon = null; sharedTick(); }, 250); }
    // Before a save: everything typed here is in the shared draft, and nothing arrived that
    // the owner has not had in front of them in Review.
    async function sharedReady() {
      const file = shared.file, reviewed = currentText(file);
      await sharedTick(true);
      if (shared.inflight || currentText(file) !== shared.shadow) await sharedTick(true);
      if (shared.offline || shared.inflight || currentText(file) !== shared.shadow) throw new Error('The shared draft could not be brought up to date, so nothing was saved.');
      if (currentText(file) !== reviewed) throw new Error('The shared draft changed while you were reviewing it (someone else or the agent edited it). It is up to date now: review it and save again.');
    }
    const sharedLine = () => !shared.on ? '' : shared.offline ? ' · offline, edits kept here' : shared.others ? ` · ${shared.others} other${shared.others === 1 ? '' : 's'} here` : '';
    function sharedBadge() {
      if (strip.view) return renderStrip();
      const small = root.querySelector('.bar .context small');
      if (!small) return;
      small.querySelector('.shared')?.remove();
      const text = sharedLine();
      if (text) small.append(element('span', { class: 'shared', title: 'Everyone on this page works on one draft' }, text));
    }
    function sharedStop() { shared.on = false; clearTimeout(shared.timer); clearTimeout(shared.soon); shared.soon = null; delete host.dataset.shared; }
    // An agent's edit to the shared draft is made once, on the server, and arrives here as a
    // change like anyone's. Its card follows the server's record instead of this browser's.
    function sharedFates() {
      if (!shared.on) return;
      let news = false;
      for (const turn of chat.turns) for (const p of turn.proposals || []) {
        if (!p.shared || p.file !== shared.file) continue;
        const id = `${turn.id}:${p.key}`, was = `${!!chat.applied[id]}${!!chat.dismissed[id]}`;
        if (p.fate === 'undone') { delete chat.applied[id]; chat.dismissed[id] = true; }
        else if (!chat.dismissed[id]) chat.applied[id] = true;
        if (was !== `${!!chat.applied[id]}${!!chat.dismissed[id]}`) news = true;
      }
      if (news) { keepChat(); markChanges(); }
    }
    // A reply that carries proposals (the page's one-shot agent) is put into the shared draft
    // by the browser that asked, and only that one: any other would make the same edit again.
    const sharedSentKey = () => `${chatKey()}:asked`;
    function sharedAsked(turnId) {
      let list = [];
      try { list = JSON.parse(localStorage.getItem(sharedSentKey()) || '[]'); } catch { /* none */ }
      if (turnId && !list.includes(turnId)) { list = [...list, turnId].slice(-80); try { localStorage.setItem(sharedSentKey(), JSON.stringify(list)); } catch { /* storage blocked */ } }
      return list;
    }
    const sharedElsewhere = (turn, p) => sharedOwns(p.file) && !sharedAsked().some(id => id === turn.id || id === turn.requestId);
    async function startShared() {
      const cached = shared.cached, dropped = shared.dropped;
      shared.cached = null; shared.dropped = null;
      // A mirror set aside above is shown again only if the shared draft it mirrored is gone.
      const orphan = () => { if (dropped) sharedDialog('An earlier draft was found', [`This browser kept a draft of ${labelFor(dropped.file)} from an earlier version of the file, and the shared draft it belonged to is not on the server.`,
        'Export saves it to a file. Close carries on without it.'], [['Export that draft', () => download('copycat-recovered-draft.json', dropped)], ['Close', box => box.remove()]]); };
      const L = liveState;
      if (!L || !can('shared')) return orphan();
      const file = L.file, session = sharedId();
      let opened;
      try { opened = await bridge.call('draft-open', { file, session }); } catch { return orphan(); }
      const meta = cached?.file === file && cached.epoch === opened.epoch && Number.isInteger(cached.rev) && cached.rev <= opened.rev ? cached : null;
      if (!meta) orphan();
      const local = currentText(file), saved = bases[file].text;
      Object.assign(shared, { on: true, file, session, epoch: opened.epoch, rev: opened.rev, shadow: opened.text, inflight: null, offline: false });
      host.dataset.shared = 'on'; host.dataset.sharedRev = String(shared.rev);
      L.scope.addEventListener('compositionstart', () => { shared.composing = true; });
      L.scope.addEventListener('compositionend', () => { shared.composing = false; sharedSoon(); });
      const take = text => sharedTake({ text, rev: shared.rev, epoch: shared.epoch, others: opened.others });
      if (meta && sharedUnsent({ shared: meta })) {
        // Edits made here that the server never confirmed (it was out of reach, or the page
        // closed first): sent now against the revision they were made on.
        shared.rev = meta.rev; shared.shadow = meta.shadow ?? local;
        const again = meta.inflight;
        if (again && typeof again.id === 'string' && Array.isArray(again.splices) && again.rev === meta.rev) { shared.inflight = { id: again.id, rev: again.rev, splices: again.splices }; shared.mine.add(again.id); }
      } else if (meta || local === saved || local === opened.text) {
        // Nothing of its own here: the page shows the shared draft, whoever made it.
        if (local !== opened.text) { shared.shadow = local; take(opened.text); if (opened.dirty && !message) { message = 'This page has a shared draft in progress. Save all keeps it as shown; Review lists the changes first.'; failed = false; } }
      } else if (opened.dirty) {
        // A draft kept in this browser from before drafts were shared, and a shared draft made
        // meanwhile elsewhere: the parts of this one that the other has not touched are
        // merged in; the rest is offered as a file.
        const theirs = spliceLines(saved, opened.text) || [], mine = (spliceLines(saved, local) || [spliceOf(saved, local)]).filter(s => !theirs.some(t => t.at === s.at && t.remove === s.remove && t.insert === s.insert));
        let unmerged = [];
        if (mine.length) {
          const id = sharedId(); shared.mine.add(id);
          const reply = await bridge.call('draft-change', { file, session, epoch: opened.epoch, rev: opened.baseRev, id, splices: mine }).catch(() => null);
          unmerged = reply ? mine.filter((s, i) => reply.results?.[i] !== 'made') : mine;
          opened = await bridge.call('draft-open', { file, session }).catch(() => opened);
        }
        Object.assign(shared, { rev: opened.rev, shadow: local });
        take(opened.text);
        if (unmerged.length) sharedDialog('Part of your earlier draft was not merged', [`This browser held a draft of ${labelFor(file)} from before drafts were shared, and the same lines have since been changed in the shared draft.`,
          'Export keeps your earlier draft as a file. Close carries on with the shared draft.'],
        [['Export my earlier draft', () => download('copycat-earlier-draft.json', { file, text: local, unmerged: unmerged.map(s => s.insert) })], ['Close', box => box.remove()]]);
        else { message = 'The draft kept in this browser was merged into the shared draft. Review it before saving to source.'; failed = false; }
      }
      // Otherwise: a draft kept in this browser and none on the server. It becomes the shared
      // draft with the first change sent, here.
      await sharedTick(true);
    }

    // ------------------------------------------------------------ markers
    // A ¶ in the margin of the block under the pointer (or holding the caret). Clicking
    // it opens a note box at that block; the note goes to the chat with the block as
    // the place to start from. It points the agent; it does not limit what it may edit.
    const BLOCKS = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,figcaption,dd,dt,summary';
    let marker = null, adder = null, markerBlock = null, note = null;
    const blockOf = node => {
      const el = node?.nodeType === 1 ? node : node?.parentElement;
      const span = el?.closest?.('.copycat-text');
      const drawn = liveState?.scope.contains(el) ? el.closest('[data-block]') : null;
      if (drawn) return { block: drawn, file: liveState.file };
      const block = (span || el)?.closest?.(BLOCKS);
      if (!block) return null;
      if (liveState?.scope.contains(block) && !liveState.kept.some(k => k.contains(block))) return { block, file: liveState.file };
      const b = bindings.find(b => b.span.isConnected && block.contains(b.span) && info(b.node.file)?.sourceView);
      return b ? { block, file: b.node.file } : null;
    };
    function placeMarker() {
      if (!marker || !markerBlock?.block.isConnected) { marker?.remove(); marker = null; adder?.remove(); return; }
      const rect = markerBlock.block.getBoundingClientRect();
      marker.style.left = `${Math.max(4, rect.left - 34)}px`;
      marker.style.top = `${Math.max(4, Math.min(innerHeight - 30, rect.top))}px`;
      if (adder?.isConnected) { adder.style.left = `${Math.max(4, rect.left - 64)}px`; adder.style.top = marker.style.top; }
      if (note) { note.box.style.left = `${Math.max(8, Math.min(innerWidth - 348, rect.left))}px`; note.box.style.top = `${Math.max(8, Math.min(innerHeight - 190, rect.bottom + 6))}px`; }
      mobilePlace();
    }
    function showMarker(target) {
      if (note || !(hasChat() || liveState) || previewing || modal || restored) return;
      if (!target) return;
      if (markerBlock?.block === target.block && marker?.isConnected) return;
      markerBlock = target;
      if (!marker) marker = button('¶', () => { if (moving?.done) { moving = null; return; } if (hasChat()) openNote(); }, { class: 'marker', title: 'Click to ask the agent about this spot. Drag to move it.', 'aria-label': 'Ask the agent, starting from this paragraph, or drag to move it', onPointerdown: startMove });
      if (!marker.isConnected) root.append(marker);
      if (liveState && liveState.scope.contains(target.block)) { if (!adder) adder = button('+', openInsert, { class: 'marker adder', title: 'Add a block below', 'aria-label': 'Add a block below this one', onPointerdown: event => event.preventDefault() }); if (!adder.isConnected) root.append(adder); }
      else { adder?.remove(); }
      placeMarker();
    }
    // Dragging the marker moves its block: a paragraph or list item by itself, a heading
    // with everything under it. The move is made in the draft Markdown.
    let moving = null;
    function startMove(event) {
      event.preventDefault();
      if (liveState?.deck) return deckStartMove(event);
      const el = liveState && markerBlock?.block.closest('[data-block]');
      if (!el || !liveState.scope.contains(el) || busy || previewing || note) return;
      moving = { el, x: event.clientX, y: event.clientY, active: false, at: null, line: null, pointer: event.pointerId };
      marker.setPointerCapture?.(event.pointerId);
      marker.addEventListener('pointermove', dragMove);
      marker.addEventListener('pointerup', dragEnd, { once: true });
      marker.addEventListener('pointercancel', dragEnd, { once: true });
    }
    function moveRange(blocks, index) {
      const block = blocks[index];
      let last = index;
      if (block.type === 'heading') while (blocks[last + 1] && !(blocks[last + 1].type === 'heading' && blocks[last + 1].level <= block.level)) last++;
      return [index, last];
    }
    function dragMove(event) {
      const m = moving; if (!m) return;
      if (!m.active) {
        if (Math.hypot(event.clientX - m.x, event.clientY - m.y) < 6) return;
        m.active = true;
        const { blocks } = M.parse(currentText(liveState.file), sourceOptions(liveState.file));
        m.blocks = blocks; m.range = moveRange(blocks, Number(m.el.dataset.block));
        m.dimmed = [...liveState.scope.querySelectorAll('[data-block]')].filter(e => Number(e.dataset.block) >= m.range[0] && Number(e.dataset.block) <= m.range[1]);
        m.dimmed.forEach(e => e.classList.add('copycat-moving'));
        m.line = element('div', { class: 'dropline' }); root.append(m.line);
        marker.classList.add('grabbing');
      }
      marker.style.left = `${event.clientX - 14}px`; marker.style.top = `${event.clientY - 14}px`;
      // Near the top or bottom edge the page scrolls under the drag.
      if (event.clientY < 70) scrollBy(0, -18); else if (event.clientY > innerHeight - 110) scrollBy(0, 18);
      const els = [...liveState.scope.querySelectorAll('[data-block]')];
      let before = els.find(e => { const r = e.getBoundingClientRect(); return event.clientY < r.top + r.height / 2; });
      const at = before ? Number(before.dataset.block) : m.blocks.length;
      m.at = at >= m.range[0] && at <= m.range[1] + 1 ? null : at;
      const edge = before ? before.getBoundingClientRect() : els.at(-1).getBoundingClientRect();
      const frame = liveState.scope.getBoundingClientRect();
      Object.assign(m.line.style, { display: m.at === null ? 'none' : 'block', left: `${frame.left}px`, width: `${frame.width}px`, top: `${(before ? edge.top : edge.bottom) - 2 + (before ? -4 : 4)}px` });
    }
    function dragEnd() {
      const m = moving; if (!m) return;
      marker.removeEventListener('pointermove', dragMove);
      marker.releasePointerCapture?.(m.pointer);
      if (!m.active) { moving = null; return; }       // a click: the button's own handler asks the agent
      m.done = true; setTimeout(() => { if (moving === m) moving = null; }, 0);
      m.line.remove(); m.dimmed.forEach(e => e.classList.remove('copycat-moving')); marker.classList.remove('grabbing');
      if (m.at === null) { placeMarker(); return; }
      const L = liveState, text = currentText(L.file), blocks = m.blocks, [first, last] = m.range;
      // Everything between blocks must be blank, or reordering could lose it.
      for (let i = 1; i < blocks.length; i++) if (text.slice(blocks[i - 1].end, blocks[i].start).trim()) { liveNote('This part of the page has content that cannot be moved here. Use the Source view.'); return; }
      const moved = blocks.slice(first, last + 1), rest = blocks.filter((_, i) => i < first || i > last);
      const target = blocks[m.at];
      const order = [...rest]; order.splice(target ? rest.indexOf(target) : rest.length, 0, ...moved);
      const piece = b => text.slice(b.start, b.end);
      let body = '';
      order.forEach((b, i) => { const a = order[i - 1]; body += (i ? (a.type === 'li' && b.type === 'li' && a.list === b.list ? '\n' : '\n\n') : '') + piece(b); });
      const next = text.slice(0, blocks[0].start) + body + text.slice(blocks.at(-1).end);
      if (M.parse(next, sourceOptions(L.file)).blocks.length !== blocks.length) { liveNote('That move would change the structure of the page. Use the Source view for it.'); return; }
      const words = piece(moved[0]);
      marker.remove(); marker = null; markerBlock = null;
      liveSet(next, 'move');
      flash(words);
    }
    function onPointer(event) {
      if (moving?.active) return;
      if (event.type === 'pointermove' && event.pointerType === 'touch') return;   // a finger scrolling is not a pointer resting on a block
      if (event.composedPath().includes(host) || event.composedPath().includes(chat.mount)) return;
      const target = blockOf(event.target);
      if (target) showMarker(target);
    }
    // The + beside the marker: a new block below this one, written into the draft.
    const INSERTS = [['Text', null], ['Heading', '## Heading'], ['Subheading', '### Subheading'], ['List', '- List item'], ['Quote', '> Quote'],
      ['Divider', '---'], ['Table', '| Column | Column |\n|---|---|\n| Cell | Cell |']];
    function openInsert() {
      if (note?.box.matches('.inserts')) return closeNote();   // the + opens and closes its menu
      if (liveState?.deck) return deckInsert();
      const L = liveState, el = markerBlock?.block.closest('[data-block]');
      if (!L || !el || busy || previewing) return;
      closeNote();
      const insert = source => {
        closeNote();
        if (source === 'image') return pickImage(Number(el.dataset.block));
        if (source === 'diagram') return pickDiagram(Number(el.dataset.block));
        const text = currentText(L.file), blocks = M.parse(text, sourceOptions(L.file)).blocks, block = blocks[Number(el.dataset.block)];
        if (!block) return;
        if (source === null) { L.pending = { offset: block.end, type: 'p', sep: '\n\n' }; drawLive(); return; }
        const after = blocks[blocks.indexOf(block) + 1];
        const tight = source.startsWith('- ') && block.type === 'li';
        const head = text.slice(0, block.end) + (tight ? '\n' : '\n\n');
        const tail = after ? (source.startsWith('- ') && after.type === 'li' ? '\n' : '\n\n') + text.slice(after.start) : text.slice(block.end);
        // The placeholder words are left selected, so typing replaces them.
        const words = /^(?:#{1,6} |- |> )(.*)$/.exec(source);
        const from = head.length + (words ? source.length - words[1].length : source.startsWith('|') ? 2 : 0);
        liveSet(head + source + tail, 'insert', from, words ? head.length + source.length : source.startsWith('|') ? from + 6 : from);
      };
      const names = Object.keys(containers());
      const layout = name => {
        closeNote();
        const text = currentText(L.file), block = M.parse(text, sourceOptions(L.file)).blocks[Number(el.dataset.block)];
        if (!block) return;
        const source = text.slice(block.start, block.end), inside = isContainer(block);
        const body = inside ? source.slice(source.indexOf('\n') + 1, source.lastIndexOf('\n')) : source;
        if (inside && block.name === name) return;
        liveSet(text.slice(0, block.start) + (name ? `::: ${name}\n${body}\n:::` : body) + text.slice(block.end), 'layout');
      };
      const box = element('div', { class: 'note inserts', role: 'menu', 'aria-label': 'Add a block below' },
        names.length ? [element('span', { class: 'sub label' }, 'Lay this block out as'), button('Plain', () => layout(null), { class: 'small quiet', role: 'menuitem', 'aria-label': 'Layout: plain' }),
          ...names.map(name => button(name[0].toUpperCase() + name.slice(1), () => layout(name), { class: 'small quiet', role: 'menuitem', 'aria-label': `Layout: ${name}` })),
          element('span', { class: 'sub label' }, 'Add below')] : null,
        [...INSERTS, ...(can('assets') ? [['Image', 'image']] : []), ...(can('diagrams') ? [['Diagram', 'diagram']] : [])].map(([label, source]) => button(label, () => insert(source), { class: 'small quiet', role: 'menuitem' })));
      note = { box };
      root.append(box); placeMarker(); box.querySelector('button').focus();
    }
    // ---- images: pasted, dropped or picked, stored beside the source and written as Markdown or deck HTML
    const IMAGE_MIME = /^image\/(png|jpeg|gif|webp)$/;
    const readDataUrl = file => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(new Error('That file could not be read.')); reader.onload = () => resolve(String(reader.result || '')); reader.readAsDataURL(file); });
    const readImage = async file => (await readDataUrl(file)).split(',')[1] || '';
    async function addDeckImages(files, target) {
      const L = liveState, images = [...files].filter(f => IMAGE_MIME.test(f.type));
      if (!L?.deck || !can('assets') || busy || previewing || L.broken) return false;
      if (!images.length) { if (files.length) liveNote('Only PNG, JPEG, GIF and WebP images can be added.'); return false; }
      let replaced = false;
      for (const file of images) {
        try {
          if (file.size > 8_000_000) throw new Error('That image is over 8 MB. Make it smaller first.');
          liveNote(`Adding ${file.name || 'the image'}…`);
          const { src } = await bridge.call('asset', { name: file.name || 'pasted', data: await readImage(file) });
          if (L.drawn !== currentText(L.file)) drawLive();
          if (!replaced && target?.kind === 'replace' && target.node) {
            replaced = true;
            liveSet(H.setAttr(L.drawn, target.node, 'src', src), 'image');
            message = 'Image replaced. Double-click it to describe it for people who cannot see it.'; failed = false; render();
            continue;
          }
          const html = `<figure class="deck-figure"><img src="${H.escapeAttr(src)}" alt="" style="max-width:100%;height:auto"></figure>`;
          const block = target?.blockEl ? deckBlock(target.blockEl) : null;
          let made;
          if (block && !block.el.matches('.deck-slide')) {
            const siblings = deckSiblings(block), pos = siblings.indexOf(block.node);
            const at = pos + (target?.position === 'before' ? 0 : 1);
            made = H.insertChild(L.drawn, block.node.parent, at, html);
            if (target?.position === 'before') target = { ...target, position: 'after' };
          } else {
            const slide = L.slides.find(s => s.el === target?.blockEl) || L.slides[deckIndex()];
            if (!slide) throw new Error('Could not find a slide to place that image in.');
            const inner = slide.el.querySelector('.deck-inner');
            const container = (inner && L.map.get(inner)) || slide.node;
            made = H.insertChild(L.drawn, container, H.elements(container).length, html);
          }
          if (made.error !== undefined) throw new Error(made.error || 'Could not place that image here.');
          liveSet(made.text, 'image');
          message = 'Image added. Double-click it to describe it for people who cannot see it.'; failed = false; render();
        } catch (error) { message = error.message; failed = true; render(); return false; }
      }
      return true;
    }
    async function addImages(files, target) {
      const L = liveState;
      if (L?.deck) return addDeckImages(files, typeof target === 'number' ? null : target);
      const images = [...files].filter(f => IMAGE_MIME.test(f.type));
      if (!L || !can('assets') || busy || previewing) return false;
      if (!images.length) { if (files.length) liveNote('Only PNG, JPEG, GIF and WebP images can be added.'); return false; }
      const spec = typeof target === 'number' || target == null ? { kind: 'insert', index: target, position: 'after' } : target;
      let index = spec.index, position = spec.position || 'after', replaced = false;
      for (const file of images) {
        try {
          if (file.size > 8_000_000) throw new Error('That image is over 8 MB. Make it smaller first.');
          liveNote(`Adding ${file.name || 'the image'}…`);
          const { src } = await bridge.call('asset', { name: file.name || 'pasted', data: await readImage(file) });
          const text = currentText(L.file), blocks = M.parse(text, sourceOptions(L.file)).blocks;
          if (!replaced && spec.kind === 'replace' && Number.isInteger(index) && blocks[index]) {
            const block = blocks[index], raw = text.slice(block.start, block.end);
            if (block.type === 'image' && IMAGE.test(raw)) {
              const [, alt] = IMAGE.exec(raw);
              replaced = true;
              liveSet(text.slice(0, block.start) + `![${alt}](${src})` + text.slice(block.end), 'image');
              message = 'Image replaced. Double-click it to describe it for people who cannot see it.'; failed = false; render();
              continue;
            }
            const oldSrc = spec.img?.getAttribute('src');
            if (oldSrc && raw.includes(`](${oldSrc})`)) {
              replaced = true;
              liveSet(text.slice(0, block.start) + raw.replace(`](${oldSrc})`, `](${src})`) + text.slice(block.end), 'image');
              message = 'Image replaced.'; failed = false; render();
              continue;
            }
          }
          const block = blocks[Math.min(Number.isInteger(index) ? index : blocks.length - 1, blocks.length - 1)];
          const source = `![](${src})`;
          let next;
          if (!block) next = source + '\n' + text;
          else if (position === 'before') {
            const prev = blocks[blocks.indexOf(block) - 1];
            next = (prev ? text.slice(0, prev.end) + '\n\n' : text.slice(0, block.start)) + source + '\n\n' + text.slice(block.start);
          } else {
            const after = blocks[blocks.indexOf(block) + 1];
            next = text.slice(0, block.end) + '\n\n' + source + (after ? '\n\n' + text.slice(after.start) : text.slice(block.end));
          }
          liveSet(next, 'image');
          if (Number.isInteger(index)) index++;
          position = 'after';
          message = 'Image added. Double-click it to describe it for people who cannot see it.'; failed = false; render();
        } catch (error) { message = error.message; failed = true; render(); return false; }
      }
      return true;
    }
    function pickImage(target) {
      const input = element('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: '' });
      input.addEventListener('change', () => addImages(input.files, target));
      input.click();
    }
    async function dropAsFeedback(files) {
      if (!canWork()) return false;
      const images = [...files].filter(f => IMAGE_MIME.test(f.type));
      if (!images.length) { if (files.length) liveNote('Only PNG, JPEG, GIF and WebP images can be attached.'); return false; }
      const attachments = [];
      for (const file of images.slice(0, 4)) {
        if (file.size > 8_000_000) { message = 'Each image must be 8 MB or smaller.'; failed = true; render(); return false; }
        attachments.push({ name: file.name || 'image', data: await readDataUrl(file) });
      }
      const evidence = { route: routeOf(), viewport: { width: innerWidth, height: innerHeight, ratio: devicePixelRatio }, scroll: { x: Math.round(scrollX), y: Math.round(scrollY) },
        page: { title: document.title.slice(0, 300) }, attachments };
      sendAsWork({ evidence });
      return true;
    }
    // A Toucan canvas as a picture in the page: choose one, and Toucan exports it.
    function insertImage(index, src, alt) {
      const L = liveState, text = currentText(L.file), blocks = M.parse(text, sourceOptions(L.file)).blocks;
      const block = blocks[Math.min(Number.isInteger(index) ? index : blocks.length - 1, blocks.length - 1)], after = block && blocks[blocks.indexOf(block) + 1];
      const source = `![${alt}](${src})`;
      if (text.includes(`](${src})`)) { drawLive(); liveNote('That diagram is already on the page; its picture was refreshed. Reload to see the new one.'); return; }
      liveSet(block ? text.slice(0, block.end) + '\n\n' + source + (after ? '\n\n' + text.slice(after.start) : text.slice(block.end)) : source + '\n' + text, 'image');
    }
    async function pickDiagram(index) {
      closeNote();
      const list = element('div', { class: 'list' }, element('p', { class: 'sub', role: 'status' }, 'Asking Toucan for its canvases…'));
      const box = element('div', { class: 'note diagrams', role: 'dialog', 'aria-label': 'Add a diagram from Toucan' }, element('span', { class: 'eyebrow' }, 'Diagram from Toucan'), list,
        element('div', { class: 'row' }, button('Cancel', closeNote, { class: 'quiet small' })));
      note = { box }; root.append(box); placeMarker();
      try {
        const { diagrams } = await bridge.call('diagrams');
        if (note?.box !== box) return;
        list.replaceChildren(...(diagrams.length ? diagrams.slice(0, 40).map(d => button(d.title, async event => {
          event.target.textContent = 'Exporting…';
          try { const made = await bridge.call('diagram', { name: d.name }); closeNote(); insertImage(index, made.src, made.alt); message = 'Diagram added. Choose it again from this menu to refresh it after the canvas changes.'; failed = false; render(); }
          catch (error) { list.replaceChildren(element('div', { class: 'notice error', role: 'alert' }, error.message)); }
        }, { class: 'small quiet', title: d.description || d.name })) : [element('p', { class: 'sub' }, 'Toucan has no canvases yet.')]));
      } catch (error) { list.replaceChildren(element('div', { class: 'notice error', role: 'alert' }, error.message)); }
    }
    const blockIndexAt = node => { const el = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('[data-block]'); return el && liveState?.scope.contains(el) ? Number(el.dataset.block) : null; };
    const dropUi = { line: null, badge: null, img: null };
    function clearDropIndicator() {
      dropUi.line?.remove(); dropUi.line = null;
      dropUi.badge?.remove(); dropUi.badge = null;
      dropUi.img?.classList.remove('copycat-drop-replace'); dropUi.img = null;
    }
    function showDropIndicator(target) {
      clearDropIndicator();
      if (!target) return;
      if (target.kind === 'replace' && target.img) {
        dropUi.img = target.img;
        target.img.classList.add('copycat-drop-replace');
        const r = target.img.getBoundingClientRect();
        dropUi.badge = element('div', { class: 'copycat-drop-badge', 'data-drop-indicator': 'replace' }, 'Drop to replace image');
        Object.assign(dropUi.badge.style, { left: `${Math.max(8, Math.min(innerWidth - 180, r.left + r.width / 2 - 76))}px`, top: `${Math.max(8, r.top + 8)}px` });
        document.documentElement.append(dropUi.badge);
        return;
      }
      if (target.kind === 'insert' && target.blockEl) {
        const r = target.blockEl.getBoundingClientRect();
        const y = Math.max(4, Math.min(innerHeight - 8, target.position === 'before' ? r.top - 2 : r.bottom + 2));
        dropUi.line = element('div', { class: 'copycat-drop-line', 'data-drop-indicator': target.position });
        Object.assign(dropUi.line.style, { left: `${Math.max(8, r.left)}px`, top: `${y}px`, width: `${Math.max(40, Math.min(innerWidth - 16, r.width))}px` });
        dropUi.badge = element('div', { class: 'copycat-drop-badge' }, 'Drop image here');
        Object.assign(dropUi.badge.style, { left: `${Math.max(8, Math.min(innerWidth - 150, r.left + r.width / 2 - 60))}px`, top: `${Math.max(8, y - 28)}px` });
        document.documentElement.append(dropUi.line, dropUi.badge);
        return;
      }
      if (target.kind === 'feedback') {
        dropUi.badge = element('div', { class: 'copycat-drop-badge', 'data-drop-indicator': 'feedback' }, 'Drop image to attach to feedback');
        Object.assign(dropUi.badge.style, { left: '50%', transform: 'translateX(-50%)', bottom: 'calc(24px + var(--cc-kb,0px))' });
        document.documentElement.append(dropUi.badge);
      }
    }
    function resolveDropTarget(event) {
      const path = event.composedPath();
      if (path.includes(host) || (chat.mount && path.includes(chat.mount)) || (strip.mount && path.includes(strip.mount))) return null;
      const L = liveState;
      if (L && can('assets') && !busy && !previewing && !L.broken && L.scope.contains(event.target)) {
        const img = event.target?.tagName === 'IMG' ? event.target : event.target?.closest?.('img');
        if (img && L.scope.contains(img)) {
          if (L.deck) {
            const node = L.map.get(img);
            if (node) return { kind: 'replace', img, node, blockEl: img.closest('[data-block]') };
          } else {
            const blockEl = img.closest('[data-block]');
            if (blockEl && L.scope.contains(blockEl)) return { kind: 'replace', img, blockEl, index: Number(blockEl.dataset.block) };
          }
        }
        let blockEl = (event.target?.nodeType === 1 ? event.target : event.target?.parentElement)?.closest?.('[data-block]');
        if (blockEl && !L.scope.contains(blockEl)) blockEl = null;
        if (L.deck) {
          if (blockEl?.matches('.deck-slide')) {
            const kids = [...blockEl.querySelectorAll('[data-block]')].filter(el => el !== blockEl && el.closest('[data-block]') === el);
            let best = null, bestDist = Infinity;
            for (const kid of kids) {
              const r = kid.getBoundingClientRect();
              const d = Math.abs(event.clientY - (r.top + r.height / 2));
              if (d < bestDist) { bestDist = d; best = kid; }
            }
            if (best) blockEl = best;
          }
          if (!blockEl) blockEl = L.slides[deckIndex()]?.el || null;
          if (!blockEl) return null;
          const r = blockEl.getBoundingClientRect();
          const position = blockEl.matches('.deck-slide') ? 'after' : (event.clientY < r.top + r.height / 2 ? 'before' : 'after');
          return { kind: 'insert', blockEl, position };
        }
        if (!blockEl) {
          const all = [...L.scope.querySelectorAll('[data-block]')];
          if (all.length) {
            let best = all[all.length - 1], bestDist = Infinity;
            for (const el of all) {
              const r = el.getBoundingClientRect();
              const d = Math.abs(event.clientY - (r.top + r.height / 2));
              if (d < bestDist) { bestDist = d; best = el; }
            }
            blockEl = best;
          }
        }
        if (!blockEl) return { kind: 'insert', index: null, position: 'after', blockEl: L.scope };
        const r = blockEl.getBoundingClientRect();
        return { kind: 'insert', blockEl, index: Number(blockEl.dataset.block), position: event.clientY < r.top + r.height / 2 ? 'before' : 'after' };
      }
      if (!L && canWork()) return { kind: 'feedback' };
      return null;
    }
    function onPaste(event) {
      const files = [...(event.clipboardData?.files || [])];
      if (!files.some(f => f.type.startsWith('image/')) || event.composedPath().includes(host) || (chat.mount && event.composedPath().includes(chat.mount)) || (strip.mount && event.composedPath().includes(strip.mount))) return;
      if (!liveState || !can('assets')) return;
      event.preventDefault();
      if (liveState.deck) {
        const el = (document.getSelection()?.anchorNode?.nodeType === 1 ? document.getSelection()?.anchorNode : document.getSelection()?.anchorNode?.parentElement)?.closest?.('[data-block]');
        addImages(files, el && liveState.scope.contains(el) ? { kind: 'insert', blockEl: el, position: 'after' } : null);
      } else {
        addImages(files, blockIndexAt(document.getSelection()?.anchorNode));
      }
    }
    function onDragOver(event) {
      if (![...(event.dataTransfer?.types || [])].includes('Files')) return;
      const target = resolveDropTarget(event);
      if (!target) { clearDropIndicator(); return; }
      event.preventDefault();
      showDropIndicator(target);
    }
    function onDragLeave(event) {
      if (!event.relatedTarget || event.relatedTarget === document.documentElement) clearDropIndicator();
    }
    function onDrop(event) {
      clearDropIndicator();
      if (!event.dataTransfer?.files?.length) return;
      const target = resolveDropTarget(event);
      if (!target) return;
      event.preventDefault();
      if (target.kind === 'feedback') { dropAsFeedback(event.dataTransfer.files); return; }
      addImages(event.dataTransfer.files, target);
    }
    // The words read out in place of an image.
    function describeImage(event) {
      if (liveState?.deck) return deckDescribe(event);
      const L = liveState, el = (event.target?.nodeType === 1 ? event.target : null)?.closest?.('[data-block]');
      if (!L || !el || !L.scope.contains(el) || busy || previewing || !(event.target.tagName === 'IMG')) return;
      const text = currentText(L.file), block = M.parse(text, sourceOptions(L.file)).blocks[Number(el.dataset.block)];
      const source = block && text.slice(block.start, block.end);
      if (!block || block.type !== 'image' || !IMAGE.test(source)) return;
      const [, alt, src] = IMAGE.exec(source);
      const next = prompt('Describe this image for people who cannot see it', alt);
      if (next === null || next === alt) return;
      liveSet(text.slice(0, block.start) + `![${next.replace(/[\[\]\n]/g, ' ').trim()}](${src})` + text.slice(block.end), 'image');
    }
    function closeNote() { note?.box.remove(); note = null; markerBlock?.block.classList.remove('copycat-marked'); }
    function openNote(selected = null) {
      if (!markerBlock) return;
      closeNote();
      const { block, file } = markerBlock;
      block.classList.add('copycat-marked');
      const area = element('textarea', { rows: '3', 'aria-label': 'Note for the agent at this spot', placeholder: selected ? 'What should happen to the selected words?' : 'What should happen here? The agent starts from this spot and can change anything on the page.' });
      const send = async () => {
        const text = area.value.trim();
        if (!text || (chat.sending && !chat.live)) return;
        chat.focus = selected ? { quote: selected, file } : { quote: normalize(block.innerText).slice(0, 2000), file, marker: true };
        closeNote();
        if (!chat.open) { chat.open = true; keepChat(); render(); await loadChat(); }
        chat.composer = text;
        await sendChat(text);
      };
      area.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); send(); }
        if (event.key === 'Escape') closeNote();
      });
      const box = element('div', { class: 'note', role: 'dialog', 'aria-label': 'Note at this spot' }, area,
        element('div', { class: 'row' }, button(chat.sending && !chat.live ? 'Agent is busy…' : selected ? 'Ask about this' : 'Ask from here', send, { class: 'primary small', ...(chat.sending && !chat.live ? { disabled: '' } : {}) }),
          button('Cancel', closeNote, { class: 'quiet small' })));
      note = { box };
      root.append(box); placeMarker(); area.focus();
    }

    // ------------------------------------------------------------ step through changes
    // (review flow) A walk over the blocks of a live page that differ from the saved source,
    // in page order: who changed each one, with Keep and Undo, without the Review panel.
    // Nothing about the walk is kept but the text of the block it is on: the list is worked
    // out from the draft each time it is shown and again before every action, so a draft
    // that changes underneath (typing, an agent's edit, an undo) never leaves it pointing
    // at the wrong block.
    const flowStyle = `
      .stepper{position:fixed;z-index:2147483646;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;flex-wrap:wrap;width:max-content;max-width:min(720px,calc(100vw - 16px));padding:7px 9px 7px 12px;background:#fbfcf8;border:1px solid #cad3c7;border-radius:12px;box-shadow:0 4px 30px #182b2220;font-size:13px}
      .stepper button{padding:5px 10px}.stepper .count{font-weight:600;min-width:54px;text-align:center}.stepper .who{flex:1 1 230px;min-width:0;color:#3f5247;overflow-wrap:anywhere}.stepper .who b{color:#205e48}.stepper .who .ask{display:block;font-size:11px;color:#5a6b61;max-height:3em;overflow:hidden}.stepper .who .warn{display:block;font-size:12px;color:#a13c26}
      @media(min-width:701px){.stepper{left:calc(50% + (var(--cc-chat-left,0px) - var(--cc-chat-right,0px))/2)}}`;
    const flowPageStyle = `.copycat-step{outline:2px solid #e4b93a;outline-offset:6px;border-radius:3px;scroll-margin:96px}html.copycat-preview .copycat-step{outline:none}`;
    root.append(element('style', {}, flowStyle));
    for (const old of document.querySelectorAll('style[data-copycat-flow]')) old.remove();
    document.head.append(element('style', { 'data-copycat-flow': 'step' }, flowPageStyle));
    let step = null;               // { source, hint, note, restore } while the walk is open
    const stepKept = new Set();    // the text of blocks the owner has looked at and kept, for this visit
    // The changed blocks as they are now, in page order: the same test markChanges applies.
    function stepEntries() {
      const L = liveState;
      if (!L || !M || !bases[L.file]) return [];
      const saved = bases[L.file].text;
      if (currentText(L.file) === saved) return [];
      if (L.drawn !== currentText(L.file)) drawLive();
      if (L.deck) return deckStepEntries();
      const text = currentText(L.file), blocks = M.parse(text, sourceOptions(L.file)).blocks;
      const made = [];
      for (const turn of chat.turns) for (const p of turn.proposals || []) if (chat.applied[`${turn.id}:${p.key}`] && p.file === L.file)
        made.push({ turn, p, lines: p.replace.split('\n').map(line => line.trim()).filter(line => line.length > 8) });
      const out = [];
      for (const el of L.scope.querySelectorAll('[data-block]')) {
        const index = Number(el.dataset.block), block = blocks[index];
        if (!block) continue;
        const source = text.slice(block.start, block.end);
        if (saved.includes(source)) continue;
        const bare = source.replace(/^\s*(?:[-*+]|\d+[.)]|#{1,6}|>)\s+/, '');
        out.push({ el, index, block, source, text, blocks, by: made.filter(m => m.lines.some(line => source.includes(line) || line.includes(bare))) });
      }
      return out;
    }
    const stepList = () => stepEntries().filter(e => !stepKept.has(e.source));
    // Where the walk is in a fresh list: the block with the remembered text (the nearest one,
    // if two read the same), else whatever now stands at the remembered place.
    function stepAt(list) {
      if (!list.length) return -1;
      const same = list.map((e, i) => e.source === step.source ? i : -1).filter(i => i >= 0);
      return same.length ? same.sort((a, b) => Math.abs(a - step.hint) - Math.abs(b - step.hint))[0] : Math.max(0, Math.min(step.hint, list.length - 1));
    }
    // What a changed block was in the saved source: { was } its saved text, { added } when
    // nothing saved resembles it, or { unclear } when that cannot be told (it was split from
    // or joined with another block). Saved and current blocks are lined up; a block that
    // is in neither's common part is paired with the one saved block that shares its words,
    // or failing that with the block it replaced in place.
    function stepSaved(entry) {
      const saved = bases[liveState.file].text;
      const lines = (text, blocks) => blocks.map(b => JSON.stringify(text.slice(b.start, b.end))).join('\n');
      const sets = new Map();
      const words = text => sets.get(text) || sets.set(text, new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1))).get(text);
      const near = (a, b) => { const x = words(a), y = words(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.max(1, Math.min(x.size, y.size)) >= 0.4; };
      const gone = [], here = [];
      let at = 0;
      for (const segment of M.diffLines(lines(saved, liveState.deck ? deckSlideNodes(saved) : M.parse(saved, sourceOptions(liveState.file)).blocks), lines(entry.text, entry.blocks))) {
        if (segment.same) { at += segment.same.filter(Boolean).length; continue; }
        const before = segment.before.filter(Boolean).map(line => JSON.parse(line)), after = segment.after.filter(Boolean).map(line => JSON.parse(line));
        gone.push(...before);
        after.forEach((source, k) => here.push({ source, index: at + k, inPlace: before.length === after.length ? before[k] : null }));
        at += after.length;
      }
      const others = here.filter(h => h.index !== entry.index);
      const from = gone.filter(source => near(entry.source, source));
      if (from.length > 1 || (from.length && others.some(h => near(h.source, from[0])))) return { unclear: true };
      if (from.length) return { was: from[0] };
      const inPlace = here.find(h => h.index === entry.index)?.inPlace ?? null;
      return inPlace !== null && !others.some(h => near(h.source, inPlace)) ? { was: inPlace } : { added: true };
    }
    // Puts a block back as it is in the saved source; a block that is new is taken out.
    function stepRestore(entry) {
      const { text, block, blocks, index } = entry, origin = stepSaved(entry), before = blocks[index - 1], after = blocks[index + 1];
      if (origin.unclear) return false;
      liveState.pending = null;
      liveSet(origin.added ? (before ? text.slice(0, before.end) + text.slice(block.end) : after ? text.slice(0, block.start) + text.slice(after.start) : text.slice(0, block.start) + text.slice(block.end))
        : text.slice(0, block.start) + origin.was + text.slice(block.end), 'step');
      return true;
    }
    function renderStepper(move = false) {
      const focused = root.activeElement?.closest?.('.stepper') ? root.activeElement.dataset.act : null;
      root.querySelector('.stepper')?.remove();
      for (const el of document.querySelectorAll('.copycat-step')) el.classList.remove('copycat-step');
      if (!step || !liveState) { step = null; return; }
      if (modal) return;
      const all = stepEntries();
      // Saved, or everything undone: there is nothing left to walk.
      if (!all.length && !move) { step = null; return; }
      const list = all.filter(e => !stepKept.has(e.source)), at = stepAt(list), entry = list[at], unit = liveState.deck ? 'slide' : 'block';
      const off = busy || restored || previewing ? { disabled: '' } : {};
      const act = (name, label, action, extra = {}) => button(label, action, { class: 'small', 'data-act': name, ...extra });
      const box = element('section', { class: 'stepper', role: 'group', 'aria-label': 'Step through changes' });
      if (!entry) {
        box.append(...[element('span', { class: 'who', role: 'status' }, all.length ? `You have been through all ${all.length} changed ${all.length === 1 ? unit : `${unit}s`}.` : `No changed ${unit}s are left.`),
          all.length ? act('again', 'Start again', () => { stepKept.clear(); step.hint = 0; renderStepper(true); }) : null].filter(Boolean));
      } else {
        step.source = entry.source; step.hint = at;
        entry.el.classList.add('copycat-step');
        if (move && liveState.deck) deckGo(entry.index); else if (move) entry.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        const last = entry.by.at(-1), origin = last ? {} : stepSaved(entry);
        const UNCLEAR = `It was split from or joined with another ${unit}, so it has no saved text of its own. Take it back with Ctrl+Z, or revert it in Review.`;
        const who = last
          ? [element('b', {}, 'Agent'), ` · ${last.p.reason || 'an edit'}${entry.by.length > 1 ? ` · and ${entry.by.length - 1} more here` : ''}`,
            element('span', { class: 'ask' }, `${last.turn.comment ? 'From your comment' : last.turn.routine ? 'From the routine' : 'From your request'}: “${(last.turn.user || '').slice(0, 160)}”`)]
          : [element('b', {}, 'You'), origin.added ? ` · added this ${unit}` : ` · changed this ${unit}`, origin.unclear ? element('span', { class: 'ask' }, UNCLEAR) : null];
        box.append(...[
          act('prev', '‹', () => stepMove(-1), { 'aria-label': 'Previous change', title: 'Previous change (Alt+↑)' }),
          element('span', { class: 'count', role: 'status', 'aria-live': 'polite' }, `${at + 1} of ${list.length}`),
          act('next', '›', () => stepMove(1), { 'aria-label': 'Next change', title: 'Next change (Alt+↓)' }),
          element('span', { class: 'who' }, who, step.note ? element('span', { class: 'warn', role: 'alert' }, step.note) : null),
          act('keep', 'Keep', () => stepKeep(entry.source), { title: 'Keep this change and move on (Alt+K)', 'aria-label': 'Keep this change' }),
          list.length > 1 ? act('keepall', 'Keep all', () => { stepKeepAll(); closeStepper(); }, { title: 'Keep every change and stop stepping through them', 'aria-label': 'Keep every change' }) : null,
          act('undo', 'Undo', () => stepUndo(entry.source), { title: last ? 'Take back this edit by the agent (Alt+U)' : origin.added ? `Remove this ${unit} (Alt+U)` : `Put back the saved text of this ${unit} (Alt+U)`, 'aria-label': 'Undo this change', ...(origin.unclear ? { disabled: '' } : off) }),
          step.restore === entry.source ? act('restore', 'Restore saved text', () => stepUndo(entry.source, true), off) : null].filter(Boolean));
      }
      box.append(act('review', 'Review', () => { panel = 'review'; render(); }, { class: 'small quiet', title: 'List every change, and save', 'aria-label': 'Open the Review panel' }),
        act('close', '×', closeStepper, { class: 'small quiet', 'aria-label': 'Close the change walk' }));
      root.append(box);
      if (focused) (box.querySelector(`[data-act="${focused}"]:not([disabled])`) || box.querySelector('[data-act="next"],[data-act="close"]'))?.focus();
    }
    function openStepper() {
      if (!liveState || !stepEntries().length) return false;
      if (!step) step = { source: null, hint: 0, note: '', restore: null };
      render(); renderStepper(true);
      return true;
    }
    function closeStepper() { step = null; render(); }
    // Every change is kept as it stands: nothing is left to step through on this visit.
    function stepKeepAll() { if (liveState) for (const entry of stepEntries()) stepKept.add(entry.source); }
    function toggleStepper() { if (step) closeStepper(); else openStepper(); }
    function stepMove(delta) {
      const list = stepList(); if (!step || !list.length) return renderStepper(true);
      const to = (stepAt(list) + delta + list.length) % list.length;
      Object.assign(step, { source: list[to].source, hint: to, note: '', restore: null });
      renderStepper(true);
    }
    // Keep and Undo name the block by its text as the control showed it. If that block has
    // since changed or gone, nothing is done and the control shows what is there now.
    function stepKeep(source) {
      if (!step) return;
      const list = stepList(), entry = list[stepAt(list)];
      if (entry && entry.source === source && step.source === source) { stepKept.add(source); step.note = ''; step.restore = null; }
      renderStepper(true);
    }
    function stepUndo(source, toSaved = false) {
      if (!step || busy || restored || previewing) return;
      const list = stepList(), entry = list[stepAt(list)];
      if (!entry || entry.source !== source || step.source !== source) return renderStepper(true);
      step.note = ''; step.restore = null;
      const last = entry.by.at(-1);
      if (last && !toSaved) {
        // One edit per press, the latest first, through the same undo the chat offers.
        undoProposal(last.turn.id, last.p.key);
        if (chat.applied[`${last.turn.id}:${last.p.key}`]) { step.note = 'This text has changed since the agent wrote it, so that edit cannot be taken back on its own.'; step.restore = source; }
      } else if (!stepRestore(entry)) step.note = 'This block was split from or joined with another, so it has no saved text of its own. Take it back with Ctrl+Z, or revert it in Review.';
      renderStepper(true);
    }
    // Keys for the review-flow features; true when the key was used.
    function flowKey(event) {
      if (!liveState || modal) return false;
      const typing = event.composedPath().some(n => ['TEXTAREA', 'INPUT', 'SELECT'].includes(n.tagName));
      const alt = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      if (alt && !typing && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        if (step) stepMove(event.key === 'ArrowDown' ? 1 : -1);
        else if (!openStepper()) liveNote(liveState.deck ? 'There are no changed slides to step through.' : 'There are no changed blocks to step through.');
        return true;
      }
      if (alt && step && !typing && (event.code === 'KeyK' || event.code === 'KeyU')) {
        event.preventDefault();
        if (event.code === 'KeyK') stepKeep(step.source); else stepUndo(step.source);
        return true;
      }
      if ((event.ctrlKey || event.metaKey) && event.altKey && !event.shiftKey && event.code === 'KeyF' && !typing && sourceOptions(liveState.file).footnotes) { event.preventDefault(); liveFootnote(); return true; }
      if (event.key === 'Escape' && srcBox) { closeBlockSource(true); return true; }
      if (event.key === 'Enter' && !typing && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.isComposing
        && document.activeElement?.matches?.(SOURCE_BLOCKS) && sourceTarget(document.activeElement)) { event.preventDefault(); openBlockSource(sourceTarget(document.activeElement)); return true; }
      if (event.key === 'Escape' && step && !note && !panel && !root.querySelector('.composer')) { closeStepper(); return true; }
      return false;
    }
    function flowClose() {
      step = null; root.querySelector('.stepper')?.remove();
      for (const el of document.querySelectorAll('.copycat-step')) el.classList.remove('copycat-step');
      for (const sheet of document.querySelectorAll('style[data-copycat-flow]')) sheet.remove();
      closeBlockSource();
      window.removeEventListener('scroll', placeBlockSource, true); window.removeEventListener('resize', placeBlockSource);
      document.removeEventListener('click', onSourceClick); document.removeEventListener('dblclick', onSourceDouble);
    }

    // ------------------------------------------------------------ comment threads
    // (review flow) A comment is a conversation: its replies in order with who and when, and
    // a reply box. The owner's reply is stored on the comment; with a live agent it also
    // hands the comment back, and the agent is given the thread so far (src/chat.js), so it
    // carries on the same piece of work and answers there.
    const threadStyle = `
      .said{margin-top:4px}.reply time,.said time{font-variant-numeric:tabular-nums}.reply.you{background:#fff}
      .replybox{margin-top:10px}.replybox textarea{resize:none;padding:7px 9px;font-size:13px}.replybox .row{align-items:center;margin-top:6px}.replybox .sub{flex:1 1 140px;font-size:11px}`;
    root.append(element('style', {}, threadStyle));
    const replyDrafts = new Map();   // comment id -> a reply being written, kept across redraws of the panel
    let replyFocus = null, replySending = null;
    const when = iso => { const date = new Date(iso); return Number.isNaN(date.getTime()) ? '' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
    const stamp = iso => iso && when(iso) ? [' · ', element('time', { datetime: iso }, when(iso))] : [];
    const turnOn = (c, batch) => chat.turns.some(t => (batch ? t.comments?.includes(c.id) : t.comment === c.id) && (t.status === 'running' || t.status === 'queued'));
    // Waiting on the agent: open, and the last word on it is not the agent's.
    const waitingComments = () => comments.filter(c => c.status !== 'resolved' && (c.replies || []).at(-1)?.author !== 'agent');
    function commentThread(c) {
      return [c.createdAt ? element('div', { class: 'meta said' }, 'You', stamp(c.createdAt)) : null,
        ...(c.replies || []).map(r => element('div', { class: `reply ${r.author === 'agent' ? 'agent' : 'you'}` }, element('span', { class: 'meta' }, r.author === 'agent' ? 'Agent' : 'You', stamp(r.at)), r.text))];
    }
    function commentReply(c) {
      // A comment handed over with all the others shows the same line as one handed over alone.
      const working = turnOn(c, true) && !turnOn(c, false) ? element('div', { class: 'sub', role: 'status' }, '● The agent is working on this…') : null;
      if (c.status === 'resolved') return working;
      const live = chat.live && hasChat();
      const area = element('textarea', { rows: '2', 'aria-label': `Reply on comment: ${c.text.slice(0, 30)}`, placeholder: live ? 'Reply, and the agent picks this up again' : 'Reply' });
      area.value = replyDrafts.get(c.id) || '';
      const note = element('span', { class: 'sub', role: 'status' }, live ? 'The agent gets the whole thread and answers here.' : '');
      const send = async () => {
        const text = area.value.trim();
        if (!text) { note.textContent = 'Write the reply first.'; return; }
        if (replySending) return;
        replySending = c.id; replyFocus = null;
        const stored = await commentOp({ op: 'reply', id: c.id, text });
        replySending = null;
        if (!stored) return;                       // the panel shows why; the words stay in the box
        replyDrafts.delete(c.id);
        if (live && !busy && !restored) {
          const short = text.length > 140 ? `${text.slice(0, 140)}…` : text;
          const sent = await sendChat(`Reply on a comment: ${short}`, { comment: c.id, keepComposer: true, selection: c.quote && c.quote.length > 3 && c.file ? { quote: c.quote, file: c.file } : undefined });
          if (!sent) { message = `Your reply is saved on the comment, but the agent did not take it: ${chat.notice || 'try Ask agent.'}`; failed = true; }
        }
        render();
      };
      area.addEventListener('input', () => { if (area.value) replyDrafts.set(c.id, area.value); else replyDrafts.delete(c.id); });
      area.addEventListener('focus', () => { replyFocus = c.id; });
      area.addEventListener('blur', () => { if (area.isConnected && replyFocus === c.id) replyFocus = null; });
      area.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); send(); } });
      // The panel is rebuilt whenever anything changes; whoever was writing a reply keeps their place.
      if (replyFocus === c.id) queueMicrotask(() => { if (area.isConnected && root.activeElement !== area) { area.focus(); area.setSelectionRange(area.value.length, area.value.length); } });
      return element('div', { class: 'replybox' }, working, area,
        element('div', { class: 'row' }, button(replySending === c.id ? 'Sending…' : 'Reply', send, { class: 'small', 'aria-label': `Send reply on comment: ${c.text.slice(0, 30)}`, ...(replySending ? { disabled: '' } : {}) }), note));
    }
    // One request for every open comment that is waiting on the agent: the shipped "comments" routine.
    function commentTools() {
      if (!chat.live || !hasChat()) return [];
      const waiting = waitingComments().length, running = chat.turns.some(t => t.routine === 'comments' && (t.status === 'running' || t.status === 'queued'));
      return [element('div', { class: 'row' },
        button(running ? 'Working through the comments…' : `Send all open comments${waiting ? ` · ${waiting}` : ''}`, () => runRoutine('comments'),
          { class: 'small', title: 'Hand every open comment that is waiting on the agent to it, in one request', ...(waiting && !running && !busy && !restored ? {} : { disabled: '' }) }),
        !waiting && !running ? element('span', { class: 'sub' }, 'No open comment is waiting on the agent.') : null)];
    }

    // ------------------------------------------------------------ block source
    // (review flow) The blocks a live page cannot draw itself are shown as the build made
    // them (.copycat-opaque: a figure from data, a ::: block, code, a lone image) or as raw
    // text (pre.copycat-raw). Clicking one, or Enter on it, opens that block's Markdown in a
    // small editor beside it. Apply writes it into the draft through liveSet, as one undo
    // step, and the page is redrawn from the draft, so a block that is now another kind (a
    // figure marker turned into a paragraph) is simply drawn as what it is.
    const sourceStyle = `
      .srcbox{position:fixed;z-index:2147483647;width:min(560px,calc(100vw - 16px));background:#fbfcf8;border:1px solid #cbd5c8;border-radius:12px;box-shadow:0 10px 40px #182b2233;padding:12px 14px}
      .srcbox textarea{font:12px/1.55 ui-monospace,Menlo,monospace;font-variant-ligatures:none;white-space:pre;overflow:auto;tab-size:2;margin-top:6px;max-height:50vh}.srcbox .eyebrow{display:block}.srcbox .sub{margin:2px 0}`;
    const sourcePageStyle = `.copycat-opaque,.copycat-raw,.copycat-image{cursor:pointer}.copycat-opaque:focus-visible,.copycat-raw:focus-visible,.copycat-image:focus-visible,.copycat-source-open{outline:2px solid #568064!important;outline-offset:4px}html.copycat-preview .copycat-opaque,html.copycat-preview .copycat-raw,html.copycat-preview .copycat-image{cursor:inherit}`;
    root.append(element('style', {}, sourceStyle));
    document.head.append(element('style', { 'data-copycat-flow': 'source' }, sourcePageStyle));
    const SOURCE_BLOCKS = '.copycat-opaque,.copycat-raw,.copycat-image';
    let srcBox = null, srcTimer = null;   // the open editor: { box, el, index, source }
    // The drawn block a node belongs to, when it is one shown as built or raw. Raw text
    // inside a layout container opens the container, which is the block the source has.
    function sourceTarget(node) {
      const L = liveState, el = node?.nodeType === 1 ? node : node?.parentElement;
      const block = el?.closest?.(SOURCE_BLOCKS)?.closest('[data-block]');
      return L && block && L.scope.contains(block) ? block : null;
    }
    // After every redraw: these blocks take focus, and say what a click does.
    function wireSourceBlocks() {
      const L = liveState; if (!L) return;
      for (const el of L.scope.querySelectorAll(SOURCE_BLOCKS)) {
        if (!sourceTarget(el)) continue;
        if (L.mode) el.tabIndex = 0; else el.removeAttribute('tabindex');
        el.title = !L.mode ? '' : el.classList.contains('copycat-image') ? 'Double-click to describe this image. Click, or press Enter, to edit its Markdown.'
          : `${el.classList.contains('copycat-raw') ? 'Shown as built after you save' : 'Shown as built'}. Click, or press Enter, to edit its source.`;
      }
      // An open editor follows its block through a redraw, when the block is still there.
      if (srcBox && !srcBox.el.isConnected) {
        const text = currentText(L.file), blocks = M.parse(text, sourceOptions(L.file)).blocks;
        const again = [...L.scope.querySelectorAll('[data-block]')].find(el => { const b = blocks[Number(el.dataset.block)]; return b && text.slice(b.start, b.end) === srcBox.source; });
        if (again) { srcBox.el = again; again.classList.add('copycat-source-open'); placeBlockSource(); }
      }
    }
    function sourceKind(block) {
      return block.type === 'figure' ? [`Figure · ${block.name}`, 'The marker for a figure the build draws from its data. Its words are edited on the figure; here you can point it at another figure or replace it.']
        : block.type === 'directive' ? [`::: ${block.name} block`, block.html !== undefined ? 'HTML passed through to the page as written.' : 'A fenced block the build lays out.']
        : block.type === 'code' ? ['Code', 'A fenced code block.']
        : block.type === 'image' ? ['Image', 'An image on a line of its own: ![description](address).']
        : block.type === 'comment' ? ['HTML comment', 'Not shown on the page.']
        : block.type === 'table' ? ['Table', 'A table this page could not draw cell by cell.']
        : ['Markdown', 'A block this page shows as built.'];
    }
    function placeBlockSource() {
      if (!srcBox?.el.isConnected) return;
      const rect = srcBox.el.getBoundingClientRect(), width = srcBox.box.offsetWidth, height = srcBox.box.offsetHeight;
      srcBox.box.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, rect.left))}px`;
      srcBox.box.style.top = `${rect.bottom + 8 + height <= innerHeight - 8 ? rect.bottom + 8 : rect.top - 8 - height >= 8 ? rect.top - 8 - height : Math.max(8, innerHeight - height - 8)}px`;
    }
    function closeBlockSource(refocus = false) {
      clearTimeout(srcTimer);
      if (!srcBox) return;
      const { box, el } = srcBox; srcBox = null;
      box.remove(); el.classList.remove('copycat-source-open');
      if (refocus && el.isConnected) el.focus({ preventScroll: true });
    }
    function openBlockSource(el) {
      const L = liveState;
      if (L?.deck) return deckSource(el);
      if (!L || !el?.isConnected || busy || restored || previewing || modal) return;
      closeBlockSource(); closeNote();
      const text = currentText(L.file), index = Number(el.dataset.block), block = M.parse(text, sourceOptions(L.file)).blocks[index];
      if (!block) return;
      const source = text.slice(block.start, block.end), [kind, hint] = sourceKind(block);
      const area = element('textarea', { rows: String(Math.max(3, Math.min(16, source.split('\n').length + 1))), 'aria-label': `Markdown source of this block (${kind})`, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
      area.value = source;
      const note = element('p', { class: 'sub', role: 'status' }, 'Apply puts it in your draft as one Undo step. What the page cannot draw itself is shown as built again after you save.');
      const apply = () => {
        if (!liveState || busy || restored || previewing) return;
        // The draft may have moved on while this was open: find the block again by its text.
        const now = currentText(L.file), list = M.parse(now, sourceOptions(L.file)).blocks, is = b => !!b && now.slice(b.start, b.end) === source;
        const same = list.filter(is), target = is(list[index]) ? list[index] : same.length === 1 ? same[0] : null;
        if (!target) { note.textContent = 'This block has changed in the draft since you opened it. Copy your text, cancel, and open the block again.'; note.setAttribute('role', 'alert'); return; }
        const next = area.value.replace(/\r/g, '').replace(/^(?:[ \t]*\n)+/, '').replace(/\s+$/, '');
        if (next === source) return closeBlockSource(true);
        // The new source stands as a block of its own, whatever it now is; emptied, the block goes.
        let head = now.slice(0, target.start), tail = now.slice(target.end);
        if (!next) { head = head.replace(/\s+$/, head.trim() ? '\n\n' : ''); tail = tail.replace(/^\s+/, ''); if (!tail) head = head.replace(/\s+$/, '\n'); }
        else {
          if (head.trim() && !/\n[ \t]*\n$/.test(head)) head = head.replace(/\s*$/, '\n\n');
          if (tail.trim() && !/^[ \t]*\n[ \t]*\n/.test(tail)) tail = '\n\n' + tail.replace(/^[ \t]*\n?/, '');
        }
        const result = head + next + tail, at = M.parse(result, sourceOptions(L.file)).blocks.findIndex(b => b.start <= head.length && head.length < b.end);
        const drawn = at < 0 ? null : M.parse(result, sourceOptions(L.file)).blocks[at];
        closeBlockSource(); L.pending = null;
        // Text takes the caret; a block still shown as built or raw takes the focus.
        const words = !!next && !!drawn?.runs?.length;
        liveSet(result, 'source', words ? head.length : undefined);
        if (!words && next) { const made = L.scope.querySelector(`[data-block="${at}"]`); if (made?.matches(SOURCE_BLOCKS)) made.focus({ preventScroll: true }); }
      };
      area.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); apply(); } });
      const box = element('div', { class: 'srcbox', role: 'dialog', 'aria-label': 'Edit this block’s source' },
        element('span', { class: 'eyebrow' }, kind), element('p', { class: 'sub' }, hint), area, note,
        element('div', { class: 'row' }, button('Apply', apply, { class: 'primary small', title: 'Apply (Ctrl+Enter)' }), button('Cancel', () => closeBlockSource(true), { class: 'quiet small', title: 'Cancel (Esc)' })));
      srcBox = { box, el, index, source };
      el.classList.add('copycat-source-open');
      root.append(box); placeBlockSource(); area.focus({ preventScroll: true });
    }
    function onSourceClick(event) {
      if (!liveState || previewing || busy || restored || modal || moving?.active || event.button !== 0 || event.detail > 1 || event.composedPath().includes(host)) return;
      const el = sourceTarget(event.target);
      // Words that edit in place, links and controls inside a built block keep their own click.
      if (!el || event.target.closest('a[href],button,summary,input,select,textarea,label,video,audio,.copycat-text') || !document.getSelection()?.isCollapsed) return;
      clearTimeout(srcTimer);
      // A double-click on an image describes it: wait to see whether this click is the first of two.
      if (event.target.tagName === 'IMG') srcTimer = setTimeout(() => openBlockSource(el), 350); else openBlockSource(el);
    }
    function onSourceDouble(event) { clearTimeout(srcTimer); if (srcBox && event.target.tagName === 'IMG' && sourceTarget(event.target) === srcBox.el) closeBlockSource(); }
    document.addEventListener('click', onSourceClick); document.addEventListener('dblclick', onSourceDouble);
    window.addEventListener('scroll', placeBlockSource, true); window.addEventListener('resize', placeBlockSource);

    // ------------------------------------------------------------ footnotes
    // (review flow) For a source registered with "footnotes": true. A reference [^label] is
    // drawn as the superscript markdown-it-footnote writes, numbered by first reference, and
    // the definitions are drawn after everything else as its notes list, whichever line
    // of the source they are on. A definition nothing refers to is not shown, as in the
    // build. Each note's text is edited in place like any other run.
    const noteStyle = `.footnotes .copycat-live:empty{display:inline-block;min-width:6em}sup.footnote-ref a{cursor:pointer}`;
    document.head.append(element('style', { 'data-copycat-flow': 'notes' }, noteStyle));
    let liveNotes = [], noteUses = new Map(), noteMemo = null;
    // What a container's contents are parsed with: the page's options, plus the labels the whole text defines.
    const noteOptions = (file, text) => { const options = sourceOptions(file); return options.footnotes ? { ...options, footnotes: M.noteLabels(text) } : options; };
    function noteOrderOf(text) {
      const file = liveState?.file ?? liveFile;
      if (noteMemo?.text !== text || noteMemo.file !== file) noteMemo = { text, file, order: M.noteOrder(leafBlocks(text, M.parse(text, sourceOptions(file)).blocks)) };
      return noteMemo.order;
    }
    // Called by liveBuild for a reference in the text.
    function noteRef(run, text) {
      const n = noteOrderOf(text).indexOf(run.label) + 1, again = noteUses.get(run.label) || 0;
      noteUses.set(run.label, again + 1);
      const link = element('a', { href: `#fn${n}` }, `[${n}${again ? `:${again}` : ''}]`);
      link.addEventListener('click', event => {
        event.preventDefault(); if (previewing) return;
        const span = liveState?.scope.querySelector(`.footnotes li[data-note="${CSS.escape(run.label)}"] .copycat-live`);
        if (span) { if (span.isContentEditable) setCaret(span, span.textContent.length); span.scrollIntoView({ block: 'nearest' }); }
      });
      return element('sup', { class: 'footnote-ref', 'data-note': run.label, title: 'Footnote. Click to go to its text; Backspace just after it removes it.' }, link);
    }
    // Called by liveBuild once the text is drawn: the rule and the list of notes that are referred to.
    function noteSection(text, editable) {
      const defined = liveNotes, uses = noteUses;
      liveNotes = []; noteUses = new Map();
      const items = noteOrderOf(text).map((label, i) => ({ n: i + 1, label, note: defined.findLast(d => d.block.label === label) })).filter(item => item.note);
      if (!items.length) return [];
      return [element('hr', { class: 'footnotes-sep' }), element('section', { class: 'footnotes' }, element('ol', { class: 'footnotes-list' }, items.map(({ n, label, note }, position) => {
        let nodes = note.nodes;
        if (!nodes.length) {
          // A note with no words yet still has a place to type them.
          const span = element('span', { class: 'copycat-text copycat-live', 'data-start': note.block.end, 'data-end': note.block.end, spellcheck: 'true' });
          span.contentEditable = editable ? 'plaintext-only' : 'false'; wireLive(span); nodes = [span];
        }
        const back = Array.from({ length: Math.max(1, uses.get(label) || 0) }, (_, k) => [' ', element('a', { href: `#fnref${n}${k ? `:${k}` : ''}`, class: 'footnote-backref', onClick: event => event.preventDefault() }, '↩︎')]).flat();
        const li = element('li', { id: `fn${n}`, class: 'footnote-item', 'data-note': label, ...(n !== position + 1 ? { value: n } : {}) }, element('p', {}, nodes, back));
        li.dataset.block = String(note.index); li.blockType = 'footnote';
        return li;
      })))];
    }
    // The text without one reference; when that was the last reference to its note, without the note too.
    function withoutNote(text, run) {
      let next = text.slice(0, run.start) + text.slice(run.end);
      const blocks = M.parse(next, sourceOptions(liveState.file)).blocks;
      if (M.noteOrder(leafBlocks(next, blocks)).includes(run.label)) return next;
      for (const [i, block] of [...blocks.entries()].reverse()) {
        if (block.type !== 'footnote' || block.label !== run.label) continue;
        const before = blocks[i - 1], after = blocks[i + 1];
        next = before ? next.slice(0, before.end) + next.slice(block.end) : after ? next.slice(0, block.start) + next.slice(after.start) : next.slice(0, block.start) + next.slice(block.end);
      }
      return next;
    }
    // A new note: its reference where the selection ends (or at the caret), its definition
    // as the last line of the source, and the caret on the definition's placeholder word.
    function liveFootnote() {
      const L = liveState, selection = document.getSelection();
      if (!L || busy || previewing || restored || !sourceOptions(L.file).footnotes || !selection?.rangeCount) return false;
      const range = selection.getRangeAt(0);
      const span = (range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement)?.closest?.('.copycat-live');
      if (!span || span.dataset.pending || !L.scope.contains(span)) { liveNote('Put the caret in the text where the note belongs.'); return true; }
      const text = currentText(L.file);
      let at = Number(span.dataset.start) + offsetIn(span, range.endContainer, range.endOffset);
      const { blocks, block } = liveBlock(text, at);
      const run = block?.runs?.find(r => !r.footnote && !r.image && r.start <= at && at <= r.end);
      if (!block || !run || !(TEXT_BLOCKS.includes(block.type) || block.type === 'table')) { liveNote(block?.type === 'footnote' ? 'A note cannot hold another note.' : 'Put the caret in a paragraph, heading, list item, quote or table cell.'); return true; }
      if (run.marks.includes('a') || run.marks.includes('code')) { liveNote('Put the caret just outside the link or code to add a note there.'); return true; }
      while (at > run.start && /\s/.test(text[at - 1])) at--;
      const used = new Set([...text.matchAll(/\[\^([^\]\s]+)\]/g)].map(m => m[1]));
      let label = 1; while (used.has(String(label))) label++;
      const ref = `[^${label}]`, words = 'Note';
      const body = (text.slice(0, at) + ref + text.slice(at)).replace(/\s+$/, '');
      const next = `${body}\n\n${ref}: ${words}\n`, from = body.length + 2 + ref.length + 2;
      const made = leafBlocks(next, M.parse(next, sourceOptions(L.file)).blocks);
      if (made.length !== blocks.length + 1 || !M.noteOrder(made).includes(String(label)) || made.at(-1).type !== 'footnote') { liveNote('A note cannot be added there. Add it in the Source view.'); return true; }
      selectionChip?.remove(); selectionChip = null;
      L.pending = null;
      liveSet(next, 'footnote', from, from + words.length);
      liveSpans().find(s => Number(s.dataset.start) === from)?.scrollIntoView({ block: 'nearest' });
      return true;
    }

    // ------------------------------------------------------------ chapter status
    function statusPanel() {
      const list = element('div', { class: 'list' });
      list.append(element('p', { class: 'sub' }, 'A lock holds for one source revision. Any later change returns the section to draft. Locked sections cannot be edited until reopened.'));
      for (const s of (page.sources || []).filter(s => s.statusEnabled)) {
        const unsaved = changed().some(b => b.node.file === s.file) || s.file in sourceDrafts;
        const set = async status => {
          try {
            await bridge.call('status', { file: s.file, status, revision: s.revision });
            const fresh = expand(await bridge.page());
            page = { ...fresh, sandbox: page.sandbox };
            if (status === 'locked' || s.locked) { message = status === 'locked' ? `${s.label} is locked. Reload to see it read-only.` : `${s.label} reopened. Reload to edit it.`; failed = false; }
          } catch (error) { message = error.message; failed = true; }
          render();
        };
        list.append(element('div', { class: 'status-row' },
          element('div', {}, element('div', {}, s.label), element('span', { class: `badge ${s.status === 'locked' ? 'locked' : s.status === 'in review' ? 'review' : ''}` }, s.status || 'draft'),
            s.changedSinceLock ? element('span', { class: 'sub' }, ' · changed since it was locked') : null,
            unsaved ? element('span', { class: 'sub' }, ' · unsaved edits') : null),
          element('div', { class: 'row' },
            s.status === 'locked' ? button('Reopen', () => set('draft'), { class: 'small', 'aria-label': `Reopen ${s.label}` })
              : button('Lock', () => set('locked'), { class: 'small', 'aria-label': `Lock ${s.label}`, ...(unsaved ? { disabled: '' } : {}) }),
            s.status === 'draft' || !s.status ? button('In review', () => set('in review'), { class: 'small quiet', 'aria-label': `Mark ${s.label} in review` }) : null,
            s.sourceView && M ? button('Source', () => openSource(s.file), { class: 'small quiet', 'aria-label': `Source view of ${s.label}` }) : null)));
      }
      return shell('Copycat / chapters', 'Chapter status', page.name, list, null, 'Chapter status');
    }

    // ------------------------------------------------------------ mobile
    // A phone has no hover, an on-screen keyboard that covers the bottom of the page and
    // often sends no usable keydown, and a selection menu of its own. So on a narrow or
    // touch screen: the bar is one row with a More menu and sits on the bottom edge; the
    // block under the caret (or the last one tapped) gets a row of its own actions above
    // it (Ask, Add, Move up, Move down), which is all that stays above the keyboard while
    // typing; the selection toolbar is docked in that same row, out of the way of the
    // browser's copy and paste callout; notes, menus and panels are bottom sheets. The
    // few lines elsewhere in this file that call in here are marked by these names:
    // mobileBar, mobilePlace, mobileChip, mobileChat, wireMobile, wirePlain, routineControl.
    const narrowQuery = matchMedia('(max-width: 700px)'), coarseQuery = matchMedia('(pointer: coarse)');
    const phone = () => narrowQuery.matches, touch = () => narrowQuery.matches || coarseQuery.matches;
    const keep = { onPointerdown: event => event.preventDefault() };   // a tap must not take the caret or the selection
    let blockbar = null, keyboardUp = false, composingAt = 0, measureFrame = 0, placedFor = null, notedFor = null, notedTurns = 0, notedClosed = 0, caretTimer = null;
    const setVar = (name, value) => { host.style.setProperty(name, value); document.documentElement.style.setProperty(name, value); };
    const px = name => parseFloat(host.style.getPropertyValue(name)) || 0;
    const composing = () => Date.now() - composingAt < 8000;
    // Fixed elements are laid out against the layout viewport, which the on-screen keyboard
    // does not shrink (iOS Safari always; Chrome on Android since 108). What the visual
    // viewport leaves uncovered at the bottom is the keyboard.
    function syncViewport() {
      const vv = window.visualViewport, zoomed = !vv || vv.scale >= 1.05;
      const top = zoomed ? 0 : Math.max(0, Math.round(vv.offsetTop)), height = zoomed ? innerHeight : Math.round(vv.height);
      const kb = Math.max(0, innerHeight - height - top);
      keyboardUp = kb > 80;
      setVar('--cc-kb', `${kb}px`); setVar('--cc-vv-top', `${top}px`); setVar('--cc-vv-h', `${height}px`);
      host.toggleAttribute('data-typing', keyboardUp);
      measureBars();
      if (note && markerBlock?.block.isConnected && phone()) keepVisible(markerBlock.block, note.box.getBoundingClientRect().top);
      else revealCaret();
    }
    // Where the context row sits (on top of the bar, or of the keyboard when the bar is
    // away), and how tall it is; the toast and the page's own bottom padding follow.
    function measureBars() {
      measureFrame = 0;
      if (!host.isConnected) return;
      const rect = root.querySelector('.bar')?.getBoundingClientRect();
      const dock = rect?.height ? Math.round(innerHeight - rect.top) : px('--cc-kb') + px('--cc-chat-bottom');
      const row = blockbar?.isConnected ? blockbar : selectionChip?.isConnected && selectionChip.classList.contains('docked') ? selectionChip : null;
      setVar('--cc-dock', `${dock}px`); setVar('--cc-ctx-h', `${row ? row.offsetHeight : 0}px`);
    }
    const measureSoon = () => { if (touch() && !measureFrame) measureFrame = requestAnimationFrame(measureBars); };
    const floor = () => innerHeight - px('--cc-dock') - px('--cc-ctx-h');
    function keepVisible(el, below = floor()) {
      const rect = el.getBoundingClientRect(), top = px('--cc-vv-top') + 12;
      if (rect.top < top) scrollBy(0, rect.top - top - 28);
      else if (rect.bottom > below - 12) scrollBy(0, Math.min(rect.top - top - 28, rect.bottom - below + 24));
    }
    // The browser brings the caret above the keyboard, but knows nothing of the rows docked there.
    function revealCaret() {
      if (!touch()) return;
      const selection = document.getSelection(), node = selection?.focusNode;
      const span = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.copycat-text');
      if (!span || !selection.isCollapsed || span !== document.activeElement) return;
      const range = selection.getRangeAt(0).cloneRange();
      let rect = range.getClientRects()[0];
      if (!rect && node.nodeType === 3 && node.length) { if (range.startOffset) range.setStart(node, range.startOffset - 1); else range.setEnd(node, 1); rect = range.getClientRects()[0]; }
      if (rect && rect.bottom > floor() - 10) scrollBy(0, Math.ceil(rect.bottom - floor() + 26));
    }
    // Reading mode on a phone: the strip folds to the page's name and one Edit button, the
    // text is shown clean (as in Preview) and a tap does not raise the keyboard. The choice
    // is remembered for this browser.
    let reading = false, readingChat = false;
    try { reading = localStorage.getItem('copycat:reading') === '1'; } catch { /* storage blocked */ }
    function setReading(on) {
      if (on === reading || busy) return;
      reading = on;
      try { localStorage.setItem('copycat:reading', on ? '1' : '0'); } catch { /* storage blocked */ }
      if (on) {
        readingChat = chat.open; closeNote();
        document.activeElement?.blur?.(); document.getSelection()?.removeAllRanges();
        if (chat.open) toggleChat();
        previewing = true;
      } else { previewing = false; if (readingChat && !chat.open) toggleChat(); }
      render();
    }
    // Called first in render(). Reading belongs to the phone's strip: off it, nothing is held in Preview.
    function syncReading() {
      const on = reading && phone() && !!stripKit();
      if (reading && !on && !phone()) { reading = false; previewing = false; }
      if (on && !previewing) previewing = true;
      host.toggleAttribute('data-reading', on);
    }
    // Called by render() with the bar it has just built, where a host has no shared shell.
    // That bar is one layout at every width (the phone's own bar, its More menu and its
    // reading button went when the strip took over the phone).
    function mobileBar(bar) {
      if (touch() && !previewing) { const lead = bar.querySelector('.context strong'); if (lead) lead.textContent = 'Tap text to edit'; }
      syncBlockbar(); measureSoon();
    }
    // The row of actions for the block being worked on. It is kept across renders, and
    // follows the block when a redraw replaces the page's elements.
    function syncBlockbar() {
      // A request sent from this block: attention moves to the chat, and the row steps aside.
      // (The request joins chat.turns a moment after the note closes, once the chat has opened.)
      if (notedFor && !note) {
        if (chat.turns.length > notedTurns) { notedFor = null; if (phone()) { markerBlock = null; placedFor = null; marker?.remove(); adder?.remove(); } }
        else if (!notedClosed) notedClosed = Date.now();
        else if (Date.now() - notedClosed > 8000) notedFor = null;
      }
      let target = phone() && !previewing && !busy && !restored && !modal ? markerBlock : null;
      if (target && !target.block.isConnected) {
        const index = target.block.dataset?.block;
        const again = liveState && index !== undefined ? liveState.scope.querySelector(`[data-block="${index}"]`) : null;
        markerBlock = null; placedFor = again;
        if (again) showMarker({ block: again, file: liveState.file }); else { marker?.remove(); adder?.remove(); }
        target = markerBlock;
      }
      if (!target) { if (blockbar) { blockbar.remove(); blockbar = null; measureSoon(); } return; }
      const live = !!liveState && liveState.scope.contains(target.block) && !!target.block.closest('[data-block]'), ask = hasChat();
      const state = `${live}|${ask}`;
      if (blockbar?.dataset.state !== state) {
        blockbar?.remove();
        const act = (glyph, label, action, name) => button([element('span', { class: 'glyph', 'aria-hidden': 'true' }, glyph), label], action, { 'aria-label': name, ...keep });
        blockbar = element('div', { class: 'blockbar', role: 'toolbar', 'aria-label': 'This block', 'data-state': state },
          ask ? act('¶', 'Ask', () => openNote(), 'Ask the agent, starting from this block') : null,
          live ? act('+', 'Add', openInsert, 'Add a block below this one') : null,
          live ? act('↑', 'Up', () => moveBlock(-1), 'Move this block up') : null,
          live ? act('↓', 'Down', () => moveBlock(1), 'Move this block down') : null,
          button('Undo', undo, { class: 'undo', 'aria-label': 'Undo', ...keep }),
          element('span', { class: 'grow' }),
          button('Done', doneBlock, { class: 'done', 'aria-label': 'Finish with this block' }));
      }
      blockbar.querySelector('.undo').disabled = !((changed().length || liveState?.undo.length) && !busy);
      if (!blockbar.isConnected) { root.append(blockbar); measureSoon(); }
    }
    function doneBlock() {
      document.activeElement?.blur?.(); document.getSelection()?.removeAllRanges();
      closeNote(); markerBlock = null; placedFor = null; marker?.remove(); adder?.remove(); syncBlockbar();
    }
    // Called at the end of placeMarker(). A phone has no margin to put the ¶ in, so it
    // sits on the block's top right corner, where a thumb reaches it to drag.
    function mobilePlace() {
      if (!phone() || !marker || !markerBlock) return;
      if (!moving?.active) {
        const rect = markerBlock.block.getBoundingClientRect(), top = px('--cc-vv-top');
        marker.style.display = rect.bottom < top + 8 || rect.top > floor() - 8 ? 'none' : '';
        marker.style.left = `${Math.round(Math.min(innerWidth - 46, Math.max(4, rect.right - 20)))}px`;
        marker.style.top = `${Math.round(Math.max(top + 2, Math.min(floor() - 46, rect.top - 36)))}px`;
      }
      if (placedFor !== markerBlock.block) { placedFor = markerBlock.block; syncBlockbar(); }
      if (note && note !== notedFor) { notedFor = note; notedTurns = chat.turns.length; notedClosed = 0; requestAnimationFrame(() => { if (note === notedFor && markerBlock?.block.isConnected) keepVisible(markerBlock.block, note.box.getBoundingClientRect().top); }); }
    }
    // Called first in placeChip(). On touch the toolbar is docked in the context row
    // and scrolls sideways; the browser's own callout keeps the space beside the selection.
    function mobileChip() {
      if (!selectionChip) return false;
      if (!touch()) { selectionChip.classList.remove('docked', 'clipped'); return false; }
      if (!selectionChip.classList.contains('docked')) {
        const chip = selectionChip;
        chip.classList.add('docked'); chip.style.left = chip.style.top = '';
        const clip = () => chip.classList.toggle('clipped', chip.scrollLeft + chip.clientWidth < chip.scrollWidth - 6);
        chip.addEventListener('scroll', clip, { passive: true }); requestAnimationFrame(clip);
        measureSoon();
      }
      return true;
    }
    // Move up and Move down: the same reordering as dragging the ¶, without the drag. A
    // heading moves with its section and changes places with the section beside it; a
    // paragraph steps over a whole list rather than into it.
    function moveBlock(dir) {
      if (liveState?.deck) return deckMoveBlock(dir);
      const L = liveState, el = markerBlock?.block.closest('[data-block]');
      if (!L || !el || !L.scope.contains(el) || busy || previewing) return;
      const text = currentText(L.file), blocks = M.parse(text, sourceOptions(L.file)).blocks;
      const [first, last] = moveRange(blocks, Number(el.dataset.block)), block = blocks[first], top = L.hide || 0;
      const item = b => b?.type === 'li', listed = (a, b) => item(a) && item(b) && a.list === b.list;
      let at;
      if (dir < 0) {
        let to = first - 1;
        if (to < top) return liveNote('This is already the first block.');
        if (block.type === 'heading') { let j = to; while (j >= top && !(blocks[j].type === 'heading' && blocks[j].level <= block.level)) j--; if (j >= top && blocks[j].level === block.level) to = j; }
        else if (item(blocks[to]) && !item(block)) while (to - 1 >= top && listed(blocks[to - 1], blocks[to])) to--;
        at = to;
      } else {
        let to = last + 1;
        if (to >= blocks.length) return liveNote('This is already the last block.');
        if (block.type === 'heading' && blocks[to].type === 'heading' && blocks[to].level === block.level) to = moveRange(blocks, to)[1];
        else if (item(blocks[to]) && !item(block)) while (listed(blocks[to], blocks[to + 1])) to++;
        at = to + 1;
      }
      // Everything between blocks must be blank, or reordering could lose it.
      for (let i = 1; i < blocks.length; i++) if (text.slice(blocks[i - 1].end, blocks[i].start).trim()) return liveNote('This part of the page has content that cannot be moved here. Use the Source view.');
      const moved = blocks.slice(first, last + 1), rest = blocks.filter((_, i) => i < first || i > last), target = blocks[at];
      const order = [...rest]; order.splice(target ? rest.indexOf(target) : rest.length, 0, ...moved);
      const piece = b => text.slice(b.start, b.end);
      let body = '';
      order.forEach((b, i) => { const a = order[i - 1]; body += (i ? (listed(a, b) ? '\n' : '\n\n') : '') + piece(b); });
      const next = text.slice(0, blocks[0].start) + body + text.slice(blocks.at(-1).end);
      if (M.parse(next, sourceOptions(L.file)).blocks.length !== blocks.length) return liveNote('That move would change the structure of the page. Use the Source view for it.');
      document.activeElement?.blur?.();
      markerBlock = null; placedFor = null;
      liveSet(next, 'move');
      const fresh = L.scope.querySelector(`[data-block="${order.indexOf(moved[0])}"]`);
      if (fresh) { showMarker({ block: fresh, file: L.file }); keepVisible(fresh); }
      flash(piece(moved[0]));
    }
    // A tap stands in for the pointer resting on a block. It also closes what a click
    // elsewhere would be expected to close: the More menu, and menus with nothing typed in them.
    function onTap(event) {
      const path = event.composedPath();
      if (path.includes(host) || path.includes(chat.mount)) return;
      // On every device: a menu, or a note with nothing typed in it, closes when the page is clicked.
      if (note && (note.box.matches('.inserts,.routines,.diagrams') || !note.box.querySelector('textarea')?.value.trim())) closeNote();
      if (!touch()) return;
      const target = blockOf(event.target);
      if (target) showMarker(target);
      else if (phone() && markerBlock && !note && !document.activeElement?.closest?.('.copycat-text')) { markerBlock = null; placedFor = null; marker?.remove(); adder?.remove(); syncBlockbar(); }
    }
    function onCaret() {
      if (!touch()) return;
      clearTimeout(caretTimer);
      caretTimer = setTimeout(() => {
        // The caret in a block makes it the one being worked on (a selection left behind in text that has lost focus does not).
        const selection = document.getSelection(), node = selection?.anchorNode, span = (node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.copycat-text');
        if (span && (span === document.activeElement || !selection.isCollapsed) && !moving) { const target = blockOf(node); if (target) showMarker(target); }
        revealCaret(); measureBars();
      }, 240);
    }
    // Belt and braces for the toolbars: a tap on one must leave the selection as it was,
    // and if the browser collapsed it anyway it is put back before the button acts.
    function holdSelection(event) { if (event.target.closest?.('.chips,.blockbar,.note.routines')) event.preventDefault(); }
    function keepSelection(event) {
      const range = selectionTarget?.range, selection = document.getSelection();
      if (!event.target.closest?.('.chips') || !range || range.collapsed || !range.startContainer.isConnected || !selection?.isCollapsed) return;
      (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest?.('.copycat-text')?.focus({ preventScroll: true });
      selection.removeAllRanges(); selection.addRange(range);
    }
    // Dragging the ¶ by touch: let the keyboard go, so the page can be seen and scrolled under the drag.
    function onDragging(event) { if (moving?.active && event.pointerType === 'touch' && document.activeElement?.closest?.('.copycat-text')) document.activeElement.blur(); }
    function onBreakpoint() { if (marker) marker.style.display = ''; render(); placeMarker(); syncViewport(); }
    // Called by chatLayout(). On a phone the chat is a bottom sheet that reports its height
    // and whether it fills the screen, when the bar and the block's row give way to it.
    function mobileChat(layout) {
      const sheet = chat.open && layout?.narrow ? layout.sheet || 'half' : '';
      if (sheet) host.setAttribute('data-chat', sheet); else host.removeAttribute('data-chat');
      measureBars();
    }
    // Routines on the selection toolbar: a banked routine (Tighten, Plain English, any
    // other for pages) run on the selected words, sent like a note with the selection as
    // the place the request is made from.
    function routineControl(attributes) {
      return button('Routines', openRoutines, { class: 'fmt', title: 'Run a routine on the selected words', 'aria-label': 'Run a routine on the selection', 'aria-haspopup': 'menu', ...attributes });
    }
    function openRoutines() {
      const picked = selectionTarget, target = picked?.range && blockOf(picked.range.startContainer);
      if (!target) return;
      const list = (chat.routines || []).filter(r => (r.engines || ['page']).includes('page'));
      closeNote(); markerBlock = target;
      const run = async name => {
        closeNote();
        if ((chat.sending && !chat.live) || busy || restored) { liveNote('The agent is busy. Run the routine when it has finished.'); return; }
        selectionChip?.remove(); selectionChip = null;
        await openChat();
        const selection = { quote: picked.quote, file: target.file };
        chat.focus = selection;
        if (await sendChat(`/${name}`, { keepComposer: true, selection: { ...selection, only: true } })) chat.focus = null;
        renderChat();
      };
      const box = element('div', { class: 'note routines', role: 'menu', 'aria-label': 'Run a routine on the selection' },
        element('span', { class: 'sub label' }, list.length ? 'Run on the selected words' : 'No routines yet. Save one from the chat’s Routines menu.'),
        list.map(r => button([r.title || r.name, r.description ? element('small', {}, r.description) : null], () => run(r.name), { role: 'menuitem', ...keep })),
        button('Cancel', closeNote, { class: 'quiet small', ...keep }));
      note = { box };
      root.append(box); placeMarker();
    }
    // Where plaintext-only editing is missing (PLAIN is "true"), refuse what it would have
    // refused. Everywhere, an Enter that arrives only as beforeinput stays out of text
    // that is one run of a line (the keydown guards do not see an on-screen keyboard's Enter).
    function wirePlain(span) {
      span.addEventListener('beforeinput', event => {
        const type = event.inputType || '';
        if ((type === 'insertParagraph' || type === 'insertLineBreak') && !span.classList.contains('copycat-live')) { event.preventDefault(); return; }
        if (PLAIN === 'plaintext-only') return;
        if (type.startsWith('format')) event.preventDefault();
        else if (type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertFromYank') {
          const text = event.dataTransfer?.getData('text/plain') || '';
          event.preventDefault();
          if (text) document.execCommand('insertText', false, text.replace(/\s*\n\s*/g, ' '));
        }
      });
    }
    // Called first in wireLive(). An on-screen keyboard often sends keydown as
    // "Unidentified" (229), so Enter, Backspace at a block's start and Delete at its end
    // are also taken from beforeinput and sent to the same functions. A keydown that did
    // name its key has already been through them, and is not handled twice.
    function wireMobile(span) {
      wirePlain(span);
      let keyed = null;
      span.addEventListener('keydown', event => { keyed = event.key && event.keyCode !== 229 && !['Unidentified', 'Process', 'Dead'].includes(event.key) ? { key: event.key, at: event.timeStamp } : null; });
      span.addEventListener('beforeinput', event => {
        if (previewing || busy || restored) return;
        const type = event.inputType || '';
        const byKey = key => !!keyed && keyed.key === key && Math.abs(event.timeStamp - keyed.at) < 80;
        if (type === 'insertParagraph' || type === 'insertLineBreak') {
          // While the keyboard is composing a word, or when the break cannot be refused,
          // it is let in and taken out again by the input listener below.
          if (byKey('Enter') || event.isComposing || !event.cancelable) return;
          event.preventDefault(); liveEnter(span);
        } else if (type === 'deleteContentBackward' || type === 'deleteContentForward') {
          const key = type === 'deleteContentBackward' ? 'Backspace' : 'Delete';
          if (!byKey(key) && !event.isComposing) liveDelete(span, { key, preventDefault: () => event.preventDefault() });
        } else if (type === 'formatBold' || type === 'formatItalic') { event.preventDefault(); liveFormat(type === 'formatBold' ? 'strong' : 'em'); }
        else if (type.startsWith('format')) event.preventDefault();
      });
      // A line break that got into the text: take it out, let the handler in wireLive
      // read the text as it now is, then break the paragraph at that place.
      span.addEventListener('input', event => {
        const type = event.inputType || '';
        if (!(type === 'insertParagraph' || type === 'insertLineBreak' || ((type === 'insertText' || type === 'insertCompositionText') && event.data === '\n'))) return;
        const selection = document.getSelection();
        let at = selection?.anchorNode && span.contains(selection.anchorNode) ? offsetIn(span, selection.anchorNode, selection.anchorOffset) : span.textContent.length;
        const breaks = span.querySelectorAll('br').length;
        let text = span.textContent;
        if (text[at - 1] === '\n') { text = text.slice(0, at - 1) + text.slice(at); at--; }
        else if (text[at] === '\n') text = text.slice(0, at) + text.slice(at + 1);
        else if (!breaks) return;
        if (at === text.length - 1 && text.endsWith('\n')) text = text.slice(0, -1);   // the spare break a browser adds after one at the end
        span.textContent = text;
        if (!span.dataset.pending || text) setCaret(span, at);
        setTimeout(() => {
          const now = document.getSelection()?.anchorNode, here = (now?.nodeType === 1 ? now : now?.parentElement)?.closest?.('.copycat-live');
          if (here && liveState?.scope.contains(here) && !previewing && !busy) liveEnter(here);
        }, 0);
      });
      // Chrome sends its last input of a composition before compositionend, still marked
      // as composing, and an Android keyboard composes every word. The handler in wireLive
      // holds its redraw (Markdown typed in place) while composing, so it is run once more
      // here when the composition is over; agent edits that waited are applied then too.
      span.addEventListener('compositionstart', () => { composingAt = Date.now(); });
      span.addEventListener('blur', () => { composingAt = 0; });
      span.addEventListener('compositionend', () => setTimeout(() => {
        composingAt = 0;
        const L = liveState;
        if (!L || !span.isConnected) return;
        const text = currentText(L.file), value = span.textContent.replace(/\n/g, ' ');
        const settled = span.dataset.pending ? !value : text.slice(Number(span.dataset.start), Number(span.dataset.end)) === value;
        if (!settled || liveShape(text) !== L.shape) span.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' }));
        applyAgentEdits();
      }, 0));
    }
    function mobileStart() {
      document.documentElement.classList.add('copycat-phone');
      document.addEventListener('click', onTap, true);
      document.addEventListener('selectionchange', onCaret);
      root.addEventListener('mousedown', holdSelection, true);
      root.addEventListener('click', keepSelection, true);
      root.addEventListener('pointermove', onDragging, true);
      window.visualViewport?.addEventListener('resize', syncViewport);
      window.visualViewport?.addEventListener('scroll', syncViewport);
      window.addEventListener('resize', syncViewport);
      narrowQuery.addEventListener('change', onBreakpoint);
      syncViewport();
    }
    function mobileStop() {
      document.documentElement.classList.remove('copycat-phone');
      document.removeEventListener('click', onTap, true);
      document.removeEventListener('selectionchange', onCaret);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      narrowQuery.removeEventListener('change', onBreakpoint);
      clearTimeout(caretTimer); cancelAnimationFrame(measureFrame);
      blockbar?.remove(); blockbar = null;
      for (const name of ['--cc-kb', '--cc-dock', '--cc-ctx-h', '--cc-vv-top', '--cc-vv-h']) document.documentElement.style.removeProperty(name);
    }

    // ------------------------------------------------------------ deck
    // A slide deck built on artoo-deck whose source is the HTML file itself (a page
    // registered with "deck": true and a live "html" source). The draft is the file's text,
    // held by the server like a live Markdown page's; this section is to that draft what
    // the "live page" section is to Markdown, and stands in for it through `liveState`
    // (liveState.deck is true), so Undo, Review, Save, the shared draft, the chat's edits,
    // markers, the change walk and the phone layout work as they do there. The few lines
    // elsewhere that call in here are marked by these names: startDeck, deckDraw, deckMark,
    // deckCaret, deckSelect, deckFormat, deckStartMove, deckInsert, deckMoveBlock, deckSource,
    // deckStepEntries, deckSlideNodes, deckGo, deckChip, deckFocus, deckWhere, deckHidden,
    // deckDescribe, deckButton, deckPaper, deckStop.
    //
    // The page is redrawn from the draft, slide by slide, and only where it must be. The
    // file is read by the model in html.js; each slide's elements are matched to the ones on
    // the page (deckAdopt), which succeeds whenever the page already shows that source: at
    // the start, and after typing. A slide that does not match (someone else's change, an
    // agent's, an undo, a split or a move) has its contents built again from the source
    // (deckRedraw) inside the same <section>, so artoo-deck's own state on it stays. Either
    // way every element and text node on the page knows the source span it came from, and
    // an edit is a change to those characters and no others. Nothing is ever serialised
    // from the page's attributes, so what the editor adds to elements never reaches the file.
    const deckPageStyle = `html.copycat-deck .deck-stage .copycat-text{outline:none;border-radius:3px;cursor:text}html.copycat-deck .deck-stage .copycat-text:hover{outline:1px dashed #7f9c8877;outline-offset:3px;background:none}html.copycat-deck .deck-stage .copycat-text:focus{outline:1.5px solid #568064aa;outline-offset:3px;background:none}html.copycat-deck.copycat-preview .deck-stage .copycat-text{outline:none!important}
      html.copycat-deck .deck-stage .copycat-text:empty::before{content:'\\200b'}html.copycat-deck .deck-stage [data-cc-wrap]{display:inline}copycat-inert{display:none}
      html.copycat-deck .deck-slide.copycat-step{outline-offset:-7px}html.copycat-deck .deck-stage .copycat-opaque{outline-offset:2px}
      html.copycat-deck .deck-stage,html.copycat-deck .deck-bar,html.copycat-deck .deck-progress,html.copycat-deck .deck-overview{left:var(--cc-chat-left,0px);right:var(--cc-chat-right,0px)}
      html.copycat-strip.copycat-deck .deck-bar,html.copycat-strip.copycat-deck .deck-help{top:44px!important}
      html.copycat-strip.copycat-deck .deck-progress{top:90px!important}
      html.copycat-strip.copycat-deck .deck-stage,html.copycat-strip.copycat-deck .deck-overview{top:92px!important}
      @media(max-width:767px){html.copycat-strip.copycat-deck .deck-bar,html.copycat-strip.copycat-deck .deck-help{top:calc(var(--cc-vv-top,0px) + 44px)!important}html.copycat-strip.copycat-deck .deck-progress{top:calc(var(--cc-vv-top,0px) + 90px)!important}html.copycat-strip.copycat-deck .deck-stage,html.copycat-strip.copycat-deck .deck-overview{top:calc(var(--cc-vv-top,0px) + 92px)!important}}
      html.copycat-deck .deck-ov-item.copycat-ov-drag{opacity:.4}html.copycat-deck .deck-ov-item.copycat-ov-before{box-shadow:inset 4px 0 0 #205e48}html.copycat-deck .deck-ov-item.copycat-ov-after{box-shadow:inset -4px 0 0 #205e48}html.copycat-deck .deck-ov-item.copycat-ov-changed b::after{content:' •';color:#205e48}
      @media(max-width:700px){html.copycat-deck .deck-stage{bottom:calc(var(--cc-dock,0px) + var(--cc-ctx-h,0px))}html.copycat-deck .deck-pager-m{bottom:calc(var(--cc-dock,0px) + var(--cc-ctx-h,0px))}html.copycat-deck:has(copycat-editor[data-typing]) .deck-pager-m{display:none}}`;
    const deckStyle = `
      .note.deckmenu{width:360px;left:50%;transform:translateX(-50%);bottom:calc(96px + var(--cc-chat-bottom,0px));display:flex;flex-direction:column;gap:8px}.deckmenu .eyebrow{display:block}.deckmenu .grid{display:flex;flex-wrap:wrap;gap:6px}.deckmenu .grid button{flex:1 1 auto}
      .deckmenu label{display:flex;align-items:center;gap:8px;font-size:12px;color:#5c6b61}.deckmenu label span{flex:0 0 78px}.deckmenu input[type=text]{flex:1;min-width:0;font:inherit;border:1px solid #c5d0c3;border-radius:7px;padding:6px 9px;background:#fff;color:inherit}.deckmenu .danger{color:#a13c26}
      .dropline.upright{height:auto;width:4px}
      :host([data-deck]) .context small{white-space:nowrap}:host([data-deck]) .stepper{top:58px}
      @media(max-width:700px){.note.deckmenu{transform:none;width:auto;bottom:var(--cc-kb)}.deckmenu .grid button{flex:1 1 40%}}`;
    root.append(element('style', {}, deckStyle));
    const DECK_NS = { svg: 'http://www.w3.org/2000/svg', math: 'http://www.w3.org/1998/Math/MathML' };
    const deckSquash = text => text.replace(/\s+/g, '');
    // An element's children as the source has them: the spans this editor puts round bare
    // text are looked through, and text nodes the browser left empty do not count.
    const deckKids = el => [...el.childNodes].flatMap(n => n.nodeType === 1 && n.hasAttribute('data-cc-wrap') ? [...n.childNodes] : [n]).filter(n => n.nodeType !== 3 || n.data !== '');
    const deckName = node => node.ns === 'html' ? node.name : node.rawName;
    const deckAttr = (text, a) => H.decode(text.slice(a.valueStart, a.valueEnd), true).text;
    const deckClass = value => (value || '').split(/\s+/).filter(name => name && !name.startsWith('copycat-')).join(' ');
    // Draws a source node. Scripts are drawn inert and event-handler attributes left off:
    // a draft is not yet the owner's saved page, and nothing in it may run.
    function deckBuild(node, text, map) {
      if (node.type === 'text' || node.type === 'raw') {
        const made = document.createTextNode(node.type === 'raw' ? text.slice(node.start, node.end) : H.decode(text.slice(node.start, node.end)).text);
        map.set(made, node); node.dom = made; return made;
      }
      if (node.type === 'comment') {
        if (node.stray) return null;
        const raw = text.slice(node.start, node.end);
        const made = document.createComment(raw.startsWith('<!--') ? raw.slice(4, raw.endsWith('-->') ? -3 : undefined) : raw.slice(2, -1));
        map.set(made, node); node.dom = made; return made;
      }
      let el;
      try { el = node.ns === 'html' ? document.createElement(node.name === 'script' ? 'copycat-inert' : node.name) : document.createElementNS(DECK_NS[node.ns], node.rawName); }
      catch { el = document.createElement('span'); }
      for (const a of node.attrs) { if (/^on/i.test(a.name)) continue; try { el.setAttribute(node.ns === 'html' ? a.name : a.rawName, deckAttr(text, a)); } catch { /* a name the DOM refuses is left off */ } }
      map.set(el, node); node.dom = el;
      for (const child of node.children) { const made = deckBuild(child, text, map); if (made) el.append(made); }
      return el;
    }
    // True when `el` already shows `node`: the same elements with the same attributes and
    // the same text, in order. Each is then tied to its source node.
    function deckAdopt(node, el, text, map) {
      if (node.type !== 'element' || el.nodeType !== 1 || (el.localName !== deckName(node) && !(node.name === 'script' && el.localName === 'copycat-inert'))) return false;
      for (const a of node.attrs) {
        if (/^on/i.test(a.name)) continue;
        const have = el.getAttribute(node.ns === 'html' ? a.name : a.rawName), want = deckAttr(text, a);
        if (a.name === 'class' ? deckClass(have) !== deckClass(want) : have !== want) return false;
      }
      for (const name of ['data-act', 'data-short']) if (el.hasAttribute(name) && !H.attrOf(node, name)) return false;
      const dom = deckKids(el);
      let j = 0;
      for (const child of node.children) {
        if (child.stray) continue;
        const d = dom[j++];
        if (!d) return false;
        if (child.type === 'text') { if (d.nodeType !== 3 || H.loose(d.data) !== H.loose(H.decode(text.slice(child.start, child.end)).text)) return false; map.set(d, child); child.dom = d; }
        else if (child.type === 'raw') { if (d.nodeType !== 3) return false; map.set(d, child); child.dom = d; }
        else if (child.type === 'comment') { if (d.nodeType !== 8) return false; map.set(d, child); child.dom = d; }
        else if (!deckAdopt(child, d, text, map)) return false;
      }
      // A spare <br> the browser keeps in an emptied block is not the source's.
      for (; j < dom.length; j++) if (!(dom[j].nodeType === 1 && dom[j].localName === 'br')) return false;
      map.set(el, node); node.dom = el;
      return true;
    }
    function deckRedraw(node, el, text, map) {
      const fresh = deckBuild(node, text, map);
      for (const a of [...el.attributes]) if (!/^(data-active|aria-hidden)$/.test(a.name) && !fresh.hasAttribute(a.name)) el.removeAttribute(a.name);
      for (const a of [...fresh.attributes]) if (el.getAttribute(a.name) !== a.value) el.setAttribute(a.name, a.value);
      el.replaceChildren(...fresh.childNodes);
      map.set(el, node); node.dom = el;
    }
    // After a slide is matched or drawn: what can be typed in is made editable, what is
    // shown as built can be opened as source, and every block gets its number.
    function deckDress(slide, text) {
      const L = liveState, kept = new Set();
      for (const el of slide.el.querySelectorAll('[data-block]')) el.removeAttribute('data-block');
      if (slide.opaque) { slide.el.classList.add('copycat-opaque'); slide.el.dataset.block = String(L.blocks.push({ node: slide.node, el: slide.el, kind: 'opaque', slide }) - 1); return; }
      for (const leaf of H.leaves(text, slide.node)) {
        let el = leaf.node.dom;
        if (!el) continue;
        if (leaf.kind === 'opaque') { el.classList.add('copycat-opaque'); continue; }
        if (leaf.kind === 'run') {
          if (!el.parentElement?.hasAttribute('data-cc-wrap')) { const wrap = element('span', { 'data-cc-wrap': '' }); el.replaceWith(wrap); wrap.append(el); }
          el = el.parentElement; L.map.set(el, leaf.node);
        }
        kept.add(el);
        el.dataset.ccLeaf = leaf.kind;
        el.classList.add('copycat-text');
        el.spellcheck = true;
        const editable = L.mode ? PLAIN : 'false';
        if (el.contentEditable !== editable) el.contentEditable = editable;
      }
      for (const el of slide.el.querySelectorAll('[data-cc-leaf]')) if (!kept.has(el)) { el.removeAttribute('data-cc-leaf'); el.removeAttribute('contenteditable'); el.classList.remove('copycat-text'); }
      for (const block of H.blocks(text, slide.info)) if (block.node.dom?.nodeType === 1) block.node.dom.dataset.block = String(L.blocks.push({ node: block.node, el: block.node.dom, kind: block.kind, slide }) - 1);
    }
    const deckApi = () => (typeof window.artooDeck?.refresh === 'function' ? window.artooDeck : null);
    const deckIndex = () => Math.max(0, (liveState?.slides || []).findIndex(s => s.el.hasAttribute('data-active')));
    function deckGo(index) {
      const L = liveState; if (!L?.deck || !L.slides[index]) return;
      if (L.slides[index].el.hasAttribute('data-active')) return;
      if (deckApi()) deckApi().go(index); else if (location.hash !== `#${index + 1}`) location.hash = `#${index + 1}`;
    }
    // Brings the page in line with the draft: slides are matched to the elements that show
    // them (by their source, so a moved slide keeps its element), drawn where they differ,
    // made where they are new and removed where they are gone.
    function deckSync() {
      const L = liveState, text = currentText(L.file), tree = H.parse(text);
      let found = null;
      try { found = H.slides(text, tree, L.selector); } catch { found = null; }
      if (!found || !found.slides.length) {
        // The draft no longer holds the deck (an edit broke its stage). The page stays as it
        // was; Undo and Review still reach the draft, and a save of it is refused.
        if (!L.broken) { L.broken = true; message = 'The draft no longer holds the deck’s slides, so the page cannot show it. Undo the last change, or revert it in Review.'; failed = true; }
        return;
      }
      L.broken = false;
      const map = new WeakMap(), old = L.slides, used = new Set(), pick = new Array(found.slides.length);
      const source = s => text.slice(s.start, s.end);
      const take = (i, o) => { pick[i] = o; used.add(o); };
      found.slides.forEach((s, i) => { if (old[i]?.src === source(s)) take(i, old[i]); });
      found.slides.forEach((s, i) => { if (!pick[i]) { const o = old.find(o => !used.has(o) && o.src === source(s)); if (o) take(i, o); } });
      // A slide moved and relabelled in one step (its opening tag changed) is still that slide.
      const body = s => text.slice(s.node.openEnd, s.end);
      found.slides.forEach((s, i) => { if (!pick[i]) { const o = old.find(o => !used.has(o) && o.body !== undefined && o.body === body(s)); if (o) take(i, o); } });
      found.slides.forEach((s, i) => { if (!pick[i] && old[i] && !used.has(old[i])) take(i, old[i]); });
      let structure = old.length !== found.slides.length;
      L.map = map; L.tree = tree; L.stage = found.stage; L.blocks = []; L.synced = text;
      L.slides = found.slides.map((s, i) => {
        const o = pick[i], src = source(s);
        let el = o?.el, opaque = false;
        if (!el) { el = deckBuild(s.node, text, map); el.setAttribute('aria-hidden', 'true'); structure = true; }
        else if (o.opaque && o.src === src) { opaque = true; map.set(el, s.node); s.node.dom = el; }
        else if (!deckAdopt(s.node, el, text, map)) deckRedraw(s.node, el, text, map);
        if (o && old.indexOf(o) !== i) structure = true;
        return { el, node: s.node, src, body: body(s), opaque, info: s };
      });
      for (const o of old) if (!used.has(o)) o.el.remove();
      let anchor = null;
      for (let i = L.slides.length - 1; i >= 0; i--) { const el = L.slides[i].el; if (el.parentNode !== L.scope || el.nextElementSibling !== anchor) L.scope.insertBefore(el, anchor); anchor = el; }
      for (const slide of L.slides) deckDress(slide, text);
      const labels = L.slides.map(s => `${s.info.act}\0${s.info.short}`).join('\n');
      if (structure || labels !== L.labels) {
        L.labels = labels;
        if (deckApi()) deckApi().refresh();
        else if (structure && !L.outdated) { L.outdated = true; message = 'This deck’s artoo-deck is older than 0.2.0 and cannot show slides that were added, removed or reordered until the page is saved and reloaded. Run “artoo lib update artoo-deck” in the artifact.'; failed = true; }
      }
    }
    // Called by drawLive(): the page from the draft, then the caret where it was asked for.
    function deckDraw(caret, caretEnd) {
      const L = liveState, before = L.drawn;
      // Where the caret was, to put it back when the slide under it is drawn again (an undo, a format).
      const had = caret === undefined && before !== null ? deckCaret(false) : null;
      L.mode = !(previewing || busy || restored);
      deckSync();
      L.drawn = currentText(L.file);
      deckMark();
      if (srcBox && !srcBox.el.isConnected) closeBlockSource();
      wireSourceBlocks();
      if (Number.isInteger(caret)) deckSelect(caret, caretEnd ?? caret);
      else if (had && !document.activeElement?.closest?.('[data-cc-leaf]')) { const change = spliceOf(before, L.drawn); deckSelect(...(change ? had.map(p => spliceMove(p, change)) : had)); }
      deckOverview();
      renderPaper();
    }
    // Called by markChanges(): the rail beside each block that differs from the saved file.
    function deckMark() {
      const L = liveState; if (!L?.deck || !bases[L.file] || L.broken) return;
      const saved = bases[L.file].text, text = L.drawn ?? currentText(L.file), dirty = text !== saved;
      const written = [];
      for (const turn of chat.turns) for (const p of turn.proposals || []) if (chat.applied[`${turn.id}:${p.key}`] && p.file === L.file) written.push(...p.replace.split('\n').map(line => line.trim()).filter(line => line.length > 8));
      for (const block of L.blocks) {
        if (block.kind === 'box' && block.el.querySelector('[data-block]')) { block.el.classList.remove('copycat-edited', 'copycat-by-agent'); continue; }
        const source = text.slice(block.node.start, block.node.end), changed = dirty && !saved.includes(source);
        block.el.classList.toggle('copycat-edited', changed);
        block.el.classList.toggle('copycat-by-agent', changed && written.some(line => source.includes(line) || line.includes(source)));
      }
    }
    // Slides that differ from the saved file are dotted in artoo-deck's overview.
    function deckOverview() {
      const L = liveState; if (!L?.deck || !bases[L.file]) return;
      const saved = bases[L.file].text;
      document.querySelectorAll('.deck-ov-item').forEach(item => item.classList.toggle('copycat-ov-changed', !!L.slides[Number(item.dataset.index)] && !saved.includes(L.slides[Number(item.dataset.index)].src)));
    }
    // ---- the caret, as an offset in the draft
    function deckOffset(node, at) {
      const L = liveState, n = L.map.get(node);
      if (!n) return null;
      if (node.nodeType === 3) { const d = H.decode(L.drawn.slice(n.start, n.end)); return n.start + d.at[Math.max(0, Math.min(at, d.text.length))]; }
      if (n.type === 'text') return at ? n.end : n.start;
      const child = node.childNodes[at], c = child && L.map.get(child);
      return c ? c.start : at >= node.childNodes.length ? n.closeStart : n.openEnd;
    }
    function deckPoint(offset) {
      const L = liveState;
      let node = L.tree.root;
      for (;;) {
        const t = node.children.find(c => c.type === 'text' && c.start <= offset && offset <= c.end);
        if (t?.dom) {
          const d = H.decode(L.drawn.slice(t.start, t.end));
          let i = d.at.findIndex(a => a >= offset - t.start); if (i < 0) i = d.text.length;
          return { node: t.dom, at: Math.min(i, t.dom.data.length) };
        }
        const e = node.children.find(c => c.type === 'element' && !c.void && c.openEnd <= offset && offset <= c.closeStart);
        if (!e) break;
        node = e;
      }
      if (!node.dom || node.dom.nodeType !== 1) return null;
      return { node: node.dom, at: [...node.dom.childNodes].filter(k => { const n = L.map.get(k); return n && n.end <= offset; }).length };
    }
    // Called by sharedCaret(): the selection as [from, to] in the draft, when it is in a slide's text.
    function deckCaret(current = true) {
      const L = liveState, selection = document.getSelection();
      if (!selection?.anchorNode || !L.scope.contains(selection.anchorNode) || !L.scope.contains(selection.focusNode) || !document.activeElement?.closest?.('[data-cc-leaf]') || L.synced !== L.drawn || (current && L.drawn !== currentText(L.file))) return null;
      const a = deckOffset(selection.anchorNode, selection.anchorOffset), f = deckOffset(selection.focusNode, selection.focusOffset);
      return a === null || f === null ? null : [a, f].sort((x, y) => x - y);
    }
    // Called by sharedPlace(): puts the selection at [from, to] of the draft, on the slide in view.
    function deckSelect(from, to = from) {
      const L = liveState; if (L.broken) return;
      const a = deckPoint(from), b = to === from ? a : deckPoint(to);
      const leaf = a && (a.node.nodeType === 1 ? a.node : a.node.parentElement)?.closest('[data-cc-leaf]');
      if (!a || !b || !leaf || !leaf.closest('.deck-slide')?.hasAttribute('data-active')) return;
      leaf.focus({ preventScroll: true });
      const range = document.createRange(); range.setStart(a.node, a.at); range.setEnd(b.node, b.at);
      const selection = document.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      leaf.scrollIntoView({ block: 'nearest' });
    }
    // ---- typing
    // The contents of an edited element as source: what was there keeps its exact bytes,
    // changed text is rewritten only where it changed, and anything the browser added that
    // the source does not have is taken as its text alone.
    function deckSerialize(el, text) {
      const L = liveState;
      let out = '';
      for (const child of deckKids(el)) {
        const n = L.map.get(child);
        if (child.nodeType === 3) out += n?.type === 'text' ? H.patchText(text.slice(n.start, n.end), child.data) : H.escapeText(H.loose(child.data));
        else if (child.nodeType === 8) out += n ? text.slice(n.start, n.end) : '';
        else if (child.nodeType === 1) {
          if (n?.type === 'element') out += text.slice(n.start, n.openEnd) + (n.void ? '' : deckSerialize(child, text) + text.slice(n.closeStart, n.end));
          else if (child.localName !== 'br') out += deckSerialize(child, text);
        }
      }
      return out;
    }
    function deckInput(leaf, event) {
      const L = liveState;
      if (!L?.deck || L.broken) return;
      // A word being composed (an input method; every word on an Android keyboard) is read
      // into the draft when it is done: deckComposed calls here again then.
      if (event?.isComposing) return;
      if (L.drawn !== currentText(L.file)) { deckDraw(); return; }
      leaf.normalize();
      const text = L.drawn, node = L.map.get(leaf);
      let next, start;
      if (node?.type === 'text') { start = node.start; next = text.slice(0, node.start) + H.patchText(text.slice(node.start, node.end), leaf.textContent) + text.slice(node.end); }
      else if (node) { start = node.start; next = text.slice(0, node.openEnd) + deckSerialize(leaf, text) + text.slice(node.closeStart); }
      else if (leaf.hasAttribute('data-cc-wrap')) {
        // Bare text that was emptied and is typed in again goes back where it stood.
        const before = leaf.previousSibling && L.map.get(leaf.previousSibling), parent = L.map.get(leaf.parentNode);
        if (!parent) return;
        start = before ? before.end : parent.openEnd;
        next = text.slice(0, start) + H.escapeText(H.loose(leaf.textContent)) + text.slice(start);
      } else return;
      if (next === text) return;
      const selection = document.getSelection(), keep = selection?.anchorNode && leaf.contains(selection.anchorNode) ? offsetIn(leaf, selection.anchorNode, selection.anchorOffset) : null;
      liveSet(next, 'type');
      deckSync();
      deckMark();
      // The browser did something the source does not have (a stray element): the slide was
      // drawn again from the draft, and the caret goes back to the same character.
      if (!leaf.isConnected && keep !== null) {
        let made = null;
        H.walk(L.tree.root, n => { if (!made && n.start === start && n.dom && (n.type === 'element' || n.type === 'text')) made = n; return !made && n.start <= start; });
        const el = made && (made.type === 'text' ? made.dom.parentElement : made.dom);
        if (el) {
          el.focus({ preventScroll: true });
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let left = keep, last = null;
          while (walker.nextNode()) { last = walker.currentNode; if (left <= last.data.length) break; left -= last.data.length; }
          const range = document.createRange(); range.setStart(last || el, last ? Math.min(left, last.data.length) : 0); range.collapse(true);
          selection.removeAllRanges(); selection.addRange(range);
        }
      }
    }
    function deckEnter() {
      const L = liveState, caret = deckCaret();
      if (!caret || caret[0] !== caret[1]) return;
      const made = H.split(L.drawn, caret[0]);
      if (made.error) return liveNote(made.error);
      liveSet(made.text, 'split', made.caret);
    }
    function deckDelete(leaf, event) {
      const L = liveState, selection = document.getSelection();
      if (!selection?.isCollapsed || !leaf.contains(selection.anchorNode)) return;
      const at = offsetIn(leaf, selection.anchorNode, selection.anchorOffset), words = leaf.textContent;
      const back = event.key === 'Backspace';
      if (back ? words.slice(0, at).trim() : words.slice(at).trim()) return;
      // At the edge of a block there is nothing of its own to delete: it joins its neighbour, or nothing happens.
      event.preventDefault();
      const node = L.map.get(leaf);
      if (!node || node.type !== 'element' || L.drawn !== currentText(L.file)) return;
      const made = H.join(L.drawn, back ? node.openEnd : node.closeStart, back ? -1 : 1);
      if (made.text) liveSet(made.text, made.removed ? 'remove' : 'merge', made.caret);
    }
    // Called by liveFormat(): bold, italic or a link over the selected words, as <strong>, <em>, <a href>.
    function deckFormat(kind) {
      const L = liveState;
      if (busy || previewing || restored || L.broken) return false;
      const caret = deckCaret();
      if (!caret) return false;
      let href;
      if (kind === 'a') {
        const node = document.getSelection().anchorNode, link = (node?.nodeType === 1 ? node : node?.parentElement)?.closest('a[href]');
        const had = link && link.closest('[data-cc-leaf]') ? link.getAttribute('href') : null;
        if (had === null && caret[0] === caret[1]) return false;
        href = prompt(had === null ? 'Link address' : 'Link address (leave empty to remove the link)', had ?? 'https://');
        if (href === null) return true;
        href = href.trim();
        if (href ? !/^(https?:\/\/|mailto:|#|\/)\S*$/.test(href) : had === null) { if (href) liveNote('Use a full address starting with https://, http:// or mailto:.'); return true; }
      } else if (caret[0] === caret[1]) return false;
      const made = H.wrap(L.drawn, caret[0], caret[1], kind, href);
      if (made.error) liveNote(made.error);
      else if (made.text) liveSet(made.text, 'format', made.from, made.to);
      return true;
    }
    // The selection toolbar on a slide: what HTML text can take.
    function deckChip(hold, comment) {
      return element('div', { class: 'chip chips', role: 'toolbar', 'aria-label': 'Format the selected text' },
        button('B', () => liveFormat('strong'), { class: 'fmt', style: 'font-weight:700', title: 'Bold (Ctrl+B)', 'aria-label': 'Bold', ...hold }),
        button('I', () => liveFormat('em'), { class: 'fmt', style: 'font-style:italic;font-family:Georgia,serif', title: 'Italic (Ctrl+I)', 'aria-label': 'Italic', ...hold }),
        button('Link', () => liveFormat('a'), { class: 'fmt', title: 'Link (Ctrl+K)', 'aria-label': 'Link', ...hold }),
        element('span', { class: 'sep' }),
        hasChat() ? button('Ask', () => { const target = blockOf(selectionTarget.range.startContainer); if (!target) return; const quote = selectionTarget.quote; markerBlock = target; selectionChip?.remove(); selectionChip = null; openNote(quote); }, { class: 'fmt', title: 'Ask the agent about the selected words', 'aria-label': 'Ask the agent about the selection', ...hold }) : null,
        hasChat() ? routineControl(hold) : null,
        can('comments') ? button('Comment', comment, { class: 'fmt', 'aria-label': 'Comment on selected text', ...hold }) : null);
    }
    // ---- blocks: move, add, remove, source
    const deckBlock = el => { const L = liveState, block = el && L.blocks[Number(el.dataset?.block)]; return block?.el === el ? block : null; };
    const deckSiblings = block => H.elements(block.node.parent);
    function deckMoved(made, words) {
      if (made.error !== undefined) { if (made.error) liveNote(made.error); return false; }
      document.activeElement?.blur?.();
      marker?.remove(); marker = null; markerBlock = null; placedFor = null;
      liveSet(made.text, 'move');
      const L = liveState, fresh = L.blocks.find(b => b.node.start === made.caret && b.node.type === 'element');
      if (fresh && touch()) showMarker({ block: fresh.el, file: L.file });
      if (words) flash(words);
      return true;
    }
    // Called by startMove(): dragging the ¶ moves its block among its siblings (a paragraph
    // among the slide's blocks, an item within its list, a cell within its grid).
    function deckStartMove(event) {
      const L = liveState, block = deckBlock(markerBlock?.block.closest('[data-block]'));
      if (!block || block.el.matches('.deck-slide') || busy || previewing || note || L.broken) return;
      const m = moving = { el: block.el, x: event.clientX, y: event.clientY, active: false, to: null, line: null, pointer: event.pointerId };
      const siblings = deckSiblings(block), from = siblings.indexOf(block.node);
      const move = ev => {
        if (!m.active) {
          if (Math.hypot(ev.clientX - m.x, ev.clientY - m.y) < 6) return;
          m.active = true; block.el.classList.add('copycat-moving'); marker.classList.add('grabbing');
          m.line = element('div', { class: 'dropline' }); root.append(m.line);
        }
        marker.style.left = `${ev.clientX - 14}px`; marker.style.top = `${ev.clientY - 14}px`;
        const rects = siblings.map(n => n.dom?.getBoundingClientRect?.()).map(r => (r && r.width + r.height ? r : null));
        const shown = rects.filter(Boolean);
        if (!shown.length) return;
        // Siblings laid out side by side (a grid, a row of figures) are reordered left to right.
        const row = shown.length > 1 && Math.abs(shown[0].top - shown[1].top) < 8 && shown[0].left !== shown[1].left;
        let best = -1, gap = Infinity;
        rects.forEach((r, i) => { if (!r) return; const d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)); if (d < gap) { gap = d; best = i; } });
        const r = rects[best], after = row ? ev.clientX > r.left + r.width / 2 : ev.clientY > r.top + r.height / 2;
        const at = best + (after ? 1 : 0);
        m.to = at === from || at === from + 1 ? null : at > from ? at - 1 : at;
        m.line.classList.toggle('upright', row);
        Object.assign(m.line.style, { display: m.to === null ? 'none' : 'block', left: `${row ? (after ? r.right : r.left) - 2 : r.left}px`, width: row ? '' : `${r.width}px`, height: row ? `${r.height}px` : '', top: `${row ? r.top : (after ? r.bottom + 2 : r.top - 6)}px` });
      };
      const end = () => {
        marker?.removeEventListener('pointermove', move); marker?.releasePointerCapture?.(m.pointer);
        if (!m.active) { moving = null; return; }
        m.done = true; setTimeout(() => { if (moving === m) moving = null; }, 0);
        m.line.remove(); block.el.classList.remove('copycat-moving'); marker?.classList.remove('grabbing');
        if (m.to === null || L.drawn !== currentText(L.file)) { placeMarker(); return; }
        deckMoved(H.moveChild(L.drawn, block.node.parent, from, m.to), normalize(block.el.textContent).slice(0, 80));
      };
      marker.setPointerCapture?.(event.pointerId);
      marker.addEventListener('pointermove', move);
      marker.addEventListener('pointerup', end, { once: true });
      marker.addEventListener('pointercancel', end, { once: true });
    }
    // Called by moveBlock(): the phone's Up and Down.
    function deckMoveBlock(dir) {
      const L = liveState, block = deckBlock(markerBlock?.block.closest('[data-block]'));
      if (!block || block.el.matches('.deck-slide') || busy || previewing || L.broken || L.drawn !== currentText(L.file)) return;
      const siblings = deckSiblings(block), from = siblings.indexOf(block.node), to = from + dir;
      if (to < 0 || to >= siblings.length) return liveNote(dir < 0 ? 'This is already the first block here.' : 'This is already the last block here.');
      deckMoved(H.moveChild(L.drawn, block.node.parent, from, to), normalize(block.el.textContent).slice(0, 80));
    }
    const DECK_BLOCKS = [['Text', '<p>Text</p>', 'Text'], ['Heading', '<h2>Heading</h2>', 'Heading'], ['List', '<ul>\n  <li>List item</li>\n</ul>', 'List item'], ['Callout', '<div class="deck-callout"><p>Callout</p></div>', 'Callout']];
    // Called by openInsert(): the + beside the marker, and Add on a phone.
    function deckInsert() {
      const L = liveState, block = deckBlock(markerBlock?.block.closest('[data-block]'));
      if (!block || busy || previewing || L.broken) return;
      closeNote();
      const insert = (html, words) => {
        closeNote();
        if (L.drawn !== currentText(L.file)) return;
        const siblings = deckSiblings(block), made = H.insertChild(L.drawn, block.node.parent, siblings.indexOf(block.node) + 1, html);
        if (made.error !== undefined) { if (made.error) liveNote(made.error); return; }
        const at = made.text.indexOf(words, made.caret);
        liveSet(made.text, 'insert', at, at + words.length);
      };
      const remove = () => {
        closeNote();
        if (L.drawn !== currentText(L.file)) return;
        const made = H.removeChild(L.drawn, block.node.parent, deckSiblings(block).indexOf(block.node));
        if (made.error !== undefined) { if (made.error) liveNote(made.error); return; }
        marker?.remove(); marker = null; markerBlock = null; placedFor = null;
        liveSet(made.text, 'remove');
      };
      const slide = block.el.matches('.deck-slide'), item = block.node.name === 'li';
      const adds = slide ? [] : item ? [['List item', '<li>List item</li>', 'List item']] : block.node.parent?.name === 'ul' || block.node.parent?.name === 'ol' ? [] : DECK_BLOCKS;
      const box = element('div', { class: 'note inserts', role: 'menu', 'aria-label': 'Add a block below' },
        adds.map(([label, html, words]) => button(label, () => insert(html, words), { class: 'small quiet', role: 'menuitem' })),
        can('assets') ? button('Image', () => { closeNote(); pickImage({ kind: 'insert', blockEl: block.el, position: 'after' }); }, { class: 'small quiet', role: 'menuitem' }) : null,
        element('span', { class: 'sub label' }, 'This block'),
        button('Edit source', () => { closeNote(); deckSource(block.el); }, { class: 'small quiet', role: 'menuitem', 'aria-label': 'Edit this block’s HTML' }),
        slide ? null : button('Remove', remove, { class: 'small quiet', role: 'menuitem', 'aria-label': 'Remove this block' }));
      note = { box };
      root.append(box); placeMarker(); box.querySelector('button').focus();
    }
    // Called by openBlockSource(): the HTML of one block in a small editor beside it. Apply
    // writes it into the draft as one Undo step; the slide is drawn again from the draft.
    function deckSource(el, only = null) {
      const L = liveState, block = deckBlock(el);
      if (!block || !el.isConnected || busy || restored || previewing || modal || L.broken || L.drawn !== currentText(L.file)) return;
      closeBlockSource(); closeNote();
      const text = L.drawn;
      // `only` is one run of text inside a figure (an SVG label): its words, not its markup.
      const [from, to] = only ? [only.start, only.end] : [block.node.start, block.node.end], source = text.slice(from, to);
      const shown = only ? H.decode(source).text : source;
      const kind = only ? 'Figure text' : block.el.matches('.deck-slide') ? 'Slide · HTML' : `<${block.node.rawName}> · HTML`;
      const hint = only ? 'The words of this label. They are written into the figure as text.' : block.kind === 'opaque' ? 'Shown as built: the editor does not draw this itself. Its HTML can be changed here.' : 'The HTML of this block, as it is in the file.';
      const area = element('textarea', { rows: String(Math.max(only ? 2 : 3, Math.min(16, shown.split('\n').length + 1))), 'aria-label': only ? 'Text of this figure label' : `HTML source of this block (${block.node.rawName})`, spellcheck: only ? 'true' : 'false', autocapitalize: 'off', autocomplete: 'off' });
      area.value = shown;
      const status = element('p', { class: 'sub', role: 'status' }, 'Apply puts it in your draft as one Undo step.');
      const apply = () => {
        if (!liveState || busy || restored || previewing) return;
        const now = currentText(L.file);
        // The draft may have moved on while this was open: find the same source again.
        const at = now.slice(from, to) === source ? from : now.indexOf(source) >= 0 && now.indexOf(source) === now.lastIndexOf(source) ? now.indexOf(source) : -1;
        if (at < 0) { status.textContent = 'This block has changed in the draft since you opened it. Copy your text, cancel, and open the block again.'; status.setAttribute('role', 'alert'); return; }
        const value = only ? H.patchText(source, area.value.replace(/\s*\n\s*/g, ' ')) : area.value.replace(/\r/g, '');
        if (value === source) return closeBlockSource(true);
        if (only && !normalize(area.value)) { status.textContent = 'A label needs some text. To take it out, edit the figure’s source.'; status.setAttribute('role', 'alert'); return; }
        const next = now.slice(0, at) + value + now.slice(at + source.length);
        let deck = null;
        try { deck = H.slides(next, H.parse(next), L.selector); } catch { deck = null; }
        if (!deck?.slides.length) { status.textContent = 'With this the file would no longer hold the deck’s slides. Check the tags are closed.'; status.setAttribute('role', 'alert'); return; }
        closeBlockSource();
        liveSet(next, 'source');
      };
      area.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); apply(); } });
      const box = element('div', { class: 'srcbox', role: 'dialog', 'aria-label': only ? 'Edit this label' : 'Edit this block’s source' },
        element('span', { class: 'eyebrow' }, kind), element('p', { class: 'sub' }, hint), area, status,
        element('div', { class: 'row' }, button('Apply', apply, { class: 'primary small', title: 'Apply (Ctrl+Enter)' }), button('Cancel', () => closeBlockSource(true), { class: 'quiet small', title: 'Cancel (Esc)' })));
      srcBox = { box, el, index: Number(el.dataset.block), source };
      el.classList.add('copycat-source-open');
      root.append(box); placeBlockSource(); area.focus({ preventScroll: true });
    }
    // A click on a label inside a figure the source names (svgText) opens that label's words.
    function deckFigureText(target) {
      const L = liveState, text = target?.closest?.('text');
      const names = info(L.file)?.svgText;
      if (!text || !names || !text.closest('svg')?.closest('[data-block]')) return null;
      try { if (names !== true && !text.closest(names)) return null; } catch { return null; }
      const run = [...text.childNodes].map(n => (n.nodeType === 3 ? L.map.get(n) : n.nodeType === 1 && n.childNodes.length === 1 ? L.map.get(n.firstChild) : null)).find(n => n?.type === 'text' && L.drawn.slice(n.start, n.end).trim());
      return run ? { el: text.closest('svg').closest('[data-block]'), run } : null;
    }
    // Called by describeImage(): the words read out in place of an image.
    function deckDescribe(event) {
      const L = liveState, node = event.target?.tagName === 'IMG' ? L.map.get(event.target) : null;
      if (!node || busy || previewing || restored || L.drawn !== currentText(L.file)) return;
      const had = H.attrValue(L.drawn, node, 'alt') ?? '', next = prompt('Describe this image for people who cannot see it', had);
      if (next === null || next === had) return;
      closeBlockSource();
      liveSet(H.setAttr(L.drawn, node, 'alt', normalize(next)), 'image');
    }
    // ---- slides
    const DECK_LAYOUTS = [
      ['Title', 'Title', '<p class="deck-eyebrow">Section</p>\n    <h1>Title</h1>\n    <p class="deck-lede">The opening line.</p>'],
      ['Statement', 'Statement', '<p class="deck-eyebrow">Section</p>\n    <h2>Statement</h2>\n    <p>One screen of argument.</p>\n    <div class="deck-callout"><p>The sentence to repeat back.</p></div>'],
      ['Bullets', 'Bullets', '<p class="deck-eyebrow">Section</p>\n    <h2>Bullets</h2>\n    <ul>\n      <li>First point</li>\n      <li>Second point</li>\n      <li>Third point</li>\n    </ul>'],
      ['Two columns', 'Two columns', '<p class="deck-eyebrow">Section</p>\n    <h2>Two columns</h2>\n    <div class="deck-grid two">\n      <div class="deck-cell"><b>One side</b><p>What it says.</p></div>\n      <div class="deck-cell"><b>The other</b><p>What it says.</p></div>\n    </div>'],
      ['Figures', 'Figures', '<p class="deck-eyebrow">Section</p>\n    <h2>Figures</h2>\n    <div class="deck-stat-row">\n      <div class="deck-stat"><b>00</b><span>the number that carries the claim</span></div>\n      <div class="deck-stat"><b>00</b><span>its denominator</span></div>\n    </div>'],
    ];
    const deckReady = () => { const L = liveState; return !!L?.deck && !busy && !previewing && !restored && !L.broken && L.drawn === currentText(L.file) && L.synced === L.drawn; };
    // Slides can be added, removed and reordered only where artoo-deck can be told (0.2.0 on).
    const deckCanArrange = () => !!deckApi();
    const DECK_OLD = 'This deck’s artoo-deck is older than 0.2.0, which cannot take slides being added, removed or reordered while the page is open. Run “artoo lib update artoo-deck” in the artifact, then reload.';
    // One change to the deck's slides, as one Undo step. `then` is the slide to show afterwards.
    function deckSlideEdit(next, then) {
      liveSet(next, 'slide');
      if (Number.isInteger(then)) deckGo(then);
    }
    function deckAddSlide(layout) {
      const L = liveState, i = deckIndex(), here = L.slides[i];
      if (!deckReady() || !here) return;
      if (!deckCanArrange()) return liveNote(DECK_OLD);
      const [, title, body] = DECK_LAYOUTS.find(l => l[0] === layout) || DECK_LAYOUTS[0];
      const html = `<section class="deck-slide" data-act="${H.escapeAttr(here.info.act || 'Slides')}" data-short="${H.escapeAttr(title)}">\n  <div class="deck-inner">\n    ${body}\n  </div>\n</section>`;
      const made = H.insertChild(L.drawn, L.stage, i + 1, html);
      if (made.error !== undefined) return liveNote(made.error || 'A slide cannot be added here.');
      deckSlideEdit(made.text, i + 1);
      const at = L.drawn.indexOf(`>${title}<`, L.slides[i + 1]?.node.start ?? 0);
      if (at >= 0) deckSelect(at + 1, at + 1 + title.length);
    }
    function deckDuplicateSlide() {
      const L = liveState, i = deckIndex(), here = L.slides[i];
      if (!deckReady() || !here) return;
      if (!deckCanArrange()) return liveNote(DECK_OLD);
      const pieces = H.pieces(L.drawn, L.stage);
      if (!pieces) return liveNote('There is text between the slides in the file, so a slide cannot be added in place.');
      const piece = pieces.list[i], copy = (i === 0 ? pieces.list[1]?.lead ?? '\n\n' : piece.lead) + here.src;
      deckSlideEdit(L.drawn.slice(0, piece.end) + copy + L.drawn.slice(piece.end), i + 1);
    }
    function deckDeleteSlide() {
      const L = liveState, i = deckIndex(), here = L.slides[i];
      if (!deckReady() || !here) return;
      if (!deckCanArrange()) return liveNote(DECK_OLD);
      if (L.slides.length < 2) return liveNote('A deck keeps at least one slide.');
      if (!confirm(`Delete slide ${i + 1}${here.info.short ? `, “${here.info.short}”` : ''}? Undo brings it back.`)) return;
      const made = H.removeChild(L.drawn, L.stage, i);
      if (made.error !== undefined) return liveNote(made.error || 'This slide cannot be removed here.');
      deckSlideEdit(made.text, Math.min(i, L.slides.length - 2));
    }
    // A slide that lands between slides of another act joins that act, so acts stay runs of slides.
    function deckMoveSlide(from, to) {
      const L = liveState;
      if (!deckReady() || from === to || !L.slides[from] || !L.slides[to]) return;
      if (!deckCanArrange()) return liveNote(DECK_OLD);
      const made = H.moveChild(L.drawn, L.stage, from, to);
      if (made.error !== undefined) return liveNote(made.error || 'This slide cannot be moved here.');
      let next = made.text;
      const deck = H.slides(next, H.parse(next), L.selector), moved = deck?.slides[to];
      const before = deck?.slides[to - 1]?.act ?? null, after = deck?.slides[to + 1]?.act ?? null;
      if (moved && moved.act !== before && moved.act !== after && (before ?? after) !== null) next = H.setAttr(next, moved.node, 'data-act', before ?? after);
      const showing = deckIndex() === from;
      liveSet(next, 'slide');
      if (showing) deckGo(to);
    }
    function deckLabels(short, act, wholeAct) {
      const L = liveState, i = deckIndex(), here = L.slides[i];
      if (!deckReady() || !here) return;
      const was = here.info.act;
      // An act is a run of slides with the same data-act: renaming it renames the run.
      let first = i, last = i;
      if (wholeAct) { while (first > 0 && L.slides[first - 1].info.act === was) first--; while (last < L.slides.length - 1 && L.slides[last + 1].info.act === was) last++; }
      let next = L.drawn;
      for (let k = last; k >= first; k--) {
        const node = L.slides[k].node;
        // Later attributes first, so the earlier one's place in the tag does not move.
        const edits = [k === i && short !== (here.info.short ?? '') ? ['data-short', short || null] : null, act !== (L.slides[k].info.act ?? '') ? ['data-act', act || null] : null].filter(Boolean)
          .sort((x, y) => (H.attrOf(node, y[0])?.start ?? Infinity) - (H.attrOf(node, x[0])?.start ?? Infinity));
        // An attribute that is not there yet is added at the end of the tag, after the ones that are.
        for (const [name, value] of edits.filter(e => !H.attrOf(node, e[0]))) next = H.setAttr(next, node, name, value);
        for (const [name, value] of edits.filter(e => H.attrOf(node, e[0]))) next = H.setAttr(next, node, name, value);
      }
      if (next !== L.drawn) liveSet(next, 'slide');
    }
    function deckShowNotes() {
      if (document.body.classList.contains('deck-show-notes')) return;
      if (deckApi()?.toggle) deckApi().toggle('deck-show-notes', true); else document.querySelector('[data-deck-toggle=notes]')?.click();
    }
    // The slide's speaker note: shown and given the caret, or added when the slide has none.
    function deckNote() {
      const L = liveState, i = deckIndex(), here = L.slides[i];
      if (!deckReady() || !here) return;
      deckShowNotes();
      if (here.info.notes) {
        const words = H.leaves(L.drawn, here.info.notes).filter(l => l.kind === 'block').at(-1)?.node;
        if (words) deckSelect(words.closeStart);
        here.info.notes.dom?.scrollIntoView?.({ block: 'nearest' });
        return;
      }
      const example = L.slides.map(s => s.info.notes).find(Boolean);
      const label = example ? H.elements(example).find(el => el.name === 'b') : null;
      const html = `<aside class="deck-notes">${label ? L.drawn.slice(label.start, label.end) : '<b>Speaker note</b>'}\n  <p>Note</p>\n</aside>`;
      const made = H.insertChild(L.drawn, here.info.inner, Infinity, html);
      if (made.error !== undefined) return liveNote(made.error || 'A note cannot be added to this slide in place. Edit the slide’s source.');
      const at = made.text.indexOf('<p>Note</p>', made.caret) + 3;
      liveSet(made.text, 'note', at, at + 4);
      liveState.slides[i]?.info.notes?.dom?.scrollIntoView?.({ block: 'nearest' });
    }
    let deckMenu = null;
    function closeDeckMenu() { deckMenu?.remove(); deckMenu = null; root.querySelector('.bar .slide')?.setAttribute('aria-expanded', 'false'); }
    function toggleDeckMenu() {
      if (deckMenu) return closeDeckMenu();
      const L = liveState; if (!L?.deck) return;
      closeNote();
      const i = deckIndex(), here = L.slides[i], off = deckReady() ? {} : { disabled: '' }, arrange = deckCanArrange() && deckReady() ? {} : { disabled: '' };
      const run = action => () => { closeDeckMenu(); action(); };
      const short = element('input', { type: 'text', value: here?.info.short ?? '', 'aria-label': 'Short label of this slide', maxlength: '80', ...off });
      const act = element('input', { type: 'text', value: here?.info.act ?? '', 'aria-label': 'Act this slide belongs to', maxlength: '80', ...off });
      const whole = element('input', { type: 'checkbox', id: 'cc-act', checked: '', ...off });
      const apply = run(() => deckLabels(normalize(short.value), normalize(act.value), whole.checked));
      const key = event => { event.stopPropagation(); if (event.key === 'Enter') { event.preventDefault(); apply(); } if (event.key === 'Escape') closeDeckMenu(); };
      short.addEventListener('keydown', key); act.addEventListener('keydown', key);
      deckMenu = element('div', { class: 'note deckmenu', role: 'dialog', 'aria-label': 'This slide' },
        element('span', { class: 'eyebrow' }, `Slide ${i + 1} of ${L.slides.length}`),
        element('label', {}, element('span', {}, 'Short label'), short),
        element('label', {}, element('span', {}, 'Act'), act),
        element('label', { for: 'cc-act' }, whole, ' Rename the act for every slide in it'),
        element('div', { class: 'grid' }, button('Apply labels', apply, { class: 'small primary', ...off })),
        element('span', { class: 'sub' }, deckCanArrange() ? 'Add a slide after this one' : DECK_OLD),
        element('div', { class: 'grid' }, DECK_LAYOUTS.map(([name]) => button(name, run(() => deckAddSlide(name)), { class: 'small', 'aria-label': `Add a ${name} slide after this one`, ...arrange }))),
        element('div', { class: 'grid' },
          button('Duplicate', run(deckDuplicateSlide), { class: 'small', 'aria-label': 'Duplicate this slide', ...arrange }),
          button('Move earlier', run(() => deckMoveSlide(i, i - 1)), { class: 'small', 'aria-label': 'Move this slide earlier', ...(i > 0 ? arrange : { disabled: '' }) }),
          button('Move later', run(() => deckMoveSlide(i, i + 1)), { class: 'small', 'aria-label': 'Move this slide later', ...(i < L.slides.length - 1 ? arrange : { disabled: '' }) }),
          button(here?.info.notes ? 'Go to its note' : 'Add a speaker note', run(deckNote), { class: 'small', ...off }),
          button('Edit slide source', run(() => deckSource(here.el)), { class: 'small', 'aria-label': 'Edit this slide’s HTML', ...off }),
          button('Delete…', run(deckDeleteSlide), { class: 'small danger', 'aria-label': 'Delete this slide', ...(L.slides.length > 1 ? arrange : { disabled: '' }) })),
        button('Close', closeDeckMenu, { class: 'quiet small' }));
      root.append(deckMenu);
      root.querySelector('.bar .slide')?.setAttribute('aria-expanded', 'true');
      if (!touch()) short.focus();
    }
    // Called by render(): the bar's Slide button.
    const deckButton = () => (liveState?.deck ? button('Slide', toggleDeckMenu, { class: 'slide', 'aria-haspopup': 'dialog', 'aria-expanded': String(!!deckMenu), title: 'Add, duplicate, move or delete this slide; its labels and its speaker note' }) : null);
    // Called by renderPaper(): a deck prints one slide to a sheet, so its length is its slides.
    function deckPaper(small) {
      small.querySelector('.paper')?.remove();
      const n = liveState.slides.length;
      small.append(element('span', { class: 'paper', title: 'A deck prints one slide to a page' }, ` · ${n} ${n === 1 ? 'slide' : 'slides'}`));
    }
    // Dragging a slide in artoo-deck's overview reorders the deck (with a mouse or pen; on a
    // touch screen the overview scrolls, and Move earlier and Move later do the same).
    function deckOverviewDown(event) {
      const item = event.target.closest?.('.deck-ov-item');
      if (!item || event.button || event.pointerType === 'touch' || !deckReady() || !deckCanArrange()) return;
      const from = Number(item.dataset.index), start = { x: event.clientX, y: event.clientY };
      let active = false, to = null;
      const clear = () => document.querySelectorAll('.copycat-ov-before,.copycat-ov-after').forEach(el => el.classList.remove('copycat-ov-before', 'copycat-ov-after'));
      const move = ev => {
        if (!active) { if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 8) return; active = true; item.classList.add('copycat-ov-drag'); }
        clear(); to = null;
        const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.deck-ov-item');
        if (!over || over === item) return;
        const r = over.getBoundingClientRect(), after = ev.clientX > r.left + r.width / 2;
        over.classList.add(after ? 'copycat-ov-after' : 'copycat-ov-before');
        const at = Number(over.dataset.index) + (after ? 1 : 0);
        to = at === from || at === from + 1 ? null : at > from ? at - 1 : at;
      };
      const up = () => {
        document.removeEventListener('pointermove', move);
        clear(); item.classList.remove('copycat-ov-drag');
        if (!active) return;
        // The click that ends a drag is not a choice of slide.
        const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); };
        document.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => document.removeEventListener('click', swallow, true), 0);
        if (to !== null) deckMoveSlide(from, to);
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up, { once: true });
    }
    // ---- review, comments, the agent
    // Called by stepEntries(): the change walk goes slide by slide.
    const deckSlideNodes = text => { try { return H.slides(text, H.parse(text), liveState.selector)?.slides.map(s => s.node) || []; } catch { return []; } };
    function deckStepEntries() {
      const L = liveState, saved = bases[L.file].text, text = currentText(L.file);
      if (L.broken) return [];
      const made = [];
      for (const turn of chat.turns) for (const p of turn.proposals || []) if (chat.applied[`${turn.id}:${p.key}`] && p.file === L.file)
        made.push({ turn, p, lines: p.replace.split('\n').map(line => line.trim()).filter(line => line.length > 8) });
      const blocks = L.slides.map(s => s.node);
      return L.slides.map((s, index) => ({ el: s.el, index, block: s.node, source: s.src, text, blocks, by: made.filter(m => m.lines.some(line => s.src.includes(line))) })).filter(e => !saved.includes(e.source));
    }
    // The slide a comment sits on, from where its anchor is in the saved file.
    function deckSlideOf(c) {
      const L = liveState;
      if (!L?.deck || c.file !== L.file || !bases[L.file]) return -1;
      const at = Number.isInteger(c.anchor?.start) ? c.anchor.start : Number.isInteger(c.start) ? c.start : -1;
      if (at < 0) return Number.isInteger(c.slide) ? c.slide - 1 : -1;
      if (L.savedFor !== bases[L.file].text) { L.savedFor = bases[L.file].text; L.savedSlides = deckSlideNodes(L.savedFor); }
      return L.savedSlides.findIndex(s => s.start <= at && at < s.end);
    }
    // Called by commentsPanel(): where a comment is, in slides.
    function deckWhere(c) {
      const i = deckSlideOf(c);
      if (i < 0) return '';
      const short = liveState.slides[i]?.info.short;
      return `Slide ${i + 1}${short ? ` · ${short}` : ''}`;
    }
    function deckShowComment(c) { const i = deckSlideOf(c); if (i >= 0) deckGo(i); }
    // Called by highlights(): a comment on a slide that is not in view has no place on screen.
    const deckHidden = range => { if (!liveState?.deck || !range) return false; const el = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement; const slide = el?.closest?.('.deck-slide'); return !!slide && !slide.hasAttribute('data-active'); };
    // Called by sendChat() and the comment composer: a request made on a deck says which slide is in view.
    const deckFocus = selection => (liveState?.deck ? { ...(selection || {}), slide: deckIndex() } : selection);
    // ---- keys, touches and the life of the mode
    function deckKey(event) {
      const L = liveState;
      if (!L?.deck || previewing || busy || restored) return;
      const leaf = event.target.closest?.('[data-cc-leaf]');
      if (!leaf || !L.scope.contains(leaf)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (event.key === 'Enter') { event.preventDefault(); if (!event.isComposing && !event.shiftKey && !mod) deckEnter(); }
      else if ((event.key === 'Backspace' || event.key === 'Delete') && !mod) deckDelete(leaf, event);
      else if (mod && !event.altKey && ['b', 'i', 'k'].includes(event.key.toLowerCase())) { event.preventDefault(); liveFormat({ b: 'strong', i: 'em', k: 'a' }[event.key.toLowerCase()]); }
    }
    function deckBeforeInput(event) {
      const leaf = event.target.closest?.('[data-cc-leaf]');
      if (!leaf) return;
      if (previewing || busy || restored || liveState.broken) { event.preventDefault(); return; }
      const type = event.inputType || '';
      // An on-screen keyboard's Enter arrives here without a keydown that names it.
      if (type === 'insertParagraph' || type === 'insertLineBreak') { if (event.cancelable && !event.isComposing) { event.preventDefault(); deckEnter(); } }
      else if (type === 'formatBold' || type === 'formatItalic') { event.preventDefault(); liveFormat(type === 'formatBold' ? 'strong' : 'em'); }
      else if (type.startsWith('format') || type === 'insertFromDrop') event.preventDefault();
      else if (PLAIN !== 'plaintext-only' && (type === 'insertFromPaste' || type === 'insertFromYank')) {
        const text = event.dataTransfer?.getData('text/plain') || '';
        event.preventDefault();
        if (text) document.execCommand('insertText', false, text.replace(/\s*\n\s*/g, ' '));
      }
    }
    const deckOnInput = event => { const leaf = event.target.closest?.('[data-cc-leaf]'); if (leaf) deckInput(leaf, event); };
    const deckComposed = event => { const leaf = event.target.closest?.('[data-cc-leaf]'); setTimeout(() => { if (leaf?.isConnected && liveState?.deck) deckInput(leaf); }, 0); };
    // A link inside a slide is text being edited, not somewhere to go; a figure label opens its words.
    function deckClick(event) {
      if (!liveState?.deck || previewing) return;
      if (event.target.closest?.('a[href]') && liveState.scope.contains(event.target)) event.preventDefault();
      const label = !busy && !restored && event.detail < 2 && liveState.drawn === currentText(liveState.file) ? deckFigureText(event.target) : null;
      if (label) { event.stopImmediatePropagation(); deckSource(label.el, label.run); }
    }
    // While the caret is in a slide's text, a swipe is a selection being made or a caret
    // being placed: it stays with the text. Stopped here, on the stage, before artoo-deck's
    // own listeners on the same element hear it (0.2.0 also checks this for itself).
    function deckTouch(event) {
      const leaf = event.target.closest?.('[data-cc-leaf]');
      const typing = !!leaf && (leaf === document.activeElement || leaf.contains(document.activeElement));
      if (typing || (leaf && !document.getSelection()?.isCollapsed) || moving?.active) event.stopPropagation();
    }
    // Keys pressed in the editor's own panels and the chat are theirs: stopped as they leave
    // those elements, before artoo-deck's listener on the document (which, before 0.2.0,
    // could not see that they began in a text box inside a shadow root).
    function deckKeyGuard(event) { if (event.target === host || event.target === chat.mount) event.stopPropagation(); }
    let deckWatch = null;
    function deckSlideShown() {
      closeDeckMenu();
      if (markerBlock && !markerBlock.block.closest?.('.deck-slide')?.hasAttribute('data-active')) { closeNote(); marker?.remove(); adder?.remove(); markerBlock = null; placedFor = null; syncBlockbar(); }
      if (srcBox && !srcBox.el.closest('.deck-slide')?.hasAttribute('data-active')) closeBlockSource();
      selectionChip?.remove(); selectionChip = null;
      scheduleHighlights(); renderPaper();
    }
    // Called first in startLive(). True when the page is a deck this section has taken on.
    async function startDeck() {
      const why = reason => { host.dataset.live = reason; return false; };
      if (!page.deck) return false;
      if (!H) return why('no HTML model');
      if (restored) return why('an older draft is waiting');
      if (!document.body.classList.contains('deck-root')) return why('the page is not an artoo-deck deck (no body.deck-root)');
      const s = (page.sources || []).find(s => s.kind === 'html' && s.live && s.sourceView && !s.locked);
      if (!s) return why('no live HTML source on this page');
      const selector = s.scope || '[data-deck]', scope = document.querySelector(selector);
      if (!scope) return why(`the deck’s stage (${selector}) is not on the page`);
      try { await base(s.file); } catch { return why('source could not be read'); }
      // Text of this file that was bound for plain editing is handed back as it was; an
      // edit kept on one of those from an earlier visit is carried into the draft.
      const mine = bindings.filter(b => b.node.file === s.file);
      let text = sourceDrafts[s.file] ?? bases[s.file].text;
      if (!(s.file in sourceDrafts)) for (const b of mine.filter(b => isChanged(b) && Number.isInteger(b.node.start)).sort((a, c) => c.node.start - a.node.start))
        text = text.slice(0, b.node.start) + H.patchText(text.slice(b.node.start, b.node.end), b.span.textContent) + text.slice(b.node.end);
      for (const b of mine) b.span.replaceWith(b.originalElement || document.createTextNode(b.original));
      bindings = bindings.filter(b => !mine.includes(b));
      const saved = bases[s.file].text, els = [...scope.children].filter(el => el.classList.contains('deck-slide'));
      let found = null;
      try { found = H.slides(saved, H.parse(saved), selector); } catch { found = null; }
      if (!found || !els.length || found.slides.length !== els.length) return why(`the page is not the file slide for slide (${found ? found.slides.length : 0} slides in the file, ${els.length} on the page)`);
      // Each slide on the page must be its source: matched element for element, or, drawn
      // from the source, saying the same words in the same number of elements. One that is
      // neither stays as built, and is edited as source.
      const probe = new WeakMap();
      let built = 0;
      const slides = found.slides.map((sn, i) => {
        const src = saved.slice(sn.start, sn.end);
        if (deckAdopt(sn.node, els[i], saved, probe)) return { el: els[i], src, opaque: false };
        const fresh = deckBuild(sn.node, saved, probe);
        const fits = deckSquash(fresh.textContent) === deckSquash(els[i].textContent) && fresh.querySelectorAll('*').length === els[i].querySelectorAll('*').length;
        if (!fits) built++;
        return { el: els[i], src: fits ? '\u0000' : src, opaque: !fits };
      });
      if (text !== saved) sourceDrafts[s.file] = text;
      liveState = { deck: true, file: s.file, scope, selector, kept: [], tail: [], hide: 0, opaque: new Map(), shells: [], undo: [], pending: null, drawn: null, mode: null, lastKind: null, lastAt: 0,
        slides, blocks: [], map: new WeakMap(), tree: null, stage: null, labels: null, broken: false, outdated: false };
      document.documentElement.classList.add('copycat-deck');
      document.head.append(element('style', { id: 'copycat-deck-style' }, deckPageStyle));
      scope.addEventListener('keydown', deckKey);
      scope.addEventListener('beforeinput', deckBeforeInput);
      scope.addEventListener('input', deckOnInput);
      scope.addEventListener('compositionend', deckComposed);
      scope.addEventListener('click', deckClick, true);
      scope.addEventListener('touchstart', deckTouch, { capture: true, passive: true });
      document.documentElement.addEventListener('keydown', deckKeyGuard);
      document.querySelector('[data-deck-overview]')?.addEventListener('pointerdown', deckOverviewDown);
      deckWatch = new MutationObserver(deckSlideShown);
      deckWatch.observe(scope, { attributes: true, attributeFilter: ['data-active'], subtree: true });
      host.dataset.live = 'on'; host.dataset.deck = built ? `${built} of ${slides.length} slides shown as built` : 'on';
      host.dataset.deckArrange = deckCanArrange() ? 'on' : 'artoo-deck before 0.2.0';
      drawLive();
      return true;
    }
    // Called by close().
    function deckStop() {
      const L = liveState;
      closeDeckMenu(); deckWatch?.disconnect(); deckWatch = null;
      document.documentElement.removeEventListener('keydown', deckKeyGuard);
      document.documentElement.classList.remove('copycat-deck');
      document.querySelector('#copycat-deck-style')?.remove();
      document.querySelector('[data-deck-overview]')?.removeEventListener('pointerdown', deckOverviewDown);
      if (!L?.deck) return;
      for (const [name, handler, capture] of [['keydown', deckKey], ['beforeinput', deckBeforeInput], ['input', deckOnInput], ['compositionend', deckComposed], ['click', deckClick, true], ['touchstart', deckTouch, true]]) L.scope.removeEventListener(name, handler, !!capture);
      for (const el of L.scope.querySelectorAll('[data-cc-leaf]')) { el.removeAttribute('contenteditable'); el.removeAttribute('data-cc-leaf'); el.removeAttribute('spellcheck'); el.classList.remove('copycat-text'); }
      for (const el of L.scope.querySelectorAll('[data-block],.copycat-opaque,.copycat-edited,.copycat-by-agent')) { el.removeAttribute('data-block'); el.removeAttribute('tabindex'); el.classList.remove('copycat-opaque', 'copycat-edited', 'copycat-by-agent'); }
    }

    // ------------------------------------------------------------ lifecycle
    function beforeUnload(event) { if (editCount()) { event.preventDefault(); event.returnValue = ''; } }
    function keydown(event) {
      if (flowKey(event)) return;
      // Undo works on the live page wherever the caret is, not only inside its text.
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z' && liveState?.undo.length && !modal
        && !event.composedPath().some(n => ['TEXTAREA', 'INPUT'].includes(n.tagName) || n.classList?.contains('copycat-live'))) { event.preventDefault(); liveUndo(); return; }
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && ['b', 'i'].includes(event.key.toLowerCase()) && !modal && formatTarget()) {
        event.preventDefault(); formatText(event.key.toLowerCase() === 'b' ? 'bold' : 'italic'); return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 's') { event.preventDefault(); if (modal) closeSource(); panel = 'review'; render(); }
      if (event.key === 'Escape') {
        if (note) closeNote();
        else if (root.querySelector('.composer')) { root.querySelector('.composer').remove(); composer = null; }
        else if (modal) closeSource();
        else if (panel) { panel = null; render(); }
      }
    }
    async function close() {
      if (busy) return;
      if (editCount() && !confirm('Close Copycat? Your draft will be kept for next time.')) return;
      clearTimeout(draftTimer); clearTimeout(publishTimer);
      if (page && !restored) {
        try { await draftQueue; const value = draft(); await bridge.setDraft(empty(value) ? null : value); }
        catch (error) { message = `Could not keep your draft: ${error.message}. Export changes before closing.`; failed = true; panel = 'review'; render(); return; }
      }
      for (const b of bindings) { if (b.createdElement) b.createdElement.remove(); else b.span.replaceWith(b.originalElement || document.createTextNode(b.original)); }
      sharedStop();
      clearTimeout(chat.timer); unfollowChat(); if (chat.view) { chat.view.unmount(); chat.mount.remove(); chat.view = null; chat.mount = null; }
      chatLayout({});
      stripStop();
      host.remove(); document.querySelector('#copycat-page-style')?.remove();
      document.documentElement.classList.remove('copycat-preview');
      if (typeof CSS !== 'undefined' && CSS.highlights) { CSS.highlights.delete('copycat-comment'); CSS.highlights.delete('copycat-comment-active'); }
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('pointermove', onPointer);
      document.removeEventListener('focusin', onPointer);
      document.removeEventListener('paste', onPaste, true); document.removeEventListener('dragover', onDragOver); document.removeEventListener('dragleave', onDragLeave); document.removeEventListener('drop', onDrop); document.removeEventListener('dragend', clearDropIndicator); document.removeEventListener('dblclick', describeImage);
      clearDropIndicator();
      closeNote(); marker?.remove(); marker = null;
      deckStop();
      flowClose();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('selectionchange', onSelection);
      document.removeEventListener('visibilitychange', chatVisibility); window.removeEventListener('pagehide', chatVisibility); window.removeEventListener('pageshow', chatVisibility); window.removeEventListener('online', chatOnline);
      mobileStop();
      session = null;
      if (bridge.host) {
        const reopen = element('button', { type: 'button', id: 'copycat-reopen', 'aria-label': 'Open Copycat editor', style: 'position:fixed;z-index:2147483646;bottom:16px;right:16px;font:italic bold 20px Georgia;color:#fff;background:#205e48;border:0;border-radius:20px;padding:6px 14px;cursor:pointer' }, 'cc.');
        reopen.addEventListener('click', () => { reopen.remove(); open(bridge); });
        document.body.append(reopen);
      }
    }
    session = { show: () => { panel = panel === 'review' ? null : 'review'; render(); }, close };
    try {
      page = expand(await bridge.page());
      const scope = document.querySelector(page.selector);
      if (!scope) throw new Error('The connected article is not on this page.');
      // Group nodes by where they may appear; a text node is bound only when exactly one
      // node can claim it and that node appears exactly once.
      const groups = new Map();
      const byId = new Map(page.nodes.map(n => [n.id, n]));
      for (const node of page.nodes) {
        if (node.hidden) continue;
        const key = [node.scope || page.selector, node.exclude || '', node.within || ''].join('\0');
        if (!groups.has(key)) groups.set(key, { scope: node.scope || page.selector, exclude: node.exclude, within: node.within, texts: new Map() });
        const texts = groups.get(key).texts;
        texts.set(normalize(node.text), texts.has(normalize(node.text)) ? null : node);
      }
      for (const alias of page.aliases || []) {
        const node = byId.get(alias.id);
        if (!node) continue;
        const group = groups.get([node.scope || page.selector, node.exclude || '', node.within || ''].join('\0'));
        if (!group.texts.has(alias.text) || group.texts.get(alias.text)?.id === node.id) group.texts.set(alias.text, node);
        else group.texts.set(alias.text, null);
      }
      const claims = new Map();
      const uses = new Map();
      for (const group of groups.values()) {
        for (const el of document.querySelectorAll(group.scope)) {
          if (el.closest('script,style,textarea,input,button,[contenteditable],svg,copycat-editor')) continue;
          // Formatted text Copycat saved earlier is one element on a rebuilt page, and is claimed whole.
          for (const rich of el.querySelectorAll('[data-copycat-rich="1"]')) {
            if ((group.exclude && rich.closest(group.exclude)) || (group.within && !rich.closest(group.within)) || rich.closest('[contenteditable]')) continue;
            const node = group.texts.get(normalize(rich.textContent));
            if (!node) continue;
            if (!claims.has(rich)) claims.set(rich, new Set());
            claims.get(rich).add(node);
            uses.set(node.id, (uses.get(node.id) || 0) + 1);
          }
          // Whole subtrees that can never be edited (charts, controls, excluded parts) are skipped.
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode(node) {
            if (node.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
            if (SKIP_TAGS.has(node.localName) || node.hasAttribute('contenteditable') || node.dataset.copycatRich === '1') return NodeFilter.FILTER_REJECT;
            if (group.exclude && node.matches(group.exclude)) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_SKIP;
          } });
          while (walker.nextNode()) {
            const text = walker.currentNode;
            const parent = text.parentElement;
            if (!parent) continue;
            if (group.within && !parent.closest(group.within)) continue;
            const node = group.texts.get(normalize(text.textContent));
            if (!node) continue;
            if (!claims.has(text)) claims.set(text, new Set());
            claims.get(text).add(node);
            uses.set(node.id, (uses.get(node.id) || 0) + 1);
          }
        }
      }
      for (const [text, nodes] of claims) {
        if (nodes.size !== 1) continue;
        const node = [...nodes][0];
        if (uses.get(node.id) !== 1) continue;
        // Formatted source text is shown formatted, whether the page was built with it or before it.
        const rich = F && node.runs ? node.runs : null;
        const initial = !rich && normalize(text.textContent) === normalize(node.text) ? text.textContent : node.text;
        const b = bind(node, initial, text.textContent, text.parentElement.tagName.toLowerCase());
        if (rich) { setText(b, node.text, rich); b.beforeRuns = runsOf(b); }
        if (text.nodeType === 1) b.originalElement = text.cloneNode(true);
        text.replaceWith(b.span); bindings.push(b);
      }
      for (const added of page.insertions || []) {
        if (bindings.some(b => b.node.id === added.id)) continue;
        const node = byId.get(added.id);
        try { if (node) addParagraph({ id: added.anchorId, type: added.type, text: node.text, runs: F ? node.runs : undefined }, node); } catch { /* its anchor is not on this page */ }
      }
      // A page of an owned site opens for feedback with nothing to edit (docs/feedback.md).
      if (!bindings.length && !page.features?.sourceView && !page.feedback) throw new Error('No text matches the connected source. The published page may need a rebuild.');
      document.head.append(element('style', { id: 'copycat-page-style' }, pageStyle + mobilePageStyle + stripPageStyle));
      try { const notice = sessionStorage.getItem('copycat:notice'); if (notice) { message = notice; sessionStorage.removeItem('copycat:notice'); } } catch { /* storage may be blocked */ }
      let stored = await bridge.getDraft();
      stored = sharedStored(stored);
      if (stored?.changes?.length || stored?.sources) {
        const fileOf = change => change.file || page.nodes.find(n => n.id === change.id)?.file;
        // Edits to files another page shows are carried, whatever their revision: that
        // page checks them against its source when it opens.
        const away = file => !!file && !(file in page.files) && !!page.mapped?.elsewhere?.[file];
        for (const change of (stored.changes || []).filter(c => away(fileOf(c)))) carried.changes.push(change);
        for (const [file, text] of Object.entries(stored.sources || {})) if (away(file)) carried.sources[file] = text;
        for (const file of [...carried.changes.map(fileOf), ...Object.keys(carried.sources)])
          if (stored.files?.[file] !== undefined) carried.files[file] = stored.files[file];
        stored = { ...stored, changes: (stored.changes || []).filter(c => !away(fileOf(c))),
          sources: Object.fromEntries(Object.entries(stored.sources || {}).filter(([file]) => !away(file))) };
        if (!Object.keys(stored.sources).length) delete stored.sources;
      }
      if (stored?.changes?.length || stored?.sources) {
        const fileOf = change => change.file || page.nodes.find(n => n.id === change.id)?.file;
        const fresh = file => file && stored.files?.[file] === page.files[file];
        const whole = JSON.stringify(stored.files) === JSON.stringify(page.files);
        const keep = page.conflicts === 'file' ? fresh : () => whole;
        let staleChanges = (stored.changes || []).filter(c => !keep(fileOf(c)));
        // A file can change without touching the text an edit was made to (another field
        // of the same file, say). That text is still on the page under the same id, so the
        // edit is put back on it, to be reviewed like any other.
        const put = (b, change) => { let runs = null; try { runs = F && change.runs ? F.validateRuns(change.text, change.runs) : formats(b) && b.beforeRuns ? F.retainRuns(b.before, change.text, b.beforeRuns) : null; } catch { /* runs that no longer spell the text: keep the words */ } setText(b, change.text, runs); b.editedAt = Date.now(); };
        const inserts = c => !!c.type && c.type !== 'replace';
        const rebound = page.conflicts === 'file' ? staleChanges.filter(c => !inserts(c) && bindings.some(b => b.node.id === c.id)) : [];
        for (const change of rebound) put(bindings.find(b => b.node.id === change.id), change);
        staleChanges = staleChanges.filter(c => !rebound.includes(c));
        const staleSources = Object.keys(stored.sources || {}).filter(f => !keep(f));
        for (const change of (stored.changes || []).filter(c => keep(fileOf(c)))) {
          // A drafted paragraph whose place is gone is kept with the older edits, for export.
          if (inserts(change)) { try { addParagraph(change); } catch { staleChanges.push(change); } continue; }
          const b = bindings.find(b => b.node.id === change.id);
          if (b) put(b, change);
          else if (byId.get(change.id)?.hidden) hiddenEdits.set(change.id, change.text);
        }
        for (const [file, text] of Object.entries(stored.sources || {})) {
          if (staleSources.includes(file)) continue;
          try { await base(file); setSource(file, text); } catch { staleSources.push(file); }
        }
        if (!staleChanges.length && !staleSources.length) message = `Recovered your saved draft. Review it before saving to source.${carriedCount() ? ` ${carriedNote()}` : ''}`;
        else {
          restored = true;
          panel = 'review';
          message = 'A previous draft uses older source. Export it before starting new edits.';
          failed = true;
          const staleFiles = [...new Set([...staleChanges.map(fileOf).filter(Boolean), ...staleSources])];
          // Preserve the stale draft until the owner explicitly exports or discards it.
          root.append(element('div', { class: 'fatal', role: 'alertdialog', 'aria-label': 'Your source has changed' }, element('h2', {}, 'Your source has changed'),
            element('p', {}, page.conflicts === 'file' && staleFiles.length ? `A saved draft has edits to ${staleFiles.map(labelFor).join(', ')}, which changed after the draft was made. Edits to other parts were recovered.` : 'A saved draft belongs to an earlier source revision.'),
            element('p', { class: 'sub' }, 'Export saves those older edits to a file. Discard drops only them and lets you carry on; everything recovered stays in your draft.'),
            button('Export previous draft', () => download('copycat-recovered-draft.json', stored)),
            button('Discard old draft', async () => {
              restored = false; root.querySelector('.fatal')?.remove(); message = '';
              const value = draft();
              // What this browser knew of the shared draft is kept with it: without that the text
              // would be taken for a draft from before drafts were shared, and merged a second time.
              if (!empty(value) && stored?.shared && !value.shared) value.shared = stored.shared;
              await bridge.setDraft(empty(value) ? null : value);
              // The page was held as built while the older draft waited. With that settled it
              // goes live on the current draft at once, not only after a reload.
              if (!liveState) { shared.cached = stored?.shared || null; await startLive(); await startShared(); }
              render();
            })));
        }
      }
      if (carriedCount() && !message) message = carriedNote();
      if (can('comments')) loadComments();
      await startLive();
      await startShared();
      restoreChat();
      measurePaper(false);
      window.addEventListener('beforeunload', beforeUnload);
      document.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('focusin', onPointer);
      document.addEventListener('paste', onPaste, true);
      document.addEventListener('dragover', onDragOver);
      document.addEventListener('dragleave', onDragLeave);
      document.addEventListener('drop', onDrop);
      document.addEventListener('dragend', clearDropIndicator);
      document.addEventListener('dblclick', describeImage);
      window.addEventListener('scroll', onScroll, true);
      window.addEventListener('resize', onScroll);
      document.addEventListener('keydown', keydown, true);
      document.addEventListener('selectionchange', onSelection);
      document.addEventListener('visibilitychange', chatVisibility); window.addEventListener('pagehide', chatVisibility); window.addEventListener('pageshow', chatVisibility); window.addEventListener('online', chatOnline);
      mobileStart();
      if (canPublish() && page.publish.job && ['running', 'interrupted'].includes(page.publish.job.status)) applyPublication(page.publish.job);
      render();
    } catch (error) {
      root.append(element('div', { class: 'fatal', role: 'alert' }, element('span', { class: 'mark' }, 'cc.'), element('h2', {}, 'Couldn’t connect this page'), element('p', {}, error.message), button('Close', close)));
    }
  }
  globalThis.Copycat = { open };
  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    const call = async (type, extra = {}) => {
      const response = await chrome.runtime.sendMessage({ type: `copycat:${type}`, ...extra });
      if (response?.error) throw new Error(response.error);
      return response?.data;
    };
    chrome.runtime.onMessage.addListener(message => {
      if (message.type === 'copycat:open') open({ page: () => call('page'), save: data => call('save', { data }),
        call: (operation, data = {}) => call('api', { operation, data }),
        getDraft: () => call('draft:get'), setDraft: draft => call('draft:set', { draft }),
        // A screenshot of the tab, for what a request captures (docs/feedback.md).
        capture: () => call('capture'),
        // Full shared bundle (strip, History, Work, and Chat panel) in the extension too.
        ...(globalThis.CopycatChat ? { chat: globalThis.CopycatChat } : {}) });
    });
  }
})();
