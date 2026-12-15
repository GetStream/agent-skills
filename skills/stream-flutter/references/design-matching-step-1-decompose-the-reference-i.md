# design-matching - Step 1: Decompose the reference into regions (every time)

Part of [`design-matching.md`](../design-matching.md).

## Step 1: Decompose the reference into regions (every time)

**Scope: the chat surfaces the reference / request covers** - the screens Stream renders (channel list, message screen, thread - whatever the reference actually shows). Decompose exhaustively *within* that scope; do **not** extend the checklist to app screens outside the design-match request (no inventorying an onboarding or profile screen the reference never shows).

Walk every Flutter chat region: compare against the `stream_chat_flutter` default, decide `StreamChatThemeData` vs `StreamComponentBuilders` override vs keep-default, and write a region task list (verify every region rather than assuming it is standard).

**Record exact Flutter measurements (logical pixels).** For each region log header height, title font size/weight, bubble radius/maxWidth/alignment, composer icon sizes and gaps, paddings, and hex colors. Matching numbers - not rough visual guesses - prevents off-by-one composer and bubble regressions.

### First, get the reference in a form you can measure

Measuring needs a measurable source. A **Figma** frame already is one - read exact sizes, spacing, and colors via the Figma tools. A **raster screenshot pasted inline** is not: save it to a file first (ask the user for the file, or write the pasted image to disk) so the pixel method below and the Step 5 crop-and-compare have something to measure against. If a measurable source is genuinely unavailable, build to the closest visual read, state plainly that the match is approximate, and list which regions are unverified for want of measurement - so the gap is explicit rather than reported as "verified."

### How to actually get the dimensions right (do NOT eyeball round numbers)

Picking `24`, `28`, `44` by eye is the recurring failure - the composer is where it shows most (wrong field height, icon sizes, paddings). Use this method instead:

1. **Identify the source platform, find the reference's scale, then work in logical pixels.** A Flutter app ships to both iOS and Android, so a reference screenshot can come from either - identify which before dividing. **iOS**: typically `@2x` (older devices) or `@3x` (Plus / Pro devices) - pixel widths are e.g. `750`, `828`, `1080`, `1170`, `1179`, `1290`, `1320`. **Android**: density buckets are `mdpi`=1x, `hdpi`=1.5x, `xhdpi`=2x, `xxhdpi`=3x (Pixels, most modern devices), `xxxhdpi`=4x - pixel widths are e.g. `1080` (xxhdpi), `1440` (xxxhdpi). If the filename hints (`Screenshot_iPhone...`, `screenshot-pixel...`) don't tell you, infer from the pixel dimensions + platform chrome visible in the shot (status-bar shape, notch, home indicator vs. Android nav bar). Once the platform + scale are known, get the pixel size and divide by the scale factor:
   ```bash
   sips -g pixelWidth -g pixelHeight <reference.png>   # e.g. 1179 x 2556
   ```
   1179x2556 / 3 = **393x852** logical pixels -> the shot is `@3x`, so **1 lp = 3 px**. Every element you measure off the image: `logicalPixels = pixels / scale`. (A status-bar height of ~59 px / 3 ~ 20 lp is a quick sanity check.) **In Flutter, logical pixels = the numbers you pass to `SizedBox(width:)`, `EdgeInsets.all(...)`, `Radius.circular(...)`, `TextStyle(fontSize:)`, etc.** - no per-device conversion; the framework handles DPI.
2. **Extract element sizes AUTOMATICALLY - don't eye them off the image.** `magick`/Python+PIL are available; threshold the cropped region and read real bounding boxes. Icons are **dark glyphs on a light bar** -> threshold dark, project onto columns, cluster into glyphs, measure each box. The field is the **wide near-white band** -> its row-span is the field height, its white-column span is the field width. This script (adapt the crop band + thresholds per design) prints logical pixels directly:
   ```python
   from PIL import Image; import numpy as np
   im = Image.open(REF).convert("RGB"); W,H = im.size; S = 3.0      # @3x -> /3
   g = np.asarray(im).astype(int).mean(2)
   band = g[H-380:H, :]                                              # bottom = composer
   def run(r,t=248):
       b=c=0
       for v in r:
           c = c+1 if v>t else 0; b = max(b,c)
       return b
   wr = np.array([run(g[y]) for y in range(H-380,H)]); ys = np.where(wr>W*.45)[0]+(H-380)
   ft, fb = ys.min(), ys.max(); print("field h", (fb-ft+1)/S, "lp")
   wc = np.where(g[(ft+fb)//2] > 246)[0]; print("field w", (wc.max()-wc.min())/S, "lp")
   dark = (g[ft-6:fb+6, :] < 110); cols = np.where(dark.sum(0)>2)[0]  # icon glyphs
   # cluster contiguous columns (gap>8) -> each glyph's w/h in lp
   ```
   Run it on the reference, record each glyph's w/h and the field's h/w in logical pixels. **These exact numbers are your spec.**
