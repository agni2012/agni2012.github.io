// izvinyi boh, ya ispolzaval Claude shtobI eta zdelaT.
function gcte(s) {
	function parse(str) {
		let out = "";
		let i = 0;

		while (i < str.length) {
			let c = str[i++];

			if (c === "(") {
				let start = i;
				let depth = 1;

				while (i < str.length && depth) {
					if (str[i] === "(") depth++;
					if (str[i] === ")") depth--;
					i++;
				}

				c = parse(str.slice(start, i - 1));
			}

			let n = "";
			while (i < str.length && /\d/.test(str[i])) {
				n += str[i++];
			}

			out += c.repeat(n ? Number(n) : 1);
		}

		return out;
	}

	return parse(s).replace(/[<>HCO]/gi, c => ({
		"<": "Gravel, Sand,",
		">": "Dust, Dirt,",
		"H": "sawdust,",
		"C": "rock,",
		"O": "mulch,"
	})[c.toUpperCase()]);
}
// elementInARow.js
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
    delete pixel.rowData;

    // Spawner's own spot becomes the first element
    changePixel(pixel, data.elements[0]);

    // The rest go outward in the chosen direction
    for (var i = 1; i < data.elements.length; i++) {
      var x = sx + dx * i;
      var y = sy + dy * i;
      if (!isEmpty(x, y)) continue; // skip occupied / out-of-bounds cells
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
  rowSpawnerBusy = false;

  if (text === null || text.trim() === "") return;
  rowSpawnerLast = text;

  var parts = text.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  if (parts.length < 2) {
    logMessage("Row spawner: need at least one element and a direction");
    return;
  }

  // Direction
  var dirName = parts.pop().toLowerCase();
  var dir = rowDirs[dirName];
  if (!dir) {
    logMessage("Row spawner: last item must be Up, Down, Left or Right (got '" + dirName + "')");
    return;
  }

  // Resolve every element first; place nothing if any fail
  var list = [];
  var missing = [];
  var corrected = [];
  for (var i = 0; i < parts.length; i++) {
    var input = parts[i].toLowerCase().replace(/ /g, "_");
    var el = mostSimilarElement(input);
    if (!el) {
      missing.push(parts[i]);
    } else {
      if (el !== input) corrected.push(parts[i] + " → " + el);
      list.push(el);
    }
  }

  if (missing.length) {
    logMessage("Row spawner: couldn't find element" + (missing.length > 1 ? "s" : "") + ": " + missing.join(", ") + ". Nothing was placed.");
    return;
  }
  if (corrected.length) {
    logMessage("Row spawner: corrected " + corrected.join(", "));
  }

  // Clear the click spot if needed, then place the spawner
  if (!isEmpty(x, y, true) && pixelMap[x] && pixelMap[x][y]) deletePixel(x, y);
  if (!isEmpty(x, y)) {
    logMessage("Row spawner: can't place there");
    return;
  }

  createPixel("row_spawner", x, y);
  var sp = pixelMap[x] && pixelMap[x][y]; // createPixel doesn't return the pixel
  if (!sp) {
    logMessage("Row spawner: failed to create spawner");
    return;
  }
  sp.rowData = { elements: list, dx: dir[0], dy: dir[1] };
  logMessage("Row of " + list.length + " going " + dirName);
});

document.addEventListener("mouseup", function (event) {
  if (event.button === 0) rowSpawnerBusy = false;
});
