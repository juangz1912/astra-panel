# Appearance

Appearance is optional. Existing settings without appearance overrides retain their original theme, spacing,
widget-specific padding and responsive corner radii.

## Desktop editor

Open **General → Appearance** for global defaults. Choose a surface preset, then adjust:

| Setting | Range | Scope |
|---|---|---|
| Font | Original / sans / rounded / condensed / serif / mono | Global, page, widget |
| Font size | 50–200% | Global, page, widget |
| Corner radius | 0–32 CSS pixels | Global, page, widget |
| Widget spacing | 0–24 CSS pixels | Global, page |
| Widget inner padding | 0–24 CSS pixels | Global, page, widget |
| Page edge padding | 0–32 CSS pixels | Global, page |
| Widget border | Inherit / on / off | Global, page, widget |
| Widget shadow | Inherit / on / off | Global, page, widget |

Use **Show live appearance preview** and choose a page to see unsaved settings in the real panel renderer.
Save applies changes to connected phones. The preview does not save the settings by itself.

In **Pages**, open **Page appearance** to override global defaults. Select a widget and open **Widget appearance**
in its inspector to override that page. Widget duplication and page export/import keep these settings; Smart Stack
children inherit their stack's appearance.

## Presets and inheritance

- **Original appearance** restores the original renderer at that scope, including responsive corners and each
  widget's original padding. It can restore one original page or widget underneath a customized global preset.
- **Rounded cards** uses 18px corners, 12px spacing/padding, borders and no shadow.
- **Flat surfaces** uses solid surfaces, 12px corners/spacing/padding, no border and no shadow. Radius and spacing
  remain independent controls: a flat surface can have rounded corners.
- **Content only** uses transparent surfaces, square corners, 12px spacing/padding and no border/shadow.
- **Seamless panel** uses square corners, zero grid spacing, 12px inner padding and borders.
- **Glass** uses translucent cards with a light rim, a top sheen and a soft shadow, 20px corners, 10px spacing and
  12px padding, over a colourful background (or your wallpaper). The background is drawn only behind a page that has
  glass widgets, so the other pages keep theirs. Shortcut keys, process rows and AI quota cards get the glass, not the
  widget around them. Note, Image and the Discord bar keep their own colours. It does not blur what is behind the
  cards, so it stays smooth on older phones. Glass draws its own rim and shadow: a border or shadow switched off by a
  parent's preset (Flat, Content only) does not carry over, while one set on the same scope or below still applies.

Choosing a preset replaces overrides at that scope. Individual adjustments then override its defaults. **Inherit**
on an individual control removes only that explicit adjustment, restoring the preset/parent value.
**Reset to inherited appearance** removes all appearance overrides at that scope.

Theme and accent remain under Display. Flat removes decorative surface gradients/blur/shadow defaults while
retaining meaningful content such as album art, signal-meter colors and circular dials. Explicit shadow and border
choices take precedence over a preset. Page edge padding always reserves the device safe area and page-navigation
space. Grid spacing uses CSS grid gap, keeping widget coordinates unchanged.

## Terminal theme

**Settings › Display › Theme › Terminal** turns the panel into an old green-phosphor terminal.

![Terminal theme: clock, media and PC stats](screenshots/terminal-theme-home.png)

- **Type.** Three monospace fonts ship with the panel, so no network is needed: JetBrains Mono for text, VT323 for the
  big pixel numerals (clock, stats, quota percentages) and Share Tech Mono for labels. All three are under the SIL
  Open Font License; the licences are next to the fonts in `fonts/`.
- **Colours.** Text and lines are phosphor green with a soft glow. Each metric gets its own phosphor shade, so CPU,
  GPU and memory still tell apart. Status colours keep their meaning: warnings are amber, errors and a session waiting
  for an answer are red, and information is cyan. An AI quota dial still turns amber at 80 % and red at 95 %.
- **Screen.** Static scanlines and a vignette lie over the panel. They are drawn once, without an animation and
  without a filter. Album art
  and shortcut icons are tinted green.
- **Loading bars.** Memory, disk, media progress and volume bars become a framed track of green blocks with a black
  gap, like an old "LOADING…" screen. Sliders use the same blocks.
- **Prompts.** Widget titles start with `>`, stat labels with `$`, shortcut keys with `./`, AI quota names are wrapped
  in `[ ]`, the date ends in a blinking block cursor and the clock's colon blinks. With no album art the media card
  shows `[ NO SIGNAL ]`.
- **Cards.** Square cards with corner ticks. A pressed key inverts to dark on green.

| AI quotas | Sessions (status colours kept) |
|---|---|
| ![AI quotas in the Terminal theme](screenshots/terminal-theme-ai-quotas.png) | ![Sessions in the Terminal theme: waiting in red, working in amber](screenshots/terminal-theme-sessions.png) |
| **System** | **Shortcuts** |
| ![System page in the Terminal theme](screenshots/terminal-theme-system.png) | ![Shortcuts in the Terminal theme](screenshots/terminal-theme-shortcuts.png) |

The screenshots use the web demo's sample data.

It goes best with the **Seamless panel** preset, the **Mono** font and square corners (radius 0). With the accent left
at the default teal the theme uses phosphor green; a chosen accent is kept. With reduced motion on (Android: Remove
animations) nothing blinks and the scanlines are left out. With **e-ink** on (Settings › Display), the scanlines,
vignette and glow are left out.

## Cyberpunk neon

**Settings › Display › Theme › Cyberpunk neon** is a near-black panel with a yellow primary (`#FCEE0A`), cyan
(`#00F0FF`) and magenta secondary accents.

![Cyberpunk neon: clock, shortcuts, OBS scenes and mixer over a dimmed loop](screenshots/cyberpunk-theme-home.png)

