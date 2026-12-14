//100 percent clauded sorry
// row_spawner.js
// Tool: click, enter "Sand, Mud, Sand, Mud, Left" -> a spawner pixel is placed,
// and next tick it becomes that row of elements going in the given direction.

var rowSpawnerBusy = false;
var rowSpawnerLast = "Sand, Mud, Sand, Mud, Left";

var rowDirs = {
  up: [0, -1], u: [0, -1],
  down: [0, 1], d: [0, 1],
  left: [-1, 0], l: [-1, 0],
  right: [1, 0], r: [1, 0],
};

// Turn "Wet Sand" / "wet_sand" / display name into a real element key
function rowResolveElement(name) {
  var key = name.trim().toLowerCase().replace(/\s+/g, "_");
  if (elements[key]) return key;
  for (var k in elements) {
    if ((elements[k].name || "").toLowerCase() === name.trim().toLowerCase()) return k;
  }
  return null;
}

// The pixel that expands into the row
elements.row_spawner = {
  name: "row spawner",
  color: "#ff00ff",
  category: "special",
  excludeRandom: true,
  hidden: true,
  state: "solid",
  tick: function (pixel) {
    var data = pixel.rowData;
    if (!data || !data.elements || !data.elements.length) {
      deletePixel(pixel.x, pixel.y);
      return;
    }
    var dx = data.dx, dy = data.dy;
    var sx = pixel.x, sy = pixel.y;

    // Spawner's own spot becomes the first element
    changePixel(pixel, data.elements[0]);

    // The rest go outward in the chosen direction
    for (var i = 1; i < data.elements.length; i++) {
      var x = sx + dx * i;
      var y = sy + dy * i;
      if (!isEmpty(x, y)) continue; // skips occupied or out-of-bounds spots
      createPixel(data.elements[i], x, y);
    }
  },
};

// The tool you select
elements.row_spawner_tool = {
  name: "row spawner",
  color: ["#ff00ff", "#00ffff"],
  tool: function (pixel) {},
  category: "tools",
  excludeRandom: true,
};

document.addEventListener("mousedown", function (event) {
  if (event.button !== 0) return;
  if (currentElement !== "row_spawner_tool" || rowSpawnerBusy) return;
  if (event.target && event.target.tagName !== "CANVAS") return;

  rowSpawnerBusy = true;
  var x = mousePos.x, y = mousePos.y;

  var text = window.prompt(
    "Enter elements separated by commas, ending with a direction (Up, Down, Left, Right).\nExample: Sand, Mud, Sand, Mud, Left",
    rowSpawnerLast
  );

  // The prompt can swallow the mouseup, so reset manually
  mouseIsDown = false;

  if (text === null || text.trim() === "") { return; }
  rowSpawnerLast = text;

  var parts = text.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  var dirName = parts.pop().toLowerCase();
  var dir = rowDirs[dirName];
  if (!dir) {
    logMessage("Row spawner: last item must be Up, Down, Left or Right");
    return;
  }

  var list = [];
  for (var i = 0; i < parts.length; i++) {
    var el = rowResolveElement(parts[i]);
    if (el) list.push(el);
    else logMessage("Row spawner: unknown element '" + parts[i] + "' (skipped)");
  }
  if (!list.length) { logMessage("Row spawner: no valid elements"); return; }

  if (!isEmpty(x, y)) {
    if (pixelMap[x] && pixelMap[x][y]) deletePixel(x, y);
  }
  if (!isEmpty(x, y)) { logMessage("Row spawner: can't place there"); return; }

  var sp = createPixel("row_spawner", x, y);
  sp.rowData = { elements: list, dx: dir[0], dy: dir[1] };
  logMessage("Row of " + list.length + " going " + dirName);
});

document.addEventListener("mouseup", function (event) {
  if (event.button === 0) rowSpawnerBusy = false;
});
