"""Phone layout self-check (dev only).

Opens the studio in test mode (?test=1 — nothing is saved or sent) at 740x360 (real landscape) and
360x740 (upright phone, sideways canvas), visits every phone screen and fails when two visible
interactive elements overlap, or when one is cut off: partly sliced by a box or the screen edge with
no way to scroll it into view.

Run while the dev server is up:  python3 scripts/phone-layout-check.py [base-url]
"""
import asyncio
import sys

from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080"
# The shorter pair matches a phone with the browser address bar and the 24px test-payments strip showing.
SIZES = [(740, 360, "landscape"), (360, 740, "sideways"), (669, 312, "short landscape"), (312, 669, "short sideways")]

FIND = """
() => {
  const sel = 'button, a[href], input, select, textarea, [role=slider], [role=button], [role=tab], [role=combobox], [role=switch], [role=checkbox], [role=menuitem]';
  const W = innerWidth, H = innerHeight;
  const seen = [];
  for (const el of document.querySelectorAll(sel)) {
    if (el.disabled || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    // Only the part that is really on screen: clip to every scrolling or clipping ancestor.
    let { left, top, right, bottom } = el.getBoundingClientRect();
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const o = getComputedStyle(n);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const c = n.getBoundingClientRect();
      left = Math.max(left, c.left); top = Math.max(top, c.top);
      right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom);
    }
    const r = { left, top, right, bottom, width: right - left, height: bottom - top };
    if (r.width < 4 || r.height < 4) continue;
    // The playhead is a moving line that crosses the lanes by design.
    if ((el.getAttribute('aria-label') || '').startsWith('Playhead')) continue;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H) continue;
    // Only what a finger can really reach: the element must be the top hit at its centre.
    const cx = Math.min(W - 1, Math.max(0, r.left + r.width / 2));
    const cy = Math.min(H - 1, Math.max(0, r.top + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (!hit || !(el === hit || el.contains(hit))) continue;
    seen.push({ el, r });
  }
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).toString().trim().slice(0, 40);
  const pinned = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'sticky') return n;
    return null;
  };
  const problems = [];
  for (let i = 0; i < seen.length; i++) {
    const a = seen[i];
    for (let j = i + 1; j < seen.length; j++) {
      const b = seen[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // Black piano keys sit on top of the white keys by design.
      if (a.el.classList.contains('keyboard-key') && b.el.classList.contains('keyboard-key')) continue;
      // A pinned (sticky) strip, such as the mixer's master, is meant to cover what scrolls under it.
      const pa = pinned(a.el), pb = pinned(b.el);
      if (pa !== pb && ((pa && pa.parentElement.contains(b.el)) || (pb && pb.parentElement.contains(a.el)))) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 3 && h > 3) problems.push(`overlap ${Math.round(w)}x${Math.round(h)}: "${name(a.el)}" / "${name(b.el)}"`);
    }
  }
  // Cut off: a control partly sliced by a box (or the screen edge) that cannot be scrolled that way.
  const sideways = document.documentElement.classList.contains('phone-sideways-default') && innerHeight > innerWidth;
  for (const el of document.querySelectorAll(sel)) {
    if (el.disabled || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    // The playhead and loop markers ride the ruler and slide under its edge as the song scrolls.
    if (/^(Playhead|Loop start|Loop end)/.test(el.getAttribute('aria-label') || '')) continue;
    const f = el.getBoundingClientRect();
    if (f.width < 4 || f.height < 4) continue;
    let cutX = 0, cutY = 0, by = null;
    // The part still showing; a box that scrolls one way makes the control reachable that way.
    const cur = { left: f.left, top: f.top, right: f.right, bottom: f.bottom };
    const clip = (c, canX, canY, who) => {
      const x = Math.max(0, c.left - cur.left) + Math.max(0, cur.right - c.right);
      const y = Math.max(0, c.top - cur.top) + Math.max(0, cur.bottom - c.bottom);
      if (!canX && x > 0) { cutX += x; by = by || who; }
      if (!canY && y > 0) { cutY += y; by = by || who; }
      cur.left = Math.max(cur.left, c.left); cur.top = Math.max(cur.top, c.top);
      cur.right = Math.min(cur.right, c.right); cur.bottom = Math.min(cur.bottom, c.bottom);
    };
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const o = getComputedStyle(n);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const lx = /auto|scroll/.test(o.overflowX) && n.scrollWidth > n.clientWidth + 1;
      const ly = /auto|scroll/.test(o.overflowY) && n.scrollHeight > n.clientHeight + 1;
      // On the rotated canvas a box's own up/down is left/right on the glass.
      clip(n.getBoundingClientRect(), sideways ? ly : lx, sideways ? lx : ly, n);
    }
    clip({ left: 0, top: 0, right: W, bottom: H }, false, false, null);
    if (cur.right - cur.left < 2 || cur.bottom - cur.top < 2) continue; // scrolled away or deliberately hidden
    if (cutX > 4 || cutY > 4) {
      const who = by ? (by.className || by.tagName).toString().trim().slice(0, 50) : 'screen edge';
      problems.push(`cut off ${Math.round(cutX)}x${Math.round(cutY)}: "${name(el)}" by ${who}`);
    }
  }
  return { count: seen.length, problems };
}
"""


async def check(page, label, failures):
    await page.wait_for_timeout(500)
    result = await page.evaluate(FIND)
    status = "ok " if not result["problems"] else "FAIL"
    print(f"  {status} {label}: {result['count']} controls")
    for problem in result["problems"][:8]:
        print("       ", problem)
    if result["problems"]:
        failures.append(label)


