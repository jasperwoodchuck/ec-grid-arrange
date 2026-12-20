# Grid Arrange — an EffectCraft panel

A ScriptUI panel for EffectCraft that lays out the selected clips in a centred grid (X columns by Y rows) with a controllable gap and clip size.

> Why a script and not a `.wasm` effect plug-in: an EffectCraft effect plug-in only changes the pixels of **one** layer. Choosing several clips and moving them is a job for the scripting API (Scripts and ScriptUI panels), which can read the selection and set each layer's transform. This panel is therefore installed in the `Scripts/ScriptUI Panels` folder, not in `Plug-ins`.

## Install

**In the app:** File ▸ Scripts ▸ Install ScriptUI Panel… and pick `Grid Arrange.jsx`. Then open it from Window ▸ Grid Arrange.jsx. It docks like any panel and reopens at the next launch.

**By hand:** copy `Grid Arrange.jsx` into `Scripts/ScriptUI Panels/` in the settings folder:

| System                                   | Settings folder                                           |
| ---------------------------------------- | --------------------------------------------------------- |
| macOS                                    | `~/Library/Application Support/EffectCraft`               |
| Windows                                  | `%APPDATA%\EffectCraft`                                   |
| Linux                                    | `$XDG_CONFIG_HOME/effectcraft` or `~/.config/effectcraft` |
| Portable (`portable.txt` beside the app) | `EffectCraftData` beside the app                          |

To run it once without installing, use File ▸ Scripts ▸ Run Script File… (opens as a floating palette) or the CLI:

```sh
effectcraft-cli script "Grid Arrange.jsx" project.ecproj
```

## Use

1. Open a composition.
2. Select the clips (footage, solids, text, shapes or precomps) that you want to arrange.
3. Set **Columns**, **Rows** and **Gap** beside the preview. The square cells show the grid shape. Preview spacing is schematic.

    Click **Columns** or **Rows** once to switch that field to **Auto**. Click again to restore its previous number. Each field accepts 1 to 20 or **Auto**. You can also type `0` or `Auto`.

    - With one field on **Auto**, the panel calculates how many columns or rows the selected clips need. For example, seven clips with two rows need four columns.
    - With both fields on **Auto**, the panel chooses a near-square grid. Six clips use 3 × 2 and seven use 3 × 3.

    Drag any number right to increase it or left to decrease it. Hold **Shift** for 10× bigger steps. **Double-click** a field to edit its value in place. Press Enter or move focus away to apply the value and return to the drag control.

    - **Gap (px)** — space between the cells (0 to 1000). This is the only spacing control.
    - **Clip size** — hover over a square icon button to see its name and purpose. An underline marks the active mode. From left to right, the modes are
        - _Fit_ (framed rectangle): all clips keep their own shape and share one scale. The grid (cells as large as the largest clip) is scaled to fit inside the composition. With clips of the same size, the visible gap between them is exactly **Gap** on both axes. If the clips have different shapes, each clip is centred in its cell, so it can have extra space on one axis.
        - _Stretched_ (outward arrows): the grid fills the whole composition, and each clip is stretched to fill its cell (the clip's shape can change).
        - _Original_ (landscape, default): each clip keeps its own size (100% scale). Every cell is as large as the largest selected clip.
        - _Custom_ (sliders): every cell is the width and height in **Width (px)** and **Height (px)** (1 to 8192), and each clip is scaled to those dimensions. The clip's shape can change. These two fields show only when **Clip size** is _Custom_; they stay hidden for the other sizes.

            The default is 256 × 256 with the aspect ratio locked. Click the padlock to the right of **Width** and **Height** to edit the two values independently. Click again to lock the current ratio. While locked, dragging or typing in either field updates the other. The lock keeps its state when you switch size modes.

4. Press **Arrange in Grid**.

The grid is always **centred in the composition**, both vertically and horizontally. Its size is `columns × cell width + gap × (columns − 1)` wide and `rows × cell height + gap × (rows − 1)` high. In _Fit_ and _Stretched_ the grid fits inside the frame; in _Original_ and _Custom_ it is centred even if it is smaller than the frame. If it is larger than the frame, the button shows a warning. The gap is the space between cells: when a clip fills its cell, the visible space between clips is exactly the gap.

## Button messages

An amber **Warning** or red **Error** replaces the **Arrange in Grid** label. If the message ends in `...`, hover over the button to read the full message. Click again to retry. Changing a setting or arranging successfully restores the label. After a successful arrangement, hover over the button for the placement summary.

An **Error** means nothing changed. Possible messages include

- `Open a composition first.`
- `Only cameras, lights or nulls selected. Select clips.` — the selection has no video layers.
- `The selected layers have no size to arrange.`
- `More than 20 columns needed.` or `More than 20 rows needed.` — increase the fixed dimension or set both fields to Auto.
- `Grid limit is 400 clips. Select fewer clips.` — the largest grid is 20 × 20.
- `N layers do not fit in C × R cells. Try Auto.` — the fixed grid is too small for the selection.
- `The gap is too large for this grid. Lower Gap.` — the cells would have no size.
- `No layers placed.` — all selected layers were skipped. Notes follow on the same line.

A **Warning** shows the issue first, followed by the placement result when available. Possible warnings include

- `Grid larger than comp.`
- `Skipped N non-video.`
- `No size: names.`
- `Keyframed, skipped: names.`
- `Could not place: names.`

When nothing is selected, the warning reads `Select the clips to arrange first.`

## Order and other rules

- Cells fill **row by row**, left to right, top to bottom.
- Layer order follows the timeline: the **topmost selected layer** goes to the first cell (top left).
- Cameras, lights and nulls are skipped and counted in the button message.
- If the grid cannot hold all the clips, the panel leaves the layers unchanged.
- Rotation, opacity, audio and keyframes are not changed. If a layer's Anchor Point, Position or Scale already has keyframes, the panel skips that layer (a message names it), because those properties need keyframe edits.
- The whole layout is **one undo step**: Edit ▸ Undo (Ctrl/Cmd+Z).

## Limits

- Layer parenting is not touched. A parented layer moves with its parent, so its grid position may differ from the cell centre.
- Non-square pixel aspect ratios are not compensated.
- The panel reads text and shape bounds at the composition's current time. If the text or shape animates, it centres the bounds of that frame.

## License

This project is dual licensed under MIT OR Apache-2.0, at your option:

- MIT license ([LICENSE-MIT](LICENSE-MIT))
- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
