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

    // A number field that changes when you drag it left or right, or when you double-click
    // it and type a value. Drag right to increase, drag left to decrease, hold Shift for
    // 10x steps. `perPixel` is the change per pixel of drag. `onChange(v)` runs when the
    // value changes. Returns an object with get() and set(v).
    function dragField(parent, name, value, min, max, perPixel, width, height, onChange) {
        var state = {
            value: value,
            min: min,
            max: max,
            perPixel: perPixel,
            dragging: false,
            x0: 0,
            v0: 0,
            hover: false
        };
        var field = parent.add("group", undefined, undefined, { name: name });
        field.preferredSize = [width, height];
        field.helpTip =
            "Drag left or right to change. Double-click to type a value. Hold Shift for 10x steps.";
        function clamp(v) {
            v = Math.round(v);
            if (v < state.min) v = state.min;
            if (v > state.max) v = state.max;
            return v;
        }
        // Double-click: swap the drawn box for a text field with the current value.
        function enterEdit() {
            state.dragging = false;
            edit.text = String(state.value);
            field.visible = false;
            edit.visible = true;
            if (ui.layout) ui.layout.layout(true);
        }
        // Enter or click away: keep the typed number (rounded and clamped), then swap back.
        function commitEdit() {
            var s = String(edit.text).replace(/^\s+|\s+$/g, "");
            var v = parseFloat(s);
            if (s !== "" && isFinite(v)) {
                var nv = clamp(v);
                if (nv !== state.value) {
                    state.value = nv;
                    if (onChange) onChange(state.value);
                }
            }
            edit.visible = false;
            field.visible = true;
            if (ui.layout) ui.layout.layout(true);
        }
        field.onDraw = function () {
            var g = this.graphics;
            var w = this.size.width;
            var h = this.size.height;
            var fillAlpha = state.dragging ? 0.5 : state.hover ? 0.32 : 0.18;
            var fill = g.newBrush(g.BrushType.SOLID_COLOR, [0.4, 0.62, 1.0, fillAlpha]);
            var pen = g.newPen(g.PenType.SOLID_COLOR, [0.4, 0.62, 1.0, 1.0], 1.0);
            g.newPath();
            g.rectPath(0.5, 0.5, w - 1, h - 1);
            g.fillPath(fill);
            g.strokePath(pen);
            var txt = String(state.value);
            var font = ScriptUI.newFont("dialog", "REGULAR", 12);
            var dim = g.measureString(txt, font);
            g.drawString(txt, pen, (w - dim.width) / 2, (h - dim.height) / 2);
        };
        field.addEventListener("mousedown", function (e) {
            if (e.button !== 0) return;
            e.preventDefault();
            if (e.detail >= 2) {
                enterEdit();
                return;
            }
            state.dragging = true;
            state.x0 = e.clientX;
            state.v0 = state.value;
        });
        field.addEventListener("mousemove", function (e) {
            if (!state.dragging) return;
            var k = state.perPixel * (e.shiftKey ? 10 : 1);
            var v = clamp(state.v0 + (e.clientX - state.x0) * k);
            if (v !== state.value) {
                state.value = v;
                if (onChange) onChange(state.value);
            }
        });
        field.addEventListener("mouseup", function (e) {
            if (e.button === 0) state.dragging = false;
        });
        field.addEventListener("mouseover", function () {
            state.hover = true;
        });
        field.addEventListener("mouseout", function () {
            state.hover = false;
        });
        // The text field used while editing. It stays hidden until a double-click.
        var edit = parent.add("edittext", undefined, "", { name: name + "_edit" });
        edit.preferredSize = [width, height];
        edit.visible = false;
        edit.helpTip = "Type a value, then press Enter or click away.";
        edit.onChange = commitEdit;
        return {
            get: function () {
                return state.value;
            },
            set: function (v) {
                state.value = clamp(v);
            }
        };
    }

    // A label and a drag field on one row.
    function dragRow(parent, label, name, value, min, max, perPixel, onChange) {
        var row = parent.add("group");
        row.orientation = "row";
        row.alignChildren = ["left", "center"];
        var lbl = row.add("statictext", undefined, label);
        lbl.preferredSize.width = LABEL_WIDTH;
        return dragField(row, name, value, min, max, perPixel, 56, 22, onChange);
    }

    // Grid size: a preview grid with the columns field on top and the rows field on the
    // right side.
    var PREVIEW_W = 100;
    var PREVIEW_H = 100;

    var sizeRow = ui.add("group");
    sizeRow.orientation = "row";
    sizeRow.alignChildren = ["center", "center"];
    sizeRow.spacing = 10;

    var gridCol = sizeRow.add("group");
    gridCol.orientation = "column";
    gridCol.alignChildren = ["center", "top"];
    gridCol.spacing = 4;

    var colsRow = gridCol.add("group");
    colsRow.orientation = "row";
    colsRow.alignChildren = ["left", "center"];
    colsRow.spacing = 4;
    colsRow.add("statictext", undefined, "Columns:");
    var colsField = dragField(colsRow, "cols", 3, 1, 20, 0.125, 44, 22);

    var preview = gridCol.add("group", undefined, undefined, { name: "preview" });
    preview.preferredSize = [PREVIEW_W, PREVIEW_H];

    var rowsCol = sizeRow.add("group");
    rowsCol.orientation = "column";
    rowsCol.alignChildren = ["left", "top"];
    rowsCol.spacing = 4;
    rowsCol.add("statictext", undefined, "Rows:");
    var rowsField = dragField(rowsCol, "rows", 2, 0, 20, 0.125, 44, 22);
    rowsCol.add("statictext", undefined, "(0 = auto)");

    var gapField = dragRow(ui, "Gap (px):", "gap", 20, 0, 1000, 0.5);

    // Size buttons: one is active at a time (0 Fit, 1 Stretched, 2 Original, 3 Custom).
    // Original is the default.
    var sizeState = { mode: 2, hover: -1 };

    function modeButton(parent, index, label, width) {
        var b = parent.add("group", undefined, undefined, { name: "size_" + label.toLowerCase() });
        b.preferredSize = [width, 24];
        b.helpTip = "Size: " + label;
        b.onDraw = function () {
            var g = this.graphics;
            var w = this.size.width;
            var h = this.size.height;
            var active = sizeState.mode === index;
            var alpha = active ? 0.85 : sizeState.hover === index ? 0.32 : 0.18;
            var brush = g.newBrush(g.BrushType.SOLID_COLOR, [0.4, 0.62, 1.0, alpha]);
            var line = g.newPen(g.PenType.SOLID_COLOR, [0.4, 0.62, 1.0, 1.0], 1.0);
            var textPen = g.newPen(
                g.PenType.SOLID_COLOR,
                active ? [1, 1, 1, 1] : [0.4, 0.62, 1.0, 1.0],
                1.0
            );
            g.newPath();
            g.rectPath(0.5, 0.5, w - 1, h - 1);
            g.fillPath(brush);
            g.strokePath(line);
            var font = ScriptUI.newFont("dialog", "REGULAR", 12);
            var dim = g.measureString(label, font);
            g.drawString(label, textPen, (w - dim.width) / 2, (h - dim.height) / 2);
        };
        b.addEventListener("click", function () {
            if (sizeState.mode !== index) {
                sizeState.mode = index;
                updateCustomFields();
            }
        });
        b.addEventListener("mouseover", function () {
            sizeState.hover = index;
        });
        b.addEventListener("mouseout", function () {
            if (sizeState.hover === index) sizeState.hover = -1;
        });
    }

    var fitRow = ui.add("group");
    fitRow.orientation = "row";
    fitRow.alignChildren = ["left", "center"];
    fitRow.spacing = 4;
    var fitLabel = fitRow.add("statictext", undefined, "Size:");
    fitLabel.preferredSize.width = LABEL_WIDTH;
    modeButton(fitRow, 0, "Fit", 46);
    modeButton(fitRow, 1, "Stretched", 74);
    modeButton(fitRow, 2, "Original", 68);
    modeButton(fitRow, 3, "Custom", 64);

    var customGroup = ui.add("group", undefined, undefined, { name: "custom" });
    customGroup.orientation = "column";
    customGroup.alignChildren = ["fill", "top"];
    customGroup.spacing = 6;

    // Aspect ratio lock for the Custom W and H fields. It starts locked at the default
    // 256 × 256 (ratio 1:1). While locked, a change to one field sets the other field to keep
    // the W:H ratio that was there when you pressed Lock ratio.
    var lockState = { on: true, hover: false, ratio: 1 };
    var customWField;
    var customHField;
    function onCustomWChange(v) {
        if (lockState.on) customHField.set(Math.round(v / lockState.ratio));
    }
    function onCustomHChange(v) {
        if (lockState.on) customWField.set(Math.round(v * lockState.ratio));
    }
    customWField = dragRow(
        customGroup,
        "Custom W (px):",
        "customW",
        256,
        1,
        8192,
        1,
        onCustomWChange
    );
    customHField = dragRow(
        customGroup,
        "Custom H (px):",
        "customH",
        256,
        1,
        8192,
        1,
        onCustomHChange
    );

    var lockRow = customGroup.add("group");
    lockRow.orientation = "row";
    lockRow.alignChildren = ["left", "center"];
    var lockLabel = lockRow.add("statictext", undefined, "Aspect:");
    lockLabel.preferredSize.width = LABEL_WIDTH;
    var lockButton = lockRow.add("group", undefined, undefined, { name: "lockRatio" });
    lockButton.preferredSize = [96, 24];
    lockButton.helpTip =
        "Keep the Custom W to H ratio when you change one of the two fields. Press again to unlock.";
    lockButton.onDraw = function () {
        var g = this.graphics;
        var w = this.size.width;
        var h = this.size.height;
        var active = lockState.on;
        var alpha = active ? 0.85 : lockState.hover ? 0.32 : 0.18;
        var brush = g.newBrush(g.BrushType.SOLID_COLOR, [0.4, 0.62, 1.0, alpha]);
        var line = g.newPen(g.PenType.SOLID_COLOR, [0.4, 0.62, 1.0, 1.0], 1.0);
        var textPen = g.newPen(
            g.PenType.SOLID_COLOR,
            active ? [1, 1, 1, 1] : [0.4, 0.62, 1.0, 1.0],
            1.0
        );
        g.newPath();
        g.rectPath(0.5, 0.5, w - 1, h - 1);
        g.fillPath(brush);
        g.strokePath(line);
        var txt = active ? "Locked" : "Lock ratio";
        var font = ScriptUI.newFont("dialog", "REGULAR", 12);
        var dim = g.measureString(txt, font);
        g.drawString(txt, textPen, (w - dim.width) / 2, (h - dim.height) / 2);
    };
    lockButton.addEventListener("click", function () {
        lockState.on = !lockState.on;
        if (lockState.on) lockState.ratio = customWField.get() / customHField.get();
    });
    lockButton.addEventListener("mouseover", function () {
        lockState.hover = true;
    });
    lockButton.addEventListener("mouseout", function () {
        lockState.hover = false;
    });

    // The custom width and height rows show only when Size is "Custom".
    function updateCustomFields() {
        var isCustom = sizeState.mode === 3;
        if (customGroup.visible !== isCustom) {
            customGroup.visible = isCustom;
            if (ui.layout) ui.layout.layout(true);
        }
    }
    updateCustomFields();

    var applyButton = ui.add("button", undefined, "Arrange in Grid", { name: "apply" });

    // Status area at the bottom: fixed size, so a longer message never changes the panel
    // width. It shows one short line on a coloured background: blue for hints, green for
    // success, amber for warnings and red for errors. The height fits one line of text.
    var STATUS_W = 420;
    var STATUS_H = 22;
    var STATUS_MAX_CHARS = 60;
    var STATUS_STYLES = {
        info: {
            bg: [0.4, 0.62, 1.0, 0.18],
            border: [0.4, 0.62, 1.0, 0.8],
            text: [0.4, 0.62, 1.0, 1.0]
        },
        success: {
            bg: [0.16, 0.52, 0.3, 0.9],
            border: [0.25, 0.75, 0.45, 1.0],
            text: [1, 1, 1, 1]
        },
        warning: {
            bg: [0.8, 0.58, 0.1, 0.92],
            border: [1.0, 0.8, 0.3, 1.0],
            text: [0.12, 0.08, 0, 1]
        },
        error: {
            bg: [0.68, 0.18, 0.18, 0.94],
            border: [1.0, 0.45, 0.45, 1.0],
            text: [1, 1, 1, 1]
        }
    };
    var statusState = { level: "info", text: "Select clips, then press Arrange in Grid." };
    var status = ui.add("group", undefined, undefined, { name: "status" });
    status.preferredSize = [STATUS_W, STATUS_H];
    status.onDraw = function () {
        var g = this.graphics;
        var w = this.size.width;
        var h = this.size.height;
        var style = STATUS_STYLES[statusState.level] || STATUS_STYLES.info;
        var brush = g.newBrush(g.BrushType.SOLID_COLOR, style.bg);
        var linePen = g.newPen(g.PenType.SOLID_COLOR, style.border, 1.0);
        var textPen = g.newPen(g.PenType.SOLID_COLOR, style.text, 1.0);
        g.newPath();
        g.rectPath(0.5, 0.5, w - 1, h - 1);
        g.fillPath(brush);
        g.strokePath(linePen);
        // One line, vertically centred in the box.
        var font = ScriptUI.newFont("dialog", "REGULAR", 12);
        var dim = g.measureString(statusState.text, font);
        g.drawString(statusState.text, textPen, 8, (h - dim.height) / 2);
    };

    function clipText(s, max) {
        s = String(s);
        return s.length > max ? s.substring(0, max - 3) + "..." : s;
    }

    function setStatus(level, parts) {
        statusState.level = level;
        var text = "";
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            text += (text ? " " : "") + parts[i];
        }
        statusState.text = clipText(text, STATUS_MAX_CHARS);
    }

    // Cell counts for the preview: columns 1 to 12, rows 1 to 10. Rows 0 (auto) shows the
    // rows that the current selection needs, or 2 when nothing is selected.
    function previewCounts() {
        var c = Math.max(1, Math.min(12, colsField.get()));
        var r = rowsField.get();
        if (r === 0) {
            r = 2;
            try {
                var comp = app.project.activeItem;
                if (comp instanceof CompItem && comp.selectedLayers.length > 0) {
                    r = Math.max(1, Math.ceil(comp.selectedLayers.length / c));
                }
            } catch (e) {}
        }
        r = Math.max(1, Math.min(10, r));
        return [c, r];
    }

    // Paint the preview: square cells centred in the square preview, one for each column
    // and row. Every cell is the largest square that lets all columns and rows fit.
    function drawPreview() {
        var counts = previewCounts();
        var cols = counts[0];
        var rows = counts[1];
        var g = this.graphics;
        var gap = 5;
        var w = this.size.width;
        var h = this.size.height;
        var cell = Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows);
        var gridW = cols * cell + gap * (cols - 1);
        var gridH = rows * cell + gap * (rows - 1);
        var x0 = (w - gridW) / 2;
        var y0 = (h - gridH) / 2;
        var pen = g.newPen(g.PenType.SOLID_COLOR, [0.4, 0.62, 1.0, 1.0], 1.2);
        var brush = g.newBrush(g.BrushType.SOLID_COLOR, [0.4, 0.62, 1.0, 0.35]);
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                g.newPath();
                g.rectPath(x0 + c * (cell + gap), y0 + r * (cell + gap), cell, cell);
                g.fillPath(brush);
                g.strokePath(pen);
            }
        }
    }
    preview.onDraw = drawPreview;

    function arrange() {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) {
            setStatus("error", ["Open a composition first."]);
            return;
        }
        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            setStatus("warning", ["Select the clips to arrange first."]);
            return;
        }

        var cols = colsField.get();
        var rowsIn = rowsField.get();
        var gap = gapField.get();

        // 0 = Fit, 1 = Stretched, 2 = Original, 3 = Custom.
        var mode = sizeState.mode;
        var customW = 0;
        var customH = 0;
        if (mode === 3) {
            customW = customWField.get();
            customH = customHField.get();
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
            setStatus("error", ["Only cameras, lights or nulls selected. Select clips."]);
            return;
        }

        // Fill the grid in timeline order: the topmost selected layer goes in the first cell.
        layers.sort(function (a, b) {
            return a.index - b.index;
        });

        var t = comp.time;
        var noSize = [];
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
                noSize.push(layer.name);
                continue;
            }
            items.push({ layer: layer, rect: b });
        }
        if (items.length === 0) {
            setStatus("error", ["The selected layers have no size to arrange."]);
            return;
        }

        var rows = rowsIn === 0 ? Math.ceil(items.length / cols) : rowsIn;
        if (rowsIn === 0 && rows > 20) {
            setStatus("error", [
                items.length +
                    " layers need " +
                    rows +
                    " rows at " +
                    cols +
                    " column(s); max is 20."
            ]);
            return;
        }
        if (cols * rows < items.length) {
            setStatus("error", [
                items.length +
                    " layers do not fit in " +
                    cols +
                    " × " +
                    rows +
                    " cells. Raise Rows."
            ]);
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
            setStatus("error", ["The gap is too large for this grid. Lower Gap."]);
            return;
        }

        // The grid spans this area; its top-left corner puts it at the centre of the comp.
        var gridW = cols * cw + gap * (cols - 1);
        var gridH = rows * ch + gap * (rows - 1);
        var x0 = (W - gridW) / 2;
        var y0 = (H - gridH) / 2;

        var placed = 0;
        var keyframed = [];
        var failed = [];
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
                // Keyframed transform properties cannot be set without changing the animation.
                if (tr.anchorPoint.numKeys > 0 || tr.position.numKeys > 0 || tr.scale.numKeys > 0) {
                    keyframed.push(ly.name);
                    continue;
                }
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
                failed.push(ly.name);
            }
        }
        app.endUndoGroup();

        var modeNames = ["Fit", "Stretched", "Original", "Custom"];
        var sizeText = mode === 3 ? "Custom " + customW + "×" + customH : modeNames[mode];
        var line1 =
            "Placed " +
            placed +
            "/" +
            items.length +
            ": " +
            cols +
            " × " +
            rows +
            ", gap " +
            gap +
            ", " +
            sizeText +
            ".";
        var notes = [];
        if (gridW > W + 0.001 || gridH > H + 0.001) notes.push("Grid larger than comp.");
        if (skipped > 0) notes.push("Skipped " + skipped + " non-video.");
        if (noSize.length > 0) notes.push("No size: " + noSize.join(", ") + ".");
        if (keyframed.length > 0) notes.push("Keyframed, skipped: " + keyframed.join(", ") + ".");
        if (failed.length > 0) notes.push("Could not place: " + failed.join(", ") + ".");
        var level;
        var parts;
        if (placed === 0) {
            level = "error";
            parts = ["No layers placed."].concat(notes);
        } else if (notes.length > 0) {
            level = "warning";
            parts = [line1].concat(notes);
        } else {
            level = "success";
            parts = [line1];
        }
        setStatus(level, parts);
    }

    applyButton.onClick = arrange;

    if (ui instanceof Window) {
        ui.center();
        ui.show();
    } else {
        ui.layout.layout(true);
    }
})(this);
