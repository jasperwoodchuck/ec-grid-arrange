// Grid Arrange — an EffectCraft ScriptUI panel (original work, MIT OR Apache-2.0).
//
// Select two or more clips (or solids, text or shape layers) in the active composition,
// set the grid size, the gap and how the clips are sized, and press "Arrange in Grid".
// The grid is centred in the composition both vertically and horizontally. All changes
// are one undo step (Edit ▸ Undo, or Ctrl/Cmd+Z).
//
// Install: File ▸ Scripts ▸ Install ScriptUI Panel…, or copy this file into the
//   Scripts/ScriptUI Panels/ folder of the EffectCraft settings folder.
// Then open Window ▸ Grid Arrange.jsx. Run it from File ▸ Scripts ▸ Run Script File… to
// get a floating palette instead.

(function gridArrange(thisObj) {
    var ui =
        thisObj instanceof Panel
            ? thisObj
            : new Window("palette", "Grid Arrange", undefined, { resizeable: true });
    ui.orientation = "column";
    ui.alignChildren = ["fill", "top"];
    ui.margins = 10;
    ui.spacing = 6;

    var LABEL_WIDTH = 104;

    function numberRow(parent, label, value, name) {
        var row = parent.add("group");
        row.orientation = "row";
        row.alignChildren = ["left", "center"];
        var lbl = row.add("statictext", undefined, label);
        lbl.preferredSize.width = LABEL_WIDTH;
        var box = row.add("edittext", undefined, value, { name: name });
        box.characters = 6;
        return box;
    }

    var colsField = numberRow(ui, "Columns (X):", "3", "cols");
    var rowsField = numberRow(ui, "Rows (Y, 0 = auto):", "2", "rows");
    var gapField = numberRow(ui, "Gap (px):", "20", "gap");

    var fitRow = ui.add("group");
    fitRow.orientation = "row";
    fitRow.alignChildren = ["left", "center"];
    var fitLabel = fitRow.add("statictext", undefined, "Size:");
    fitLabel.preferredSize.width = LABEL_WIDTH;
    var fitField = fitRow.add(
        "dropdownlist",
        undefined,
        ["Fit", "Stretched", "Original", "Custom"],
        { name: "size" }
    );
    fitField.selection = 0;

    var customGroup = ui.add("group", undefined, undefined, { name: "custom" });
    customGroup.orientation = "column";
    customGroup.alignChildren = ["fill", "top"];
    customGroup.spacing = 6;
    var customWField = numberRow(customGroup, "Custom W (px):", "320", "customW");
    var customHField = numberRow(customGroup, "Custom H (px):", "180", "customH");

    // The custom width and height rows show only when Size is "Custom".
    function updateCustomFields() {
        var sel = fitField.selection;
        var isCustom = !!sel && Number(sel.index) === 3;
        if (customGroup.visible !== isCustom) {
            customGroup.visible = isCustom;
            if (ui.layout) ui.layout.layout(true);
        }
    }
    fitField.onChange = updateCustomFields;
    updateCustomFields();

    var applyButton = ui.add("button", undefined, "Arrange in Grid", { name: "apply" });

    var status = ui.add(
        "statictext",
        undefined,
        "Select clips in a composition, then press Arrange in Grid.",
        { name: "status" }
    );
    status.characters = 46;

    function textOf(field) {
        return String(field.text).replace(/^\s+|\s+$/g, "");
    }

    function parseNumber(field, what, min, integer) {
        var s = textOf(field);
        var v = parseFloat(s);
        if (s === "" || isNaN(v) || !isFinite(v)) {
            status.text = what + " must be a number.";
            return null;
        }
        if (integer && Math.floor(v) !== v) {
            status.text = what + " must be a whole number.";
            return null;
        }
        if (v < min) {
            status.text = what + " must be at least " + min + ".";
            return null;
        }
        return v;
    }

    function arrange() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) {
            status.text = "Open a composition first.";
            return;
        }
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            status.text = "Select the clips to arrange first.";
            return;
        }

        var cols = parseNumber(colsField, "Columns", 1, true);
        if (cols === null) return;
        var rowsIn = parseNumber(rowsField, "Rows", 0, true);
        if (rowsIn === null) return;
        var gap = parseNumber(gapField, "Gap", 0, false);
        if (gap === null) return;

        // 0 = Fit, 1 = Stretched, 2 = Original, 3 = Custom.
        var sel = fitField.selection;
        var mode = sel ? Number(sel.index) : 0;
        var customW = 0;
        var customH = 0;
        if (mode === 3) {
            customW = parseNumber(customWField, "Custom width", 1, false);
            if (customW === null) return;
            customH = parseNumber(customHField, "Custom height", 1, false);
            if (customH === null) return;
        }

        // Keep video layers only (clips, solids, text, shapes, precomps). Skip cameras, lights
        // and nulls: they have nothing to place.
        var layers = [];
        var skipped = 0;
        for (var i = 0; i < selected.length; i++) {
            var l = selected[i];
            var mn = "";
            try {
                mn = String(l.matchName || "");
            } catch (e) {}
            if (
                !l.hasVideo ||
                mn.indexOf("Camera") >= 0 ||
                mn.indexOf("Light") >= 0 ||
                mn.indexOf("Null") >= 0
            ) {
                skipped++;
                continue;
            }
            layers.push(l);
        }
        if (layers.length === 0) {
            status.text = "Select clips, text, shapes or solids (not cameras, lights or nulls).";
            return;
        }

        // Fill the grid in timeline order: the topmost selected layer goes in the first cell.
        layers.sort(function (a, b) {
            return a.index - b.index;
        });

        var t = comp.time;
        var problems = [];
        var items = [];
        for (var j = 0; j < layers.length; j++) {
            var layer = layers[j];
            // Bounds in source pixels. Clips return their full frame; text and shapes return
            // the painted bounds, so the visible content is centred in the cell.
            var b = null;
            try {
                b = layer.sourceRectAtTime(t, false);
            } catch (e) {}
            if (!b || !(b.width > 0) || !(b.height > 0)) {
                try {
                    b = { left: 0, top: 0, width: layer.width, height: layer.height };
                } catch (e2) {}
            }
            if (!b || !(b.width > 0) || !(b.height > 0)) {
                problems.push(layer.name + ": no size");
                continue;
            }
            items.push({ layer: layer, rect: b });
        }
        if (items.length === 0) {
            status.text = "The selected layers have no size to arrange.";
            return;
        }

        var rows = rowsIn === 0 ? Math.ceil(items.length / cols) : rowsIn;
        if (cols * rows < items.length) {
            status.text =
                "Layers (" +
                items.length +
                ") do not fit in " +
                cols +
                " × " +
                rows +
                " cells. Raise Rows, or set Rows to 0.";
            return;
        }

        var W = comp.width;
        var H = comp.height;
        // The largest clip bounds: the cell size for Original, and the base size for Fit.
        var baseW = 0;
        var baseH = 0;
        for (var m = 0; m < items.length; m++) {
            baseW = Math.max(baseW, items[m].rect.width);
            baseH = Math.max(baseH, items[m].rect.height);
        }
        var cw, ch;
        var fitScale = 0;
        if (mode === 0) {
            // Fit: all clips share one scale, and their cells are as large as the largest clip.
            // The scale makes the whole grid fit the composition, so the gap is the real space
            // between the clips on both axes (for clips of the same size).
            fitScale = Math.min(
                (W - gap * (cols - 1)) / (cols * baseW),
                (H - gap * (rows - 1)) / (rows * baseH)
            );
            cw = baseW * fitScale;
            ch = baseH * fitScale;
        } else if (mode === 1) {
            // Stretched: the grid fills the composition; the clips are stretched to their cells.
            cw = (W - gap * (cols - 1)) / cols;
            ch = (H - gap * (rows - 1)) / rows;
        } else if (mode === 2) {
            // Original: every cell is as large as the largest clip, and clips keep their size.
            cw = baseW;
            ch = baseH;
        } else {
            // Custom: every cell is the width and height you typed.
            cw = customW;
            ch = customH;
        }
        if (!(cw > 0) || !(ch > 0)) {
            status.text = "The gap is too large for this composition and grid size.";
            return;
        }

        // The grid spans this area; its top-left corner puts it at the centre of the comp.
        var gridW = cols * cw + gap * (cols - 1);
        var gridH = rows * ch + gap * (rows - 1);
        var x0 = (W - gridW) / 2;
        var y0 = (H - gridH) / 2;

        var placed = 0;
        app.beginUndoGroup("Arrange in Grid");
        for (var k = 0; k < items.length; k++) {
            var item = items[k];
            var ly = item.layer;
            var r = item.rect;
            var col = k % cols;
            var row = Math.floor(k / cols);
            var cx = x0 + col * (cw + gap) + cw / 2;
            var cy = y0 + row * (ch + gap) + ch / 2;

            var sx, sy;
            if (mode === 0) {
                sx = fitScale * 100;
                sy = fitScale * 100;
            } else if (mode === 1) {
                sx = (cw / r.width) * 100;
                sy = (ch / r.height) * 100;
            } else if (mode === 2) {
                sx = 100;
                sy = 100;
            } else {
                sx = (customW / r.width) * 100;
                sy = (customH / r.height) * 100;
            }

            try {
                var tr = ly.transform;
                var anchor = tr.anchorPoint.value;
                var pos = tr.position.value;
                var scale = tr.scale.value;
                var az = anchor.length > 2 ? anchor[2] : 0;
                var pz = pos.length > 2 ? pos[2] : 0;
                var sz = scale.length > 2 ? scale[2] : 100;
                tr.anchorPoint.setValue([r.left + r.width / 2, r.top + r.height / 2, az]);
                tr.position.setValue([cx, cy, pz]);
                tr.scale.setValue([sx, sy, sz]);
                placed++;
            } catch (err) {
                problems.push(ly.name + ": " + err);
            }
        }
        app.endUndoGroup();

        var modeNames = ["Fit", "Stretched", "Original", "Custom"];
        var sizeText = mode === 3 ? "Custom " + customW + " × " + customH + " px" : modeNames[mode];
        var msg =
            "Placed " +
            placed +
            " of " +
            items.length +
            " layer(s) in a " +
            cols +
            " × " +
            rows +
            " grid, gap " +
            gap +
            " px, size " +
            sizeText +
            ".";
        if (gridW > W + 0.001 || gridH > H + 0.001)
            msg += " The grid is larger than the composition.";
        if (skipped > 0) msg += " Skipped " + skipped + " non-video layer(s).";
        if (problems.length > 0) msg += " Problems: " + problems.join("; ");
        status.text = msg;
    }

    applyButton.onClick = arrange;

    if (ui instanceof Window) {
        ui.center();
        ui.show();
    } else {
        ui.layout.layout(true);
    }
})(this);