async def run(pw, width, height, tag, failures):
    browser = await pw.chromium.launch(headless=True)
    context = await browser.new_context(
        viewport={"width": width, "height": height}, has_touch=True, is_mobile=True
    )
    page = await context.new_page()
    # The first-visit tour is not part of the layout under test.
    await page.add_init_script("try { localStorage.setItem('synclab.mobile-tour.v2', '1') } catch (e) {}")
    await page.goto(f"{BASE}/?test=1", wait_until="domcontentloaded")
    await page.wait_for_function("window.__synclabTest", timeout=30000)
    await page.wait_for_timeout(2500)
    for text in ["SKIP", "Skip for now"]:
        try:
            await page.get_by_role("button", name=text).first.click(timeout=800)
        except Exception:
            pass
    # The test-mode badge is not part of the app layout.
    await page.evaluate(
        "for (const el of document.querySelectorAll('[role=status]')) if (el.textContent.includes('TEST MODE')) el.style.display='none'"
    )
    print(f"{tag} {width}x{height}")
    nav = page.get_by_role("navigation", name="Studio navigation")

    async def tab(name):
        await nav.get_by_role("button", name=name, exact=True).click()

    for name in ["TIMELINE", "MIX", "SOUNDS", "TOOLS", "FILES"]:
        await tab(name)
        await check(page, f"{tag} {name}", failures)
    await tab("TIMELINE")
    await page.get_by_role("button", name="Menu", exact=True).click()
    await check(page, f"{tag} menu drawer", failures)
    await page.get_by_role("button", name="Menu", exact=True).click()
    await page.get_by_role("button", name="Tempo, loop and recording options").click()
    await check(page, f"{tag} tempo sheet", failures)
    await page.get_by_role("button", name="Tempo, loop and recording options").click()
    # Timeline chip row sheets and the per-track controls sheet.
    await page.get_by_role("button", name="+ Track", exact=True).click()
    await check(page, f"{tag} add track sheet", failures)
    await page.get_by_role("button", name="Close Add a track").click()
    await page.get_by_role("button", name="More", exact=True).click()
    await check(page, f"{tag} more tools sheet", failures)
    await page.get_by_role("button", name="Close More timeline tools").click()
    await page.get_by_role("button", name="Track menu").first.click()
    await page.get_by_role("menuitem", name="Track controls").click()
    await check(page, f"{tag} track controls sheet", failures)
    await page.keyboard.press("Escape")
    # Every track header is one identical compact size.
    sizes = await page.evaluate(
        "[...document.querySelectorAll('.pz-head')].map(e => e.offsetWidth + 'x' + e.offsetHeight)"
    )
    if len(set(sizes)) != 1:
        print("  FAIL track headers differ:", sizes)
        failures.append(f"{tag} track header sizes")
    for room in ["SOUNDS", "TOOLS"]:
        await tab(room)
        tiles = await page.locator(".pz-tile .pz-tile-label").all_inner_texts()
        for title in tiles:
            await tab(room)
            tile = page.locator(".pz-tile", has_text=title).first
            await tile.scroll_into_view_if_needed()
            await tile.click()
            await check(page, f"{tag} {room} > {title}", failures)
    # Instrument screens: every tab of the Drum Machine and the Synth, and the Synth's More window.
    for tile, tabs in [("Drum Machine", ["STEPS", "PADS", "SOUND", "KIT"]), ("Synth", ["PLAY", "SOUND", "LFO", "FX", "ARP", "ROLL"])]:
        await tab("SOUNDS")
        await page.locator(".pz-tile", has_text=tile).first.click()
        for name in tabs:
            await page.get_by_role("tab", name=name, exact=True).click()
            await check(page, f"{tag} {tile} > {name}", failures)
        if tile == "Drum Machine":
            # STEPS at each step size: half a bar, one bar and the whole beat.
            await page.get_by_role("tab", name="STEPS", exact=True).click()
            for size in ["1 BAR", "ALL", "½ BAR"]:
                await page.get_by_role("button", name="Steps on screen").click()
                await check(page, f"{tag} Drum Machine > STEPS {size}", failures)
        if tile == "Synth":
            # ROLL with its note tools open (the tab loop above ends on ROLL).
            await page.get_by_role("button", name="NOTE TOOLS", exact=True).click()
            await check(page, f"{tag} Synth > ROLL note tools", failures)
            await page.get_by_role("button", name="CLOSE", exact=True).click()
            await page.get_by_role("button", name="Velocity, pitch bend and mod wheel lanes").click()
            await check(page, f"{tag} Synth > ROLL lanes", failures)
            await page.get_by_role("button", name="Velocity, pitch bend and mod wheel lanes").click()
            await page.get_by_role("button", name="Close piano roll").click()
            await page.get_by_role("button", name="More synth options").click()
            await check(page, f"{tag} Synth > More", failures)
            await page.keyboard.press("Escape")
        await page.get_by_role("button", name="Back to sounds").click()
        await check(page, f"{tag} {tile} > Back", failures)
    await browser.close()


async def main():
    failures = []
    async with async_playwright() as pw:
        for width, height, tag in SIZES:
            await run(pw, width, height, tag, failures)
    if failures:
        print(f"\n{len(failures)} screen(s) have overlapping or cut-off controls")
        sys.exit(1)
    print("\nNo overlapping or cut-off controls on any phone screen")


asyncio.run(main())
