// Mind Sweeper board logic. Works in the browser and in node (for tests).
//
// Every cell shows a number. A safe cell shows the true count of mines in its
// 8 neighbours. What a mine shows depends on the rule:
//   "lie"    - a number near the true count that is NOT the true count
//   "random" - a random number near the true count (it can be true by chance)
//   "truth"  - the true count
// The generator keeps a board only when exactly one mine layout, with the
// given mine total, fits all the numbers under the rule.

(function (root) {
  "use strict";

  function makeNeighbours(w, h) {
    const nb = [];
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = (i / w) | 0, list = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) list.push(ny * w + nx);
        }
      nb.push(list);
    }
    return nb;
  }

  function randomBoard(w, h, m, nb, rand, rule) {
    const n = w * h;
    const order = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const mines = new Uint8Array(n);
    for (let k = 0; k < m; k++) mines[order[k]] = 1;
    const shown = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      let t = 0;
      for (const k of nb[i]) t += mines[k];
      if (!mines[i] || rule === "truth") { shown[i] = t; continue; }
      // A number close to the truth, so it looks believable.
      const lo = Math.max(0, t - 2), hi = Math.min(nb[i].length, t + 2);
      let v;
      do v = lo + Math.floor(rand() * (hi - lo + 1));
      while (rule === "lie" && v === t);
      shown[i] = v;
    }
    return { mines, shown };
  }

  // Counts mine layouts that fit `shown` with `m` mines under `rule`, stopping
  // at `limit`. Returns `limit` when the search budget runs out (treated as
  // "not unique").
  function countSolutions(w, h, m, nb, shown, limit, rule, budget) {
    const n = w * h;
    // A mine's check runs once its whole neighbourhood has a value.
    const checksAt = Array.from({ length: n }, () => []);
    for (let j = 0; j < n; j++) checksAt[Math.max(j, ...nb[j])].push(j);
    const near = nb.map((l, i) => l.concat([i]));

    const a = new Int8Array(n).fill(-1); // -1 unknown, 0 safe, 1 mine
    let placed = 0, found = 0, nodes = budget || 300000;

    function ok(i) {
      if (placed > m || placed + (n - 1 - i) < m) return false;
      for (const j of near[i]) {
        if (a[j] !== 0) continue; // safe cells tell the truth
        let have = 0, open = 0;
        for (const k of nb[j]) { if (a[k] === 1) have++; else if (a[k] < 0) open++; }
        if (have > shown[j] || have + open < shown[j]) return false;
      }
      if (rule === "random") return true; // a mine's number says nothing
      for (const j of checksAt[i]) {
        if (a[j] !== 1) continue;
        let c = 0;
        for (const k of nb[j]) c += a[k];
        if ((c === shown[j]) === (rule === "lie")) return false;
      }
      return true;
    }

    function search(i) {
      if (i === n) { if (placed === m) found++; return; }
      for (let v = 0; v <= 1; v++) {
        if (found >= limit || nodes <= 0) return;
        nodes--;
        a[i] = v; placed += v;
        if (ok(i)) search(i + 1);
        placed -= v;
      }
      a[i] = -1;
    }

    search(0);
    return nodes <= 0 ? limit : found;
  }

  // Makes random boards until one has a unique solution. Returns null on failure.
  function generate(w, h, m, rule, rand, maxTries) {
    rule = rule || "lie";
    rand = rand || Math.random;
    const nb = makeNeighbours(w, h);
    for (let t = 1; t <= (maxTries || 500); t++) {
      const b = randomBoard(w, h, m, nb, rand, rule);
      if (countSolutions(w, h, m, nb, b.shown, 2, rule) === 1)
        return { w, h, m, rule, nb, mines: b.mines, shown: b.shown, tries: t };
    }
    return null;
  }

  const api = { generate, countSolutions, makeNeighbours };
  if (typeof module !== "undefined") module.exports = api;
  else root.Puzzle = api;
})(this);
