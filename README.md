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
3. Set the grid size in the grid area. **Columns** is above the preview grid and **Rows** is on its right side. The square preview paints square cells, one for each column and row, centred in the square. A small `(0 = auto)` note sits under the rows field.

    Every number in the panel (Columns, Rows, Gap, Custom W and Custom H) is a drag field: press it and drag **right** to increase the value, or **left** to decrease it. Hold **Shift** while dragging for 10× bigger steps. Each value stops at its limit when it reaches it. **Double-click** a field to type a value instead: press Enter or click away to apply it. Text that is not a number is ignored, and the old value stays.
    - **Columns** — number of cells per row (1 to 20).
    - **Rows** — number of rows (0 to 20). Set `0` to use as many rows as needed: `ceil(layers / columns)`.
    - **Gap (px)** — space between the cells (0 to 1000). This is the only spacing control.
    - **Size** — a row of buttons; the active button is highlighted. It sets how the cells and the clips are sized. The default is _Original_:
        - _Fit_: all clips keep their own shape and share one scale. The grid (cells as large as the largest clip) is scaled to fit inside the composition. With clips of the same size, the visible gap between them is exactly **Gap** on both axes. If the clips have different shapes, each clip is centred in its cell, so it can have extra space on one axis.
        - _Stretched_: the grid fills the whole composition, and each clip is stretched to fill its cell (the clip's shape can change).
        - _Original_ (default): each clip keeps its own size (100% scale). Every cell is as large as the largest selected clip.
        - _Custom_: every cell is the width and height in **Custom W (px)** and **Custom H (px)** (1 to 8192), and each clip is scaled to those dimensions. The clip's shape can change. These two fields show only when **Size** is _Custom_; they stay hidden for the other sizes.

            The defaults are 256 × 256 with the ratio locked. The **Aspect:** row has a **Lock ratio** button. Press it to lock the W to H ratio that the two fields have at that moment. While locked, the button shows **Locked** and is highlighted, and a change to one field sets the other field to keep the ratio. This works for drag and for typed values. Press the button again to unlock. The lock keeps its state when you switch to another size and back.

4. Press **Arrange in Grid**.

The grid is always **centred in the composition**, both vertically and horizontally. Its size is `columns × cell width + gap × (columns − 1)` wide and `rows × cell height + gap × (rows − 1)` high. In _Fit_ and _Stretched_ the grid fits inside the frame; in _Original_ and _Custom_ it is centred even if it is smaller than the frame. If it is larger than the frame, the status area says so. The gap is the space between cells: when a clip fills its cell, the visible space between clips is exactly the gap.

## Status area

The status area is at the bottom of the panel, under the button. It has a fixed size and shows **one line** of text, so the panel width and height never change when the message changes. Its background shows the kind of message:

- **Blue** — hint or start message.
- **Green** — all clips were placed and there is nothing to note.
- **Amber** — warning: the grid was made, but with notes (for example, the grid is larger than the composition, or some layers were skipped).
- **Red** — error: nothing was changed.

Error messages (red, one line):

- `Open a composition first.`
- `Only cameras, lights or nulls selected. Select clips.` — the selection has no video layers.
- `The selected layers have no size to arrange.`
- `N layers need R rows at C column(s); max is 20.` — with Rows set to 0 (auto), the needed rows are more than 20. Raise Columns or select fewer layers.
- `N layers do not fit in C × R cells. Raise Rows.` — the selection is more than Columns × Rows. Set Rows to 0 to use as many rows as needed.
- `The gap is too large for this grid. Lower Gap.` — the cells would have no size.
- `No layers placed.` — all selected layers were skipped. Notes follow on the same line.

Warning messages (amber) show the result on the same line, then the notes:

- `Grid larger than comp.`
- `Skipped N non-video.`
- `No size: names.`
- `Keyframed, skipped: names.`
- `Could not place: names.`

If the whole text is longer than one line, it ends with `...`. Messages longer than that are rare. `Select the clips to arrange first.` shows in amber when nothing is selected.

## Order and other rules

- Cells fill **row by row**, left to right, top to bottom.
- Layer order follows the timeline: the **topmost selected layer** goes to the first cell (top left).
- Cameras, lights and nulls are skipped and counted in the status area.
- If the selected layers are more than `Columns × Rows`, nothing changes and an error in the status area asks you to raise Rows or set Rows to 0.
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
