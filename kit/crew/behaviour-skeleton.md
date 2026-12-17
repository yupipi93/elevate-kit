# behaviour.py: a skeleton and the traps it avoids

`tool.md` T2 asks for `{WORK}/behaviour.py`, the script that records what the tool does and compares
the before copy with the working copy. It is written for each tool, but its shape and its traps are
the same every time. Copy the code below to `{WORK}/behaviour.py`, fill the four marked lines, prove
it with the negative control of T2, then add what this tool needs. When the project already has a
browser test tool (Playwright, Cypress, Selenium), keep the shape and replace the `Page` class.

## Checklist: what a field run had to learn by hand

1. **Compare what the operator gets, not how it is drawn.** Class, style and state attributes the
   work adds (a `data-state` on `#main`, a class on each bar) are never a difference. Hooks of
   "Preserve" are checked by selector: present or missing.
2. **Read text as a person sees it.** A `<select>` shows only its chosen option: record that text
   and whether it fits. Text in a closed `<details>`, under `hidden`, or in a screen-reader-only span
   is recorded apart, never as visible.
3. **Cut text** is an element with `overflow` not visible whose content is wider or taller than its
   box (an ellipsis, a line clamp). A line that was whole and is now cut is a difference.
4. **Figures.** Every readable number, with its line. Zero, a blank or a dash where the before copy
   said "no data" is a difference, in every special scope of `BRIEF.md` "States".
5. **Requests.** Calls to the routes of `BRIEF.md` "Data" are compared by path and count. Static
   files (a new stylesheet, a cache-bust `?v=`) are listed apart, never a difference.
6. **Settle before reading.** Wait for the first data selector, then until the text stops changing.
   Strip what ticks by itself ("3 s ago") with one pattern, written in the script.
7. **Timing** is recorded with the load average; `compare` judges it only when both records ran
   under the core count (T2), and prints "not measured" otherwise.
