# Kit feedback: Invernadero (first panel example)

What building a monitor panel on the kit taught, for the next version of the kit.

## What worked

- `data-el-profile="panel"` and `check.py --profile panel` fit a tool well: the story checks are
  skipped with their reason, and the panel checks (keyboard reach, focus in view, phone taps, hover
  answer, declared states, no-JS shell) found six real faults in this page, each fixed.
- `Elevate.theme.hold(name)` is the right shape for a state flood: one call, the worlds live in CSS
  as `[data-el-theme-def]`, and calm is `hold(null)`.
- `Elevate.panel.set` (odometer numbers), `data-el-spark` and `.el-table` saved real work.

## What hurt, and a proposal for each

1. **The state frames of `check.py film --dark` are filmed light.** Did not reproduce in the round 1
   audit (all eight `--state` frames of its dark run were dark) nor in the rework's dark film. Closed;
   kept here so the history reads.
2. **A theme fade repaints the whole page each frame.** Under headless software rendering it ran at
   1 to 10 frames a second on this page, so the 1.2 s fade took several seconds of wall time.
   Large `box-shadow` blurs and many `color-mix()` rules on big areas make it worse. Proposal: a line
   in `07-panels.md` (motion budget) that a held theme should keep blurs small and big surfaces on
   plain tokens; or an engine option to swap the theme without a fade on slow frames.
3. **A live list rebuilt with `innerHTML` loses the keyboard focus** on every packet, and
   `live.keyboard-reach` then fails with no hint why. Done in the kit as `Elevate.panel.patch`
   (`engine/API.md` 15.4). The example now uses it for the alerts and for the twelve lens strips, and
   dropped its own `patchList`. Without the engine it rebuilds the list and puts the focus back on the
   same control by its `data-id`: a tool must still work with `elevate-panel.js` missing, so the kit
   could say that in one line next to `patch`.
4. **A tick that starts before `ready`** can render into a page that is not built yet; only the
   virtual time of `--opening` showed it. Done: `API.md` 15.4 now says it.
5. **`live.table-numerals` warns on a phone table whose rows are cards.** The phone layout aligns the
   three numbers left on purpose. Proposal: skip the check when the table has no visible header.

## From the round 1 rework

6. **A handle inside markup that is rebuilt while it is held breaks under the pointer.** The water-at
   line cached its `<svg>` at bind time and every move rebuilt the chart with `innerHTML`; from the
   second move on the cached node was detached, its box was all zeros, and the value fell to the clamp
   floor (5 %). Keys and the steps film could not see it; only a pointer drag in several moves did.
   Proposal for `playbook/07b-tool-patterns.md`: "a dragged control takes `setPointerCapture` on a
   node that stays, and nothing rebuilds its markup until release; move its marks in place and
   redraw once on release". The new `drag` and `swipe` steps of `check.py film` now reach it
   (this example's `steps.json`, scripts `thr` and `phone-thr`).
7. **A touch drag on an SVG handle scrolls the page** unless the handle has `touch-action: none` and
   its chart `pan-x` (vertical drags then reach the page's script). Worth a line next to the drag
   pattern.
8. **A lens made of pictures is a poster.** The first lens drew twelve strips and nothing in them
   answered the hand. What made it a lens: each strip a button, one time head through all strips tied
   to the time bar, the reading at the hour under the pointer, arrows that move between strips and in
   time. A line in `07-panels.md` under "lens": "the second lens answers hover, click and keys like
   the first".
9. **A shortcut bound by `data-el-key` clicks the button, so the page's own key handler never sees
   the key** (the engine prevents the default). To know whether a click came from a key, read
   `event.detail === 0`. Worth a sentence in `API.md` 15.4.

## From the round 2 rework

10. **A held handle is not safe while anything else on the page can move.** Round 1 stopped the chart
    from being rebuilt, but every move still redrew the alerts above it; when the line crossed the
    bench's soil reading a card came or went, the chart slid under a still finger, and the value
    (read from the absolute pointer position) jumped to 5 or 90 %. The fix has two halves: while
    held only the line and its tag move (the 10 s packet waits too), and the value is read from the
    distance travelled since the press, on a scale taken at the press. A cancelled touch, a lost
    capture and `Esc` put the line back. Proposal for `crew/tool.md` T5: a drag test crosses every
    threshold that changes another region, on the phone too, and reads the value after each move.
11. **`check.py film --steps` cannot say "the value follows the hand".** A `drag` step with an
    `expect` per move (an attribute and its expected value, or "moves with the pointer") would have
    caught both rounds. The selectors command also does not list an SVG `g[role=slider]`.
12. **The engine's `data-el-key` bindings fire behind an open modal dialog.** The example now stops
    them itself while its help sheet is open (a capture listener on `window`); the engine could skip
    its bindings when a modal `dialog` is open.
13. **Focus on a reordered row is lost when every row is appended again.** Re-appending all rows
    in sort order moves the focused one and blurs it. Insert only the rows whose place changed, and
    give the focus back if its row had to move. A kit check for "focus kept across a live refresh"
    would have found it.
