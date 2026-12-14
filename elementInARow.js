// elementInARow.js
// Tool: click, enter "Sand, Mud, Sand, Mud, Left" (or shorthand like "(<>)3, Up").
// A spawner pixel is placed, and next tick it becomes the row going in the given direction.
// If you leave the direction off, it defaults to Up.
// It stops at the first occupied cell or edge, overwrites nothing, and reports what's left.
// The leftover is saved to localStorage and used as the default text for the next prompt.

var rowSpawnerBusy = false;
var ROW_STORAGE_KEY = "elementInARow_last";
var ROW_DEFAULT = "Sand, Mud, Sand, Mud, Left";

var rowDirs = {
  up: [0, -1], u: [0, -1],
  down: [0, 1], d: [0, 1],
  left: [-1, 0], l: [-1, 0],
  right: [1, 0], r: [1, 0],
};

// Maps any direction input to its full name for display/saving
var rowDirNames = {
  up: "up", u: "up",
  down: "down", d: "down",
  left: "left", l: "left",
  right: "right", r: "right",
};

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

function rowLoadLast() {
  try { return localStorage.getItem(ROW_STORAGE_KEY) || ROW_DEFAULT; }
  catch (e) { return ROW_DEFAULT; }
}

function rowSaveLast(text) {
  try { localStorage.setItem(ROW_STORAGE_KEY, text); } catch (e) {}
}

// Saves whatever didn't get placed as the next prompt's default and reports it
function rowReportLeftover(leftover, dirName) {
  if (leftover.length) {
    rowSaveLast(leftover.join(", ") + ", " + dirName);
    logMessage("Row spawner: stopped. Left: " + leftover.join(", "));
  } else {
    logMessage("Row spawner: placed everything");
  }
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
    delete pixel.rowData;

    // Spawner's own spot becomes the first element
    changePixel(pixel, data.elements[0]);

    // The rest go outward, stopping at the first blocked cell
    var placed = 1;
    for (var i = 1; i < data.elements.length; i++) {
      var x = sx + dx * i;
      var y = sy + dy * i;
      if (!isEmpty(x, y)) break; // occupied or out of bounds: stop
      createPixel(data.elements[i], x, y);
      placed++;
    }

    rowReportLeftover(data.elements.slice(placed), data.dirName);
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
    "Enter elements separated by commas, ending with a direction (Up, Down, Left, Right).\nNo direction = Up.\nShorthand: < > H C O, (..)N repeats.\nExample: Sand, Mud, Sand, Mud, Left",
    rowLoadLast()
  );

  // The prompt can swallow the mouseup, so reset manually
  mouseIsDown = false;
  rowSpawnerBusy = false;

  if (text === null || text.trim() === "") return;

  var parts = text.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
  if (!parts.length) return;

  // Direction (last item). If it isn't one, default to Up and keep it as an element.
  var lastToken = parts.pop();
  var dirName = "up";
  var dir = rowDirs[lastToken.toLowerCase()];
  if (dir) {
    dirName = rowDirNames[lastToken.toLowerCase()];
  } else {
    dir = rowDirs.up;
    parts.push(lastToken); // it was an element, put it back (original case kept)
  }

  // Expand shorthand with gcte. Only tokens made purely of shorthand characters
  // go through it, so plain names like "Rock" aren't mangled by its letter replacements.
  var expanded = [];
  parts.forEach(function (token) {
    if (/^[<>HCO()\d\s]+$/i.test(token)) {
      gcte(token).split(",").forEach(function (s) {
        s = s.trim();
        if (s) expanded.push(s);
      });
    } else {
      expanded.push(token);
    }
  });

  // Resolve every element first; place nothing if any fail
  var list = [];
  var missing = [];
  var corrected = [];
  for (var i = 0; i < expanded.length; i++) {
    var input = expanded[i].toLowerCase().replace(/ /g, "_");
    var el = mostSimilarElement(input);
    if (!el) {
      missing.push(expanded[i]);
    } else {
      if (el !== input) corrected.push(expanded[i] + " → " + el);
      list.push(el);
    }
  }

  if (missing.length) {
    logMessage("Row spawner: couldn't find element" + (missing.length > 1 ? "s" : "") + ": " + missing.join(", ") + ". Nothing was placed.");
    return;
  }
  if (!list.length) {
    logMessage("Row spawner: no elements");
    return;
  }
  if (corrected.length) {
    logMessage("Row spawner: corrected " + corrected.join(", "));
  }

  // Never override: if the click spot is taken, nothing is placed and everything is "left"
  if (!isEmpty(x, y)) {
    rowReportLeftover(list, dirName);
    return;
  }

  createPixel("row_spawner", x, y);
  var sp = pixelMap[x] && pixelMap[x][y]; // createPixel doesn't return the pixel
  if (!sp) {
    logMessage("Row spawner: failed to create spawner");
    return;
  }
  sp.rowData = { elements: list, dx: dir[0], dy: dir[1], dirName: dirName };
});

document.addEventListener("mouseup", function (event) {
  if (event.button === 0) rowSpawnerBusy = false;
});