3. **Controls are almost always SMALLER than you guess - and smaller than the SDK defaults.** Eyeballing consistently overshoots ("controls too big, composer too tall"). So: **measure the reference, then match the measured size; do not fall back to the SDK default or round numbers.** Material `IconData` inside an `IconButton` renders around `iconSize` x (icon glyph coverage inside its box); start at the measured target and calibrate. **Match stroke WEIGHT too, not just size** - a thin reference `+` needs a lighter-weight icon (`Icon(<symbol>, weight: ...)` with a variable Material Symbols font, e.g. the `material_symbols_icons` package), not the default weight, or it reads "too heavy/too big" even at the right height.
4. **The field width is the LEFTOVER - oversized buttons steal it.** The field gets `total - (leading + trailing cluster + gaps)`. If your buttons are too big the field is too narrow. Size buttons to the measured glyph sizes (small), keep gaps at a consistent scale (8 lp / 12 lp / 16 lp), and the field reclaims its width. In Flutter, size buttons with `IconButton(iconSize: X, padding: EdgeInsets.zero, constraints: BoxConstraints(minWidth: X+8, minHeight: X+8))` - the default `IconButton` reserves a **48-lp** hit area that will visually crowd the composer if you don't zero the padding.
   **Composer field height is padding-driven, not a fixed minimum.** The default input field (`message_composer_input_field.dart`) pads the `TextField` by `spacing.sm` on all sides plus a small vertical `contentPadding`, with `isCollapsed: true` under a `maxHeight` cap - so a single line is **taller than you'd guess, and there is no hard `minHeight` to lower.** To make the pill meaningfully shorter, tighten that padding by overriding `messageComposerInputCenter` (or lower `StreamTheme.spacing.sm`, but that token is global). Trade-off: a fully custom field loses draft/mentions/commands/voice unless you re-wire them - decide deliberately and tell the user.
5. **Centering: `IconButton` and `TextField` don't center themselves inside a `Row` unless you frame both to the same measured height.** The composer row is bottom-aligned by default (the text field grows upward as the user types); a fixed-size button stays at the bottom. To visually center a button against the collapsed single-line field:
   - Wrap the button in a `SizedBox(height: <measured field height>)` and let its natural vertical alignment (`Alignment.center`) do the work.
   - **Do NOT reach for `.expanded` / `mainAxisAlignment: MainAxisAlignment.stretch`** - the composer row is `CrossAxisAlignment.end` by default, so stretching inflates the row height. Match the field's measured single-line height instead.
   - **STOP - do not leave the composer until these two numbers pass (this is the recurring defect):** at **single-line** input, (1) field rendered height = your measured single-line target (the SDK default is taller - match your measurement, not the default), and (2) each side button's center-Y - field center-Y ~ 0 (not bottom-sunk). No single-line screenshot = not checked = not done.

**General rule (not just the composer): center child elements within their container unless the design says otherwise.** Use the container's own centering (frame to its height + `Alignment.center`, or `Row(crossAxisAlignment: CrossAxisAlignment.center)`) rather than hand-tuned asymmetric padding; verify the measured center offset is ~ 0.

### Weight is its own dimension - measure and match it (separately from color)