Cards and shortcut keys are chamfered in CSS (a clipped corner) with a
neon rim, and they stay semi-transparent so a dimmed video behind the page still shows through. Headings are
uppercase and condensed, using only fonts already on the device (`Arial Narrow`, `Roboto Condensed`, `Segoe UI`,
Roboto, `system-ui`). Titles carry a slow glitch and a static scanline.

Shortcut keys, big buttons and the OBS deck (scenes, mixer, record and stream) use the same chamfer, yellow for the
selected state, magenta for live and red for record.

With the accent left at the default teal the primary neon stays cyberpunk yellow. A chosen accent replaces that
yellow: titles, card rims, selected shortcut and deck keys, meter fills and the glows. Cyan and magenta stay as the
secondary accents. With reduced
motion on (Android: Remove animations) the glitch, scanline and glow are left out. With **e-ink** on, the same
effects are left out. No font file is added for this theme.

## Wallpaper

**Settings › Display › Wallpaper** puts a picture of your own (JPEG, PNG or WEBP, up to 4 MB) or a short video
(MP4 with H.264, or WebM with VP8/VP9, up to 60 MB) behind every page.
**Darken** (0–90 %, default 45) lays black over it and **Blur** (0–20 px) softens a picture, so the widgets stay readable
on a busy photo. Blur is not applied to video. The file is saved as soon as you choose it; Darken and Blur are saved with the other settings.
The widgets' surfaces are translucent, so the wallpaper shows through them; **Content only** or **Flat** lets more of
it through. While a wallpaper is set, the album-art tint of the background is not drawn.

The file is kept next to the settings as `wallpaper.<ext>`. The panel asks the agent for a picture at `/api/wallpaper`
and for a video at `/api/page-video`, with its revision in the address. A browser keeps it until the file changes.
The Android app does not use the WebView cache (`LOAD_NO_CACHE`), so a video is copied once into the app cache under
that revision and replayed from disk, including the byte ranges the player asks for. A still is small enough to load
again with the panel. Prefer a picture about the size of the phone's screen, or a short muted 720p loop at 15–30 fps.
Blur is redrawn by the phone; on older phones keep it at 0. A video pauses in night mode, while the app is in the
background, and while Remove animations or e-ink is on. In `config.json` the look is `display.wallpaper`:
`{ "dim": 45, "blur": 0 }`.

## Page photo background

A page can have a background of its own: in **Settings › Pages**, turn on **Photo background** under the page's name
and choose its **Picture**:

- **Photo frame pictures** (the default): the pictures of the Photo frame's source (Settings › General › Photo frame),
  a new one fading in every minute, only on the page being shown.
- **A picture for this page**: one JPEG, PNG or WEBP picture (up to 4 MB, no SVG) for this page only, saved as soon as
  you choose it, like the wallpaper. The page must have been saved once first, so the agent knows it. Until a picture
  is chosen the page keeps the wallpaper. Turning the photo background off keeps the picture and its options for
  when it is turned on again; removing the page deletes its picture when the settings are saved, also when a new page
  saved at the same time gets the removed page's id. A picture that can't be deleted at once (a file held open by
  another program on Windows) is no longer shown, and the deletion is retried the next time the picture is requested or
  the settings are saved. If even a marker for it can't be written, it is still not shown for the rest of that run.
- **A video for this page**: one MP4 (H.264) or WebM (VP8 or VP9) file, up to 60 MB, saved the same way. A 720p loop
  at 15–30 fps, muted and only a few seconds long, is the comfortable size for a Galaxy A53 in landscape. Darken
  applies; blur does not. The video plays only while that page is on screen, and pauses in night mode, while the app
  is in the background, and while Remove animations or e-ink is on. The phone keeps the file in its app cache under
  the revision (`/api/page-video?page=<id>&v=<revision>`), so a panel reload does not download it again.

**Dim** (0–90 %, default 45) lays black over the picture and **Blur** (0–20 px, default 0) softens it, as for the
wallpaper; both are saved with the other settings. On a page with its own picture, the picture covers the wallpaper.

Page pictures and videos are kept next to the settings as `page-pictures/<page id>.<ext>`. The panel asks the agent for
a picture with the page and its revision in the address (`/api/wallpaper?page=<id>&v=<revision>`), and for a video at
`/api/page-video?page=<id>&v=<revision>`. A browser keeps either until the file changes. The Android app loads a
picture again each time the panel reloads, and caches a video on the phone under its revision. The panel asks for
the files of all its pages that use one when it builds its pages, not only for the page on screen, and only the video
for the page on screen keeps playing. Uploading and removing stay on this computer
(`/api/settings/wallpaper?page=<id>`). In `config.json` the options are the page's `photoBg`:
`{ "enabled": true, "dim": 45, "blur": 0, "source": "photos" }`, where `source` is `photos`, `image` or `video`; any
other value reads as `photos`. A video that is turned off keeps its choice, like a page picture.

## Configuration

The same optional object is supported at `display.appearance`, `pages[].appearance` and
`pages[].widgets[].appearance`. Grid spacing and page edge padding are ignored at widget scope.

```json
{
  "display": {
    "appearance": {
      "style": "flat",
      "font": "sans",
      "fontScale": 120,
      "radius": 18,
      "gap": 12,
      "padding": 10,
      "border": false,
      "shadow": false
    }
  }
}
```

Supported style values are `default`, `cards`, `flat`, `borderless`, `seamless` and `glass`. Supported font values are
`default`, `sans`, `rounded`, `condensed`, `serif` and `mono`, and `fontScale` is clamped between `50` and `200`.
Omitted/null properties inherit. Zero and false are explicit choices. Imported numeric values are bounded;
unknown style or font names are discarded, and appearance does not accept arbitrary CSS.
