# VersoPad — Identity build test notes for Jane

This is the "writer's pad, not a DAW" build. Nothing here is
device-verified until you run it — your verdict is the gate,
especially on look and lag. Install over your current build;
documents carry over. Export a backup first if anything in there
matters (Library → Backup & Sync).

How to report: step number + what happened, screenshot if it's
visual. "Still basic" is a valid report — say which screen.

## Look at this first (2 minutes, before any checklist)

1. **Library**: does it read as pads on a shelf — spines, titles,
   quiet meta — or still as generic dark cards? Can you see more
   of your pieces at once than before?
2. **Open a song**: is the page the biggest, quietest thing on
   screen? Rhyme colours should still be alive on the line
   endings — that part was already right and must not have died.
   Amber should only mean "this is active/live," nowhere else.
3. **First gut call**: stranger test — writer's pad, DAW, or
   generic dark app? Note the first screen that breaks it.

## P0 — Lag check (the tools-open defect)

Do this with a real, long piece open, not an empty one.

4. **Cold open**: force-stop the app, reopen, open your piece,
   tap **Tools**. The binder frame should appear instantly with a
   skeleton page — never a dead tap, never blank, then everything
   at once. Time it by feel: instant / slight / still laggy.
5. **Warm open**: close Tools, reopen it. Should be faster than
   cold. Then flip between acts (Write / Shape / Sound-out /
   Knowledge / Keep) and tabs you have already visited — visited
   tabs should come back instantly, no re-loading hitch.
6. **First visit to a new tab**: a brief skeleton is fine; a
   frozen screen, a jump, or the whole page reflowing is not.
7. **Word Lab**: tap it from the toolbar. It should rise to a
   peek — headline word big in serif, your page still visible
   above it, the line you were editing never covered.
8. **Typing**: type fast for 30 seconds with rhyme colours on.
   No animation while typing, no lag between key and ink, camera
   keeps your line in the comfortable band and never fights you.
   Pure Focus must never open itself.

## P0 — Toolbar (the clipping defect)

9. **Nothing clips**: every labelled button on the canvas toolbar
   is fully on screen — "Word Lab" and "Pure focus" were cut off
   in 4.5.0; that must be impossible now. Primary acts plus one
   **More**; everything else lives behind More, grouped the same
   way as the binder (Write / Shape / Sound-out / Knowledge /
   Keep), so there's one map to learn.
10. **Stress it**: largest system font size, then split-screen /
    narrow window if you can. Still nothing clipped, nothing
    overlapping, labels still readable. Rotate landscape too.

## P0 — Spine hub (ToolsHub is a binder now)

11. **No pill wall**: Tools opens as binder tabs by act — Write,
    Shape, Sound-out, Knowledge, Keep — not 19 pills. Your current
    page stays visible at the head of the binder; tools act on
    writing you can see.
12. **Everything still there**: spot-check the tabs you use
    (Dictionary, Rhyme scheme, Flow & cadence, Chords & harmony,
    Journal prompts, Themes, Shortcuts). Nothing you had should
    be gone — if a tool is missing or moved somewhere dumb, that's
    a P0 report with its name.
13. **Density**: in any act you should see the page preview, the
    tab strip, and at least six tool rows without scrolling.
    Labels smaller and quieter, content bigger — the opposite of
    4.5.0's giant labels. But sentences must still be easy to
    read; if anything feels cramped or squinty, say where.

## P1 — Margin and stamps

14. **Margin rail**: counts, scheme letters, and section marks
    live in the margin as small mono tallies (`LINES 48 · WORDS
    312`), not big stat bars. Collapse/expand it — the page text
    must not jump when instruments appear.
15. **Rhyme brackets**: in Rhyme scheme, families group by margin
    brackets in their rhyme colour. Tap a family — its lines
    should isolate, the rest dim.
16. **Word Lab stamps**: modes are stamps down the margin, not
    pills. The active stamp is inked amber. Tap a result word —
    it becomes the headline. Long-press inserts at your caret.
    At least eight results visible without scrolling.
17. **Status stamps**: board cards / takes / sync rows show state
    as a small stamped label (DRAFT / FINAL / KEPT) on the thing
    itself, not a toast. Slight tilt is intentional; crooked or
    unreadable is a bug.
18. **Sheets never eat the page**: open Word Lab / Tools / stats
    with your caret at the top, middle, and bottom of the page.
    The line you're editing stays visible every time. Drag sheets
    up/down — peek, dock, full — they should follow your finger
    and settle where you flick them, and grabbing one mid-move
    should catch it.

## P1 — The rest of the pad

19. **Settings** is the inside front cover now: theme choices show
    a mini page in that theme, not paragraphs describing it.
    At least four mini-pages visible; eight-plus rows.
20. **Reader / Pure Focus**: unchanged in feel — clean, quiet,
    page-first. If either got worse, that's a regression, report
    it as P0.
21. **Reduced motion**: turn on Android's remove-animations (or
    the in-app setting). Springs become quick fades, nothing
    bounces, same information.
22. **Themes**: check graphite, paper, and high-contrast on the
    canvas, binder, and Word Lab. Amber and rhyme ink must stay
    readable in all three; paper especially.

## What "done" means

P0 steps pass, lag feels gone on cold and warm open, nothing
clips at large font, and your gut call in step 3 is "writer's
pad." Anything less, name the screen — that's the next fix, not
a debate.
