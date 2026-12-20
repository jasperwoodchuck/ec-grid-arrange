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
    ui.margins = 12;
    ui.spacing = 10;

    var LABEL_WIDTH = 88;
    // Neutral shades for the parts drawn over EffectCraft's native controls.
    var TEXT = [0.95, 0.95, 0.95, 1];
    var MUTED = [0.72, 0.72, 0.72, 1];
    var FIELD = [0, 0, 0, 0.28];
    var HIGHLIGHT = [1, 1, 1, 0.12];
    var font = ScriptUI.newFont("dialog", "REGULAR", 12);

    function fillRect(g, x, y, w, h, color) {
        g.newPath();
        g.rectPath(x, y, w, h);
        g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, color));
    }

    function centeredText(control, label, color, labelWidth) {
        var g = control.graphics;
        var dim = g.measureString(label, font);
        var pen = g.newPen(g.PenType.SOLID_COLOR, color, 1);
        var x = Math.round((control.size.width - (labelWidth || dim.width)) / 2);
        var y = Math.round((control.size.height - dim.height) / 2);
        g.drawString(label, pen, x, y, font);
    }

    // An unchanged editor may lose focus without sending a change event.
    var activeEdit = null;
    function finishEditing() {
        if (activeEdit) activeEdit.onChange();
    }
    ui.addEventListener("mousedown", function (e) {
        if (e.target !== activeEdit) finishEditing();
    }, true);
    ui.onDeactivate = finishEditing;

    // A number field that changes when you drag it left or right, or when you double-click
    // it and type a value. Drag right to increase, drag left to decrease, hold Shift for
    // 10x steps. `perPixel` is the change per pixel of drag. `onChange(v)` runs when the
    // value changes. Returns an object with get() and set(v).
    function dragField(parent, name, value, min, max, perPixel, width, height, onChange) {
        var supportsAuto = name === "cols" || name === "rows";
        var state = {
            value: value,
            auto: false,
            autoOnPress: false,
            moved: false,
            min: min,
            max: max,
            perPixel: perPixel,
            dragging: false,
            x0: 0,
            y0: 0,
            v0: 0,
            hover: false
        };
        var field = parent.add("group", undefined, undefined, { name: name });
        field.preferredSize = [width, height];
        field.helpTip =
            "Drag left or right to change. Double-click to type a value. Hold Shift for 10x steps.";
        if (supportsAuto) field.helpTip = "Click to toggle Auto. " + field.helpTip;
        function toggleAuto() {
            resetAction();
            state.auto = !state.auto;
        }
        function displayValue() {
            return state.auto ? "Auto" : String(state.value);
        }
        function clamp(v) {
            v = Math.round(v);
            if (v < state.min) v = state.min;
            if (v > state.max) v = state.max;
            return v;
        }
        function enterEdit() {
            finishEditing();
            state.dragging = false;
            state.hover = false;
            edit.text = displayValue();
            field.visible = false;
            edit.visible = true;
            activeEdit = edit;
            if (ui.layout) ui.layout.layout(true);
            edit.active = true;
        }
        // Enter or click away: keep the typed number (rounded and clamped), then swap back.
        function commitEdit() {
            if (activeEdit !== edit) return;
            activeEdit = null;
            resetAction();
            var s = String(edit.text).replace(/^\s+|\s+$/g, "");
            var v = parseFloat(s);
            if (supportsAuto && (s.toLowerCase() === "auto" || v === 0)) {
                state.auto = true;
            } else if (s !== "" && isFinite(v)) {
                state.auto = false;
                var nv = clamp(v);
                if (nv !== state.value) {
                    state.value = nv;
                    if (onChange) onChange(state.value);
                }
            }
            edit.active = false;
            edit.visible = false;
            field.visible = true;
            if (ui.layout) ui.layout.layout(true);
        }
        field.onDraw = function () {
            var active = state.dragging || state.hover;
            fillRect(this.graphics, 0, 0, this.size.width, this.size.height, active ? HIGHLIGHT : FIELD);
            centeredText(this, displayValue(), TEXT);
        };
        field.addEventListener("mousedown", function (e) {
            if (e.button !== 0) return;
            e.preventDefault();
            if (e.detail >= 2) {
                // Undo the first click of a double-click before opening the editor.
                if (supportsAuto && !state.moved) state.auto = state.autoOnPress;
                enterEdit();
                return;
            }
            state.dragging = true;
            state.autoOnPress = state.auto;
            state.moved = false;
            state.x0 = e.clientX;
            state.y0 = e.clientY;
            state.v0 = state.value;
        });
        field.addEventListener("mousemove", function (e) {
            if (!state.dragging) return;
            if (Math.abs(e.clientX - state.x0) >= 4 || Math.abs(e.clientY - state.y0) >= 4) {
                state.moved = true;
            }
            var k = state.perPixel * (e.shiftKey ? 10 : 1);
            var v = clamp(state.v0 + (e.clientX - state.x0) * k);
            if (v !== state.value) {
                resetAction();
                state.moved = true;
                state.auto = false;
                state.value = v;
                if (onChange) onChange(state.value);
            }
        });
        field.addEventListener("mouseup", function (e) {
            if (e.button !== 0 || !state.dragging) return;
            state.dragging = false;
            if (supportsAuto && !state.moved) toggleAuto();
        });
        field.addEventListener("mouseover", function () {
            state.hover = true;
        });
        field.addEventListener("mouseout", function () {
            state.hover = false;
        });
        var edit = parent.add("edittext", undefined, "", { name: name + "_edit" });
        edit.preferredSize = [width, height];
        edit.visible = false;
        edit.helpTip = "Type a value, then press Enter or click away.";
        edit.onChange = commitEdit;
        edit.onDeactivate = commitEdit;
        edit.addEventListener("blur", commitEdit);
        return {
            get: function () {
                return state.auto ? 0 : state.value;
            },
            set: function (v) {
                state.auto = supportsAuto && v === 0;
                if (!state.auto) state.value = clamp(v);
            },
            toggleAuto: supportsAuto ? toggleAuto : null
        };
    }

    // A label and a drag field on one row.
    function dragRow(parent, label, name, value, min, max, perPixel, onChange) {
        var row = parent.add("group");
        row.orientation = "row";
        row.alignChildren = ["left", "center"];
        row.spacing = 8;
        var lbl = row.add("statictext", undefined, label);
        lbl.preferredSize.width = LABEL_WIDTH;
        var field = dragField(row, name, value, min, max, perPixel, 64, 28, onChange);
        if (field.toggleAuto) {
            lbl.helpTip = "Click to toggle Auto.";
            lbl.addEventListener("click", field.toggleAuto);
        }
        return field;
    }

    var sizeRow = ui.add("group");
    sizeRow.orientation = "row";
    sizeRow.alignChildren = ["left", "center"];
    sizeRow.spacing = 16;

    var preview = sizeRow.add("group", undefined, undefined, { name: "preview" });
    preview.preferredSize = [144, 128];

    var settings = sizeRow.add("group");
    settings.orientation = "column";
    settings.alignChildren = ["fill", "top"];
    settings.spacing = 7;
    var colsField = dragRow(settings, "Columns", "cols", 3, 1, 20, 0.125);
    var rowsField = dragRow(settings, "Rows", "rows", 2, 1, 20, 0.125);
    settings.add("statictext", undefined, "Click a count for Auto");
    var gapField = dragRow(settings, "Gap (px)", "gap", 20, 0, 1000, 0.5);

    // Size buttons: one is active at a time (0 Fit, 1 Stretched, 2 Original, 3 Custom).
    // Original is the default.
    var sizeState = { mode: 2 };

    var modeNames = ["Fit", "Stretched", "Original", "Custom"];

    function drawSizeIcon(control, index, color) {
        var g = control.graphics;
        var x = Math.round(control.size.width / 2);
        var y = Math.round(control.size.height / 2);
        var pen = g.newPen(g.PenType.SOLID_COLOR, color, 2);

        if (index === 0 || index === 1) {
            // Fit encloses a landscape tile. Stretched expands to all four corners.
            for (var dx = -1; dx <= 1; dx += 2) {
                for (var dy = -1; dy <= 1; dy += 2) {
                    g.newPath();
                    g.moveTo(x + dx * 5, y + dy * 8);
                    g.lineTo(x + dx * 11, y + dy * 8);
                    g.lineTo(x + dx * 11, y + dy * 3);
                    g.strokePath(pen);
                    if (index === 1) {
                        g.newPath();
                        g.moveTo(x + dx * 2, y + dy);
                        g.lineTo(x + dx * 11, y + dy * 8);
                        g.strokePath(pen);
                    }
                }
            }
            if (index === 0) fillRect(g, x - 7, y - 4, 14, 8, color);
        } else if (index === 2) {
            // Original image.
            g.newPath();
            g.rectPath(x - 10, y - 8, 20, 16);
            g.strokePath(pen);
            g.newPath();
            g.moveTo(x - 10, y + 5);
            g.lineTo(x - 4, y - 1);
            g.lineTo(x, y + 3);
            g.lineTo(x + 3, y);
            g.lineTo(x + 10, y + 7);
            g.strokePath(pen);
            g.newPath();
            g.ellipsePath(x + 2, y - 6, 4, 4);
            g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, color));
        } else {
            // Custom dimensions.
            for (var i = -1; i <= 1; i++) {
                var row = y + i * 7;
                fillRect(g, x - 10, row - 1, 20, 2, color);
                fillRect(g, x + (i === 0 ? 3 : -6), row - 3, 3, 6, color);
            }
        }
    }

    function modeButton(parent, index, hint) {
        var label = modeNames[index];
        var b = parent.add("button", undefined, "", { name: "size_" + label.toLowerCase() });
        b.preferredSize = [50, 50];
        b.helpTip = label + " — " + hint;
        b.onDraw = function () {
            var active = sizeState.mode === index;
            this.graphics.drawOSControl();
            drawSizeIcon(this, index, active ? TEXT : MUTED);
            if (active) fillRect(this.graphics, 12, this.size.height - 6, this.size.width - 24, 2, TEXT);
        };
        b.onClick = function () {
            if (sizeState.mode !== index) {
                resetAction();
                sizeState.mode = index;
                updateCustomFields();
            }
        };
    }

    var sizeControls = ui.add("group");
    sizeControls.orientation = "row";
    sizeControls.alignChildren = ["left", "center"];
    sizeControls.spacing = 8;
    var sizeLabel = sizeControls.add("statictext", undefined, "Clip size");
    sizeLabel.preferredSize.width = LABEL_WIDTH;
    var fitRow = sizeControls.add("group");
    fitRow.orientation = "row";
    fitRow.spacing = 8;
    modeButton(fitRow, 0, "Fit the grid inside the composition and preserve clip proportions.");
    modeButton(fitRow, 1, "Stretch each clip to fill its cell.");
    modeButton(fitRow, 2, "Keep clips at their original size.");
    modeButton(fitRow, 3, "Set the cell width and height in pixels.");

    var customGroup = ui.add("group", undefined, undefined, { name: "custom" });
    customGroup.orientation = "row";
    customGroup.alignChildren = ["left", "center"];
    customGroup.spacing = 4;
    var dimensions = customGroup.add("group");
    dimensions.orientation = "column";
    dimensions.alignChildren = ["left", "top"];
    dimensions.spacing = 6;

    // Locking captures the current width-to-height ratio.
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
        dimensions,
        "Width (px)",
        "customW",
        256,
        1,
        8192,
        1,
        onCustomWChange
    );
    customHField = dragRow(
        dimensions,
        "Height (px)",
        "customH",
        256,
        1,
        8192,
        1,
        onCustomHChange
    );

    var lockButton = customGroup.add("group", undefined, undefined, { name: "lockRatio" });
    lockButton.preferredSize = [46, 62];
    function updateLockTip() {
        lockButton.helpTip = lockState.on
            ? "Unlock aspect ratio to edit width and height independently."
            : "Lock the current width-to-height ratio.";
    }
    updateLockTip();
    lockButton.onDraw = function () {
        var g = this.graphics;
        var y = Math.round(this.size.height / 2);
        var locked = lockState.on;
        var bg = locked || lockState.hover ? HIGHLIGHT : FIELD;
        var color = locked || lockState.hover ? TEXT : MUTED;

        // A bracket joins the centres of the two fields to one shared toggle.
        var line = locked || lockState.hover ? MUTED : HIGHLIGHT;
        fillRect(g, 0, y - 18, 8, 2, line);
        fillRect(g, 0, y + 16, 8, 2, line);
        fillRect(g, 6, y - 16, 2, 32, line);
        fillRect(g, 8, y - 1, 6, 2, line);
        fillRect(g, 14, y - 16, 32, 32, bg);
        if (lockState.hover) fillRect(g, 14, y + 14, 32, 2, TEXT);

        // Draw the shackle, body and keyhole without relying on an icon font.
        g.newPath();
        g.moveTo(25, y);
        g.lineTo(25, y - 5);
        g.lineTo(26.5, y - 8);
        g.lineTo(30, y - 9);
        g.lineTo(33.5, y - 8);
        g.lineTo(35, y - 5);
        if (locked) g.lineTo(35, y);
        g.strokePath(g.newPen(g.PenType.SOLID_COLOR, color, 2));
        fillRect(g, 22, y - 1, 16, 11, color);
        fillRect(g, 28, y + 2, 4, 3, FIELD);
        fillRect(g, 29, y + 5, 2, 2, FIELD);
    };
    lockButton.addEventListener("click", function () {
        resetAction();
        lockState.on = !lockState.on;
        if (lockState.on) lockState.ratio = customWField.get() / customHField.get();
        updateLockTip();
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

    var applyLabel = "Arrange in Grid";
    var applyButton = ui.add("button", undefined, applyLabel, { name: "apply" });
    applyButton.preferredSize = [320, 34];
    var statusLabels = { success: "Done", warning: "Warning", error: "Error" };
    var statusColors = { warning: [1, 0.77, 0.32, 1], error: [1, 0.48, 0.46, 1] };
    var statusText = "";

    function resetAction() {
        applyButton.text = applyLabel;
        applyButton.onDraw = null;
        applyButton.helpTip = "Arrange the selected clips in a grid.";
    }
    resetAction();

    // EffectCraft's measureString assumes a fixed character width. Use Inter Regular
    // advances at 12 px for printable ASCII (starting at space) in button messages.
    var messageWidths = [
        3.38, 3.45, 5.59, 7.6, 7.7, 11.78, 7.73, 3.6, 4.38, 4.38, 6.01, 7.94,
        3.46, 5.52, 3.46, 4.32, 7.57, 4.88, 7.32, 7.41, 7.75, 7.12, 7.44, 6.79,
        7.42, 7.44, 3.46, 3.62, 7.94, 7.94, 7.94, 6.13, 11.59, 8.28, 7.85, 8.77,
        8.66, 7.21, 7.08, 8.95, 8.92, 3.22, 6.85, 8.06, 6.79, 10.84, 9.04, 9.18,
        7.66, 9.18, 7.72, 7.7, 7.75, 8.93, 8.28, 11.82, 8.19, 8.14, 7.55, 4.38,
        4.32, 4.38, 5.65, 5.47, 3.87, 6.74, 7.35, 6.86, 7.35, 7.0, 4.44, 7.36,
        7.1, 2.91, 2.91, 6.59, 2.91, 10.51, 7.09, 7.2, 7.35, 7.35, 4.52, 6.33,
        3.93, 7.1, 6.74, 9.82, 6.55, 6.74, 6.63, 5.12, 3.99, 5.12, 7.94
    ];

    messageWidths["·".charCodeAt(0) - 32] = 3.46;
    messageWidths["×".charCodeAt(0) - 32] = 7.94;

    function drawMessage(button, message, color) {
        var limit = button.size.width - 20;
        var dots = 3 * messageWidths[".".charCodeAt(0) - 32];
        var width = 0;
        var end = 0;
        var shortWidth = 0;
        for (var i = 0; i < message.length; i++) {
            var code = message.codePointAt(i);
            if (code > 65535) i++;
            width += messageWidths[code - 32] || 12;
            if (width > limit) {
                button.helpTip = message;
                centeredText(button, message.slice(0, end) + "...", color, shortWidth + dots);
                return;
            }
            if (width + dots <= limit) {
                end = i + 1;
                shortWidth = width;
            }
        }
        button.helpTip = "";
        centeredText(button, message, color, width);
    }

    function setStatus(level, parts) {
        statusText = statusLabels[level] + " · " + parts.join(" ");
        resetAction();
        applyButton.helpTip = level === "success" ? statusText : "";
        if (level === "success") return;

        // Keep the native button and its click handler. Draw only the replacement label.
        applyButton.text = "";
        applyButton.onDraw = function () {
            this.graphics.drawOSControl();
            drawMessage(this, statusText, statusColors[level]);
        };
    }

    // Zero means Auto. With both axes automatic, prefer a near-square grid.
    function gridCounts(count) {
        var cols = colsField.get();
        var rows = rowsField.get();
        if (!count) return [cols || 3, rows || 2];
        if (!cols) cols = rows ? Math.ceil(count / rows) : Math.ceil(Math.sqrt(count));
        if (!rows) rows = Math.ceil(count / cols);
        return [cols, rows];
    }

    function previewCounts() {
        if (colsField.get() && rowsField.get()) return gridCounts(0);
        var comp = app.project.activeItem;
        var count = 0;
        if (comp instanceof CompItem) {
            var selected = comp.selectedLayers;
            var t = comp.time;
            for (var i = 0; i < selected.length; i++) {
                var layer = selected[i];
                if (!isVideoLayer(layer)) continue;
                // Only measure painted bounds when the layer has no frame size.
                if ((layer.width > 0 && layer.height > 0) || layerBounds(layer, t)) count++;
            }
        }
        return gridCounts(count);
    }

    // Paint the preview: square cells centred in the preview, one for each column
    // and row. Reduce spacing in dense grids to keep cells legible.
    function drawPreview() {
        var counts = previewCounts();
        var cols = Math.min(20, counts[0]);
        var rows = Math.min(20, counts[1]);
        var g = this.graphics;
        var gap = Math.max(cols, rows) > 10 ? 2 : 4;
        var w = this.size.width;
        var h = this.size.height;
        var cell = Math.floor(Math.min(
            (w - 20 - gap * (cols - 1)) / cols,
            (h - 20 - gap * (rows - 1)) / rows
        ));
        if (cell < 1) return;
        var gridW = cols * cell + gap * (cols - 1);
        var gridH = rows * cell + gap * (rows - 1);
        var x0 = (w - gridW) / 2;
        var y0 = (h - gridH) / 2;
        var brush = g.newBrush(g.BrushType.SOLID_COLOR, MUTED);
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                g.newPath();
                g.rectPath(x0 + c * (cell + gap), y0 + r * (cell + gap), cell, cell);
                g.fillPath(brush);
            }
        }
    }
    preview.onDraw = drawPreview;

    function isVideoLayer(layer) {
        if (!layer.hasVideo) return false;
        var matchName = "";
        try {
            matchName = String(layer.matchName || "");
        } catch {}
        return !/Camera|Light|Null/.test(matchName);
    }

    // Prefer painted bounds for text and shapes, falling back to the source frame.
    function layerBounds(layer, t) {
        try {
            var rect = layer.sourceRectAtTime(t, false);
            if (rect && rect.width > 0 && rect.height > 0) return rect;
        } catch {}
        if (layer.width > 0 && layer.height > 0) {
            return { left: 0, top: 0, width: layer.width, height: layer.height };
        }
        return null;
    }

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
            if (!isVideoLayer(l)) {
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
            var b = layerBounds(layer, t);
            if (!b) {
                noSize.push(layer.name);
                continue;
            }
            items.push({ layer: layer, rect: b });
        }
        if (items.length === 0) {
            setStatus("error", ["The selected layers have no size to arrange."]);
            return;
        }

        var counts = gridCounts(items.length);
        var cols = counts[0];
        var rows = counts[1];
        if (items.length > 400) {
            setStatus("error", ["Grid limit is 400 clips. Select fewer clips."]);
            return;
        }
        if (cols > 20 || rows > 20) {
            setStatus("error", [
                cols > 20
                    ? "More than 20 columns needed. Increase Rows or set it to Auto."
                    : "More than 20 rows needed. Increase Columns or set it to Auto."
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
                    " cells. Try Auto."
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
            } catch {
                failed.push(ly.name);
            }
        }
        app.endUndoGroup();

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
            parts = notes.concat([line1]);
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
