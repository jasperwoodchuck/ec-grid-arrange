# EffectCraft ScriptUI panel template

A starting point for an EffectCraft ScriptUI panel. The panel sets the opacity of the selected
layers to a slider value. It saves the slider value with `app.settings`.

## Files

- `Plugin Template.jsx` — the panel. Copy it, rename it, then change the title, the controls, and
  the action in `applyBtn.onClick`.

## Install and run

1. In EffectCraft, choose **File ▸ Scripts ▸ Install ScriptUI Panel…** and pick `Plugin Template.jsx`.
2. Open it with **Window ▸ Plugin Template.jsx**. It docks as a tab like the built-in panels.
3. Select some layers in a composition and click **Apply to Selection**.

To run the same file as a floating palette, use **File ▸ Scripts ▸ Run Script File…** instead.

You can also copy the file into `Scripts/ScriptUI Panels/` in the settings folder yourself.
For a group of panels, make a subfolder there; the Window menu shows it as a submenu.

## Notes

- The script uses ES5 only (`var`, `function`), as ExtendScript does.
- Every project edit goes in one undo group: `app.beginUndoGroup(...)` and
  `app.endUndoGroup()` inside `finally`.
- Each control has a `name`. Automation tools and scripts use it as
  `scriptui.<window>.<name>`.
- The comments at the bottom of `Plugin Template.jsx` show checkbox, dropdown list, text field,
  and panel controls.
- More about ScriptUI panels is in EffectCraft's `docs/plugins.md`.

## License

This project is dual licensed under MIT OR Apache-2.0, at your option:

- MIT license ([LICENSE-MIT](LICENSE-MIT))
- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