8. **One browser.** `check.py` takes the machine's browser lock itself and prints "waited N s";
   the skeleton's browser is check.py's, so it shares that lock. Any other browser tool (the
   project's own Playwright tests) runs under it: `python3 behaviour.py lock -- <command>`. Never
   wrap `check.py` itself that way: it would wait for its own lock.
9. **Each control on a fresh load**, so one step can not leak into the next.

## The skeleton

It drives Chrome with the browser class of the kit's own `tools/check.py`, imported by path. That
class is internal, not a promised API: if a name below is missing in this kit's `check.py`, read the
class there and adjust the `Page` class only. Unix only (`fcntl`).

```python
#!/usr/bin/env python3
"""behaviour.py record <base-url> <set> > out.json | compare <before>.json <after>.json | lock -- <cmd>"""
import contextlib, fcntl, importlib.util, json, os, re, subprocess, sys, tempfile, time
from collections import Counter

KIT = os.environ.get("ELEVATE_KIT", "elevate-kit")
WAIT_FOR = "#rows tr"                                            # FILL: the first data selector
HOOKS = ["#rows", "[name=account]"]                              # FILL: every hook of Preserve
CONTROLS = [{"name": "sort", "click": "th[data-sort]"},          # FILL: every control of Preserve
            {"name": "filter", "type": "#q", "text": "a"}]
SCOPES = {"default": "", "locked account": "?account=locked"}    # FILL: BRIEF.md "States"
TICKING = re.compile(r"\b\d+ ?(s|min|h) ago\b")                  # text that changes by itself

READ = r"""(() => {
  const vis = e => e.getClientRects().length > 0 && e.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})
    && !(e.getBoundingClientRect().width <= 1 && e.getBoundingClientRect().height <= 1);
  const out = {text: [], hidden_text: [], cut: [], figures: []};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.textContent.replace(/\s+/g, ' ').trim(), e = n.parentElement;
    if (!t || !e || e.closest('script,style,noscript,select')) continue;
    (vis(e) ? out.text : out.hidden_text).push(t);
    if (vis(e) && /\d/.test(t)) out.figures.push(t);
  }
  for (const s of document.querySelectorAll('select')) {
    const o = s.selectedOptions[0], t = o ? o.text.trim() : '';
    const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(s).font;
    const room = s.clientWidth - parseFloat(getComputedStyle(s).paddingLeft) - parseFloat(getComputedStyle(s).paddingRight) - 16;
    if (vis(s)) out.text.push('[select] ' + t);
    if (vis(s) && c.measureText(t).width > room) out.cut.push('[select] ' + t);
  }
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (cs.overflow !== 'visible' && vis(e) && e.innerText && e.children.length === 0
        && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) out.cut.push(e.innerText.trim());
  }
  out.hooks = HOOKS.filter(h => !document.querySelector(h));
  out.api = performance.getEntriesByType('resource').filter(r => /fetch|xmlhttprequest/.test(r.initiatorType))
    .map(r => new URL(r.name).pathname).sort();
  out.storage = Object.keys(localStorage).concat(Object.keys(sessionStorage)).sort();
  out.title = document.title; out.address = location.pathname + location.search + location.hash;
  out.focus = document.activeElement ? document.activeElement.outerHTML.slice(0, 80) : '';
  return out;
})()"""

def load_check():
    spec = importlib.util.spec_from_file_location("check", os.path.join(KIT, "tools", "check.py"))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

class Lock:                                           # the same file check.py locks
    def __enter__(self):
        check = load_check()
        path = (check.browser_lock_path() if hasattr(check, "browser_lock_path")
                else os.path.join(tempfile.gettempdir(), "elevate-check-browser.lock"))
        t, self.fd = time.time(), open(path, "a+")
        fcntl.flock(self.fd, fcntl.LOCK_EX)
        print("waited %d s" % (time.time() - t), file=sys.stderr, flush=True)
    def __exit__(self, *exc):
        fcntl.flock(self.fd, fcntl.LOCK_UN); self.fd.close()

class Page:
    def __init__(self, b, check): self.b, self.check = b, check
    def goto(self, url, device):
        self.b.device(self.check.DEVICES[device]); t = time.time(); self.b.navigate(url)
        while not self.b.eval("!!document.querySelector(%s)" % json.dumps(WAIT_FOR)):
            if time.time() - t > 30: raise SystemExit("no data after 30 s: " + url)
            time.sleep(0.05)
        first = time.time() - t; last = None
        while True:                                   # settle: the text stops changing
            now = self.read()
            if now == last: return first
            last = now; time.sleep(0.3)
    def read(self):
        r = self.b.eval(READ.replace("HOOKS", json.dumps(HOOKS)))
        r["text"] = [TICKING.sub("<ago>", t) for t in r["text"]]
        return r
    def act(self, c):
        sel = c.get("click") or c.get("type")
        box = self.b.eval("(() => { const e = document.querySelector(%s); if (!e) return null;"
                          " const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"
                          % json.dumps(sel))
        if box is None: return False                  # the control is gone: compare reports it
        self.b.mouse("click", box[0], box[1])
        if "type" in c: self.b.call("Input.insertText", text=c["text"])
        if "key" in c: self.b.key(c["key"])
        time.sleep(0.5); return True

def record(base, data_set):
    check = load_check(); out = {"set": data_set, "load": os.getloadavg()[0], "cores": os.cpu_count(), "runs": {}}
    own = hasattr(check, "browser_lock_acquire")       # this check.py locks the browser itself
    with (contextlib.suppress() if own else Lock()), check.Browser(check.find_chrome()) as b:
        b.call("Page.enable"); b.call("Runtime.enable"); p = Page(b, check)
        for scope, query in SCOPES.items():
            for device in ("desktop", "phone"):
                key = "%s/%s" % (scope, device)
                first = p.goto(base + query, device)
                out["runs"][key + "/load"] = dict(p.read(), first_data_s=first)
                for c in CONTROLS:
                    p.goto(base + query, device)
                    out["runs"]["%s/%s" % (key, c["name"])] = p.read() if p.act(c) else {"control_missing": True}
    json.dump(out, sys.stdout, indent=1, sort_keys=True)

def compare(a_path, b_path):
    a, b = (json.load(open(p)) for p in (a_path, b_path)); diffs = []
    for key, before in a["runs"].items():
        after = b["runs"].get(key)
        if after is None or "control_missing" in after:
            diffs.append("%s: %s" % (key, "control missing" if after else "not recorded after")); continue
        for field in ("hooks", "api", "storage", "title", "address"):
            if before.get(field) != after.get(field): diffs.append("%s %s: %r -> %r" % (key, field, before.get(field), after.get(field)))
        gone = Counter(before.get("text", [])) - Counter(after.get("text", []))
        diffs += ["%s text gone: %s" % (key, t) for t in sorted(gone)]
        diffs += ["%s now cut: %s" % (key, t) for t in after.get("cut", []) if t not in before.get("cut", [])]
        diffs += ["%s figure: %s" % (key, t) for t in after.get("figures", []) if t not in before.get("figures", [])
                  and re.fullmatch(r"\D{0,4}0([.,]0+)?\D{0,4}", t)]
        for t in after.get("text", []):
            if t not in before.get("text", []): print("%s new text: %s" % (key, t))
        if "first_data_s" in before:
            calm = max(a["load"], b["load"]) < a["cores"]
            if not calm: print("%s timing: not measured, load %.1f" % (key, max(a["load"], b["load"])))
            elif after["first_data_s"] > before["first_data_s"] * 1.5 + 0.2: diffs.append("%s slower: %.2f s -> %.2f s"
                % (key, before["first_data_s"], after["first_data_s"]))
    print("\n".join(diffs) or "0 differences"); return 1 if diffs else 0

if __name__ == "__main__":
    cmd = sys.argv[1:2]
    if cmd == ["record"]: record(sys.argv[2], sys.argv[3])
    elif cmd == ["compare"]: sys.exit(compare(sys.argv[2], sys.argv[3]))
    elif cmd == ["lock"]:
        with Lock(): sys.exit(subprocess.call(sys.argv[sys.argv.index("--") + 1:]))
    else: sys.exit(__doc__)
```

Still to add for most tools: the deep links of "Preserve", downloads by hash, keyboard steps, the
loads with each added script blocked (T2), and a timing re-run when one line says "slower".
