// Plugin Template.jsx — EffectCraft ScriptUI panel template (MIT OR Apache-2.0).
//
// What it does: sets the opacity of the selected layers to the slider value.
// Copy this file, rename it, and replace the example action with your own.
//
// Install: File ▸ Scripts ▸ Install ScriptUI Panel… (or copy this file into
//   Scripts/ScriptUI Panels/ in the settings folder).
// Then open it with Window ▸ Plugin Template.jsx. It docks as a tab.
// Run from File ▸ Scripts instead, and the same file opens as a floating palette.
//
// Keep the code in ES5 (var, function) like ExtendScript: no let, const or arrow functions.
(function myPanel(thisObj) {
  // ---------------------------------------------------------------- settings
  // Panel-wide names. Change TITLE to your panel name.
  var TITLE = "Plugin Template";
  var SECTION = TITLE; // app.settings section; kept in script_settings.json

  // Read a value saved with saveSetting. Returns fallback when it is missing or bad.
  function loadSetting(key, fallback) {
    if (!app.settings.haveSetting(SECTION, key)) return fallback;
    var value;
    try {
      value = JSON.parse(app.settings.getSetting(SECTION, key));
    } catch (e) {
      return fallback;
    }
    if (value === null || typeof value !== typeof fallback) return fallback;
    return value;
  }

  // Save a JSON value with app.settings. It is kept between sessions.
  function saveSetting(key, value) {
    app.settings.saveSetting(SECTION, key, JSON.stringify(value));
  }

  // ----------------------------------------------------------------- helpers
  // The active composition, or null with a message in the status line.
  function activeComp() {
    var c = app.project.activeItem;
    if (!(c instanceof CompItem)) {
      status.text = "Open a composition first.";
      return null;
    }
    return c;
  }

  // The selected layers of a composition, or null with a message in the status line.
  function selectedLayers(c) {
    var layers = c.selectedLayers;
    if (layers.length === 0) status.text = "Select some layers first.";
    return layers.length === 0 ? null : layers;
  }

  // ---------------------------------------------------------------- the panel
  // Docked as a tab, we build into the panel we are given (`this`).
  // Run as a script, we make a floating palette window.
  var ui = thisObj instanceof Panel
    ? thisObj
    : new Window("palette", TITLE, undefined, { resizeable: true });
  ui.orientation = "column";
  ui.alignChildren = ["fill", "top"];
  ui.spacing = 6;

  // --------------------------------------------------------------- controls
  // Every control can have a name. Automation tools and scripts find it as
  // scriptui.<window>.<name>. Pick short, stable names.
  var opacityRow = ui.add("group");
  opacityRow.orientation = "row";
  opacityRow.add("statictext", undefined, "Opacity:");
  var opacity = opacityRow.add("slider", undefined, 100, 0, 100, { name: "opacity" });
  opacity.preferredSize.width = 120;
  var opacityValue = opacityRow.add("statictext", undefined, "100%");
  opacityValue.characters = 5;

  var applyBtn = ui.add("button", undefined, "Apply to Selection", { name: "apply" });

  // Status line: the user reads results here. Keep messages short.
  var status = ui.add("statictext", undefined, "Select layers, then click Apply.");
  status.characters = 36;

  // --------------------------------------------------------------- behaviour
  // Restore the saved slider value when the panel opens.
  opacity.value = loadSetting("opacity", 100);
  opacityValue.text = Math.round(opacity.value) + "%";

  // onChanging runs while the user drags the slider. Only update the label here.
  opacity.onChanging = function () {
    opacityValue.text = Math.round(opacity.value) + "%";
  };

  // onChange runs when the drag ends. Save the value for next time.
  opacity.onChange = function () {
    saveSetting("opacity", Math.round(opacity.value));
  };

  // The panel's action. Every edit goes in one undo group, closed in finally.
  applyBtn.onClick = function () {
    var c = activeComp();
    if (!c) return;
    var layers = selectedLayers(c);
    if (!layers) return;
    var value = Math.round(opacity.value);
    app.beginUndoGroup("Set Opacity");
    try {
      for (var i = 0; i < layers.length; i++) {
        var prop = layers[i].transform.opacity;
        // Do not overwrite an animated property. Change keyframes instead.
        if (prop.numKeys === 0) prop.setValue(value);
      }
    } finally {
      app.endUndoGroup();
    }
    status.text = "Opacity " + value + "% on " + layers.length + " layer(s).";
  };

  // ---------------------------------------------------------------- show it
  if (ui instanceof Window) {
    ui.center();
    ui.show();
  } else {
    ui.layout.layout(true);
  }
})(this);

// --------------------------------------------------------------- more controls
// Other ScriptUI controls you can add with ui.add(...):
//
//   var box = ui.add("checkbox", undefined, "Only selected", { name: "onlySelected" });
//   box.value = loadSetting("only", true);
//   box.onClick = function () { saveSetting("only", box.value); };
//
//   var drop = ui.add("dropdownlist", undefined, ["Linear", "Bezier"], { name: "ease" });
//   drop.selection = loadSetting("ease", 0);
//   drop.onChange = function () { saveSetting("ease", drop.selection.index); };
//
//   var text = ui.add("edittext", undefined, "Layer", { name: "name" });
//   text.characters = 12;
//   text.text = loadSetting("name", "Layer");
//   text.onChange = function () { saveSetting("name", text.text); };
//
//   var panel = ui.add("panel", undefined, "Options");   // a framed group
//   panel.orientation = "column";
//   panel.add("statictext", undefined, "Text inside a panel");
//
// Use ui.add("group") for a plain row or column of controls.
// A group with orientation = "row" lines its children up left to right.
//
// Keep the UI build at the top and the action in onClick / onChange handlers.
// Test the panel with the automation ids scriptui.<window>.<name> to click
// and set controls like a user.