Every glyph has a **weight** (boldness) as well as a size and color, and the eye is sensitive to it ("feels too bold / too thin"). Match it from the reference, don't guess:
- **Different text ROLES usually have different weights - measure each separately, don't apply one weight to a whole block.** A title, a sender/author name, the message body, and a timestamp are typically distinct weights (e.g. name `FontWeight.w600`/`w700` while the body is `w400` or `w300`). The recurring miss is treating "text" as one weight - especially defaulting the body to `w400` when the reference body is lighter. Measure the stroke of each role; map the **stroke / font-size ratio** to a `FontWeight` (~ 0.05 -> `w300`, ~ 0.075 -> `w400`, ~ 0.09 -> `w500`, ~ 0.11 -> `w600`, ~ 0.13+ -> `w700`), and set them independently. A body whose stroke is ~half the name's stroke is two steps lighter, not one.
- **Material icons:** with a variable Material Symbols font (e.g. `material_symbols_icons`), `Icon` takes `fill / weight / grade / opticalSize` - a thin reference glyph is `Icon(<symbol>, weight: 300)` or a filled variant. Wrong weight reads "too bold / too thin" even at the right size.
- **Custom stroke glyphs** (`CustomPaint` with `Paint()..style = PaintingStyle.stroke..strokeWidth = X`): **measure the reference's stroke thickness in logical pixels** and set `strokeWidth` to it - don't pick `0.1 x size` by feel. Measure: take a horizontal scan line across the glyph and read the dark-run width = stroke thickness.
- **Do NOT conflate color with weight - they are independent.** A glyph that looks "wrong color / too light" has either a wrong base **color** or a sub-pixel-thin stroke that antialiases to gray -> fix the **color** (and ensure the stroke is >= ~1 lp), do **not** over-thicken (that just makes it too bold, a separate defect). A glyph that looks "too bold" has too-wide a stroke / too-heavy a font weight -> reduce to the **measured** width/weight; the color stays.
- **Verify both, by measurement:** the rendered glyph's **stroke width** ~ the reference's, AND its **dark-core color** ~ the reference's.

### Follow EVERY color from the reference - sample it, don't guess (and sample each sub-part)

Invented/guessed colors are a recurring miss. **Sample every color off the reference and apply the measured value** - wallpaper, bubble fills, composer bar, each glyph, borders, **and the read-receipt ticks**. Don't assume a "known" brand color: a messenger's read-receipt ticks are often a **different shade than the brand color you remember** (e.g. a vivid azure where you'd have reached for the classic cyan) - only measuring caught it. **Multi-part elements have more than one color - sample each part separately:** a two-part control such as a forward/reply affordance may be a **colored circle with a contrasting (e.g. white) glyph** rather than the inverse - guessing the wrong way round inverts it.
- **Carve-out - structural SURFACES stay adaptive; do NOT pin them to a sampled literal.** Sample-and-pin is right for **brand / content** colors - the sampled bubble fills, glyphs, wallpaper, and read-receipt ticks: those are identical in light and dark, so keep them pinned. But **structural surfaces / chrome** must bind to Material's **semantic surface tokens** (`ColorScheme.surface`, `ColorScheme.surfaceContainer`, `ColorScheme.surfaceContainerHighest`) so they adapt in dark mode. The reference is almost always a *light* screenshot, so a pinned-white surface (`Color(0xFFFFFFFF)` on the composer background) looks correct in light mode but **breaks in dark mode**: the body stays white under the adaptive (now-dark) chrome - a hard light/dark split. Pin the sampled bubble fills; keep the surface semantic. Verify by toggling the app to dark mode (change the `themeMode:` on `MaterialApp` or the system appearance) - brand/content colors hold, surfaces flip.
- **Recolor foundations via `StreamTheme`, not only Material's `ColorScheme`.** Setting `ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: ...))` on `MaterialApp` recolors Material-themed chrome, but the **message row and bubbles read `StreamTheme`'s `StreamColorScheme`** (the default outgoing bubble is `colorScheme.brand.shade100`, incoming is `colorScheme.backgroundSurface`) - they do **not** follow a Material seed. Recolor those by customizing the `StreamTheme` extension (its `colorScheme`) on `MaterialApp.theme.extensions`; for a specific surface that must not shift (e.g. a sampled bubble fill) set an explicit `Color(0xFFXXXXXX)` on the relevant `messageItemTheme.bubble` entry, with the dark-mode variant on the dark theme.
- **Sampling gotcha:** small colored UI elements get swamped by similar colors in **photo attachments** (blue ticks vs blue sky/water). Isolate the element: restrict the search to its context (e.g. tick pixels that sit on the *green bubble rows*, not the photo rows) before averaging, and sample the saturated **core**, not antialiased edges.
- Verify by sampling your render's colors and diffing against the reference.

### A background may be a TEXTURE, not a flat color - and texture can be what distinguishes two regions

Don't reduce every background to one `Color` - a chat wallpaper is often a **subtle pattern** (e.g. faint repeated doodles / motifs), and that texture - not a divider - is often what separates the chat area from the plain composer.
- **Detect:** sample many points across the background. Low variance -> flat fill; faint repeated marks (std of a few units) -> a pattern; reproduce it, don't flatten it.
- **Reproduce:** best is the **actual asset** - tile it via `StreamMessageListViewThemeData(backgroundImage: DecorationImage(image: AssetImage('assets/wallpaper.png'), repeat: ImageRepeat.repeat))`. If the art is proprietary, approximate with a **faint tiled motif** (low-contrast **pure-outline** glyphs over the base, offset per row so it's not a grid) and tell the user it's an approximation. Curate to pure-outline glyphs - many icons have filled sub-parts that read as ink blobs.
- **Match it by MEASUREMENT, not eye** - both **ink coverage** (% of a clean patch darker than the base) and **stroke width** (median dark-run width): the same coverage looks subtle with many hairlines or bold with few thick marks. Render glyphs thin (`weight: 100`-`200`) and re-measure your render against the reference until both coverage and stroke match. Counter-intuitive: thick strokes also **hurt** density (fewer, larger glyphs -> *lower* coverage) - "dense AND subtle" both come from many thin marks, never from bolder strokes.
- **Verify fills over the WHOLE texture, not one sample patch** - filled sub-parts are easy to miss by eye, and a single clean strip won't contain every glyph. Erode the dark mask of the *entire* wallpaper a few times (4-neighbour `m &= shift(m)`, ~3x): hairline strokes vanish, filled interiors survive. Connected-component the survivors, filter out real content (photos/bubbles/text by size + position), and **crop + look at each remaining blob** to identify the culprit glyph - a count alone isn't enough - then drop it and re-verify.
- **Reproduce the reference's full motif vocabulary, including its fillers** - wallpapers often scatter **small hollow rings into the gaps** between the big motifs (varied sizes, second offset layer); without them yours reads emptier and more uniform. But confirm the filler's shape against the reference first - rings, not solid dots; an invented filled dot reads as a speck the user will call out.
- **Keep the distinction without a seam:** texture the message list (`messageListViewTheme.backgroundImage`) but keep the composer a **flat fill in the same base color** - the texture-vs-plain contrast is the separator.
- **API note:** `backgroundImage` is a `DecorationImage` (`ImageProvider` only) - no `CustomPaint` / widget-driven background. For a live/procedural pattern, wrap `StreamMessageListView` in a `Stack` with a `CustomPaint` behind (heavier lift).

### A "weird line" between two regions is almost always a COLOR SEAM, not a divider view

Before hunting for a stray `Divider`, check the obvious cause: a visible line where two regions meet is usually just **two adjacent backgrounds with slightly different fill colors**. **How to decide whether a separator should be there:** sample the reference's color on **both sides** of the boundary:
- Equal within a few units -> there should be **no** line -> make your two backgrounds the **same** color (or the **same theme token** - e.g. `colorScheme.surfaceContainer` on both). The classic case: a messenger's composer bar and its wallpaper are the **same near-neutral color** (their sampled hexes differ by only a unit or two); sampling both sides reveals the match - set both surfaces to the same value.
- Reference shows a deliberate contrasting hairline -> reproduce it deliberately (e.g. a `Divider(height: 0.5, color: <measured>)` between the message list and the composer inside your `Column`).

Two Flutter-specific sources to rule out:
- (a) **A stray `Divider()` between `Expanded(StreamMessageListView())` and `StreamMessageComposer()`** in your `Column` - remove or recolor.
- (b) **The `Scaffold` background color bleeding through a 1-lp gap** between the message list and the composer if their backgrounds don't touch. Set `Scaffold.backgroundColor: StreamTheme.of(context).colorScheme.backgroundElevation1` to match the composer.
