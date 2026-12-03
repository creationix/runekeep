// Level editor: paint tiles on the same canvas the game uses, test-play
// instantly, and have the solver prove the level can be won.
import { W, H, parseLevel, createState, validateLevel } from './sim.js';
import { sprites } from './sprites.js';

export const TOOLS = [
  [' ', 'Erase'], ['#', 'Stone'], ['=', 'Ledge'], ['H', 'Ladder'], ['|', 'Rope'], ['~', 'Cracked'], ['^', 'Spikes'], ['F', 'Flame'],
  ['@', 'Start'], ['K', 'Key'], ['D', 'Door'], ['$', 'Gem'],
  ['b', 'Bolt'], ['f', 'Frost'], ['e', 'Feather'], ['w', 'Ward'],
  ['g', 'Ghoul'], ['s', 'Bat ↔'], ['S', 'Bat ↕'], ['1', 'Portal A'], ['2', 'Portal B'], ['3', 'Portal C'],
];
/** How many of each there can be: one start, key and door, and two of each portal. */
const LIMIT = { '@': 1, K: 1, D: 1, 1: 2, 2: 2, 3: 2 };

export function blankLevel(w = W, h = H) {
  const map = [];
  for (let y = 0; y < h; y++) map.push(y === 0 || y === h - 1 ? '#'.repeat(w) : '#' + ' '.repeat(w - 2) + '#');
  const put = (x, y, ch) => { map[y] = map[y].slice(0, x) + ch + map[y].slice(x + 1); };
  put(2, h - 2, '@'); put(W / 2, h - 2, 'K'); put(W - 3, h - 2, 'D');
  return { id: 'custom-' + Date.now().toString(36), name: 'My chamber', theme: 0, map };
}

function toolIcon(ch) {
  const S = sprites(), c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const img = {
    '=': S.ledge, H: S.ladder, '|': S.rope, '~': S.crumble, '^': S.spikes, F: S.flame[0], '@': S.wizard[0].r, K: S.key, D: S.door, $: S.gem,
    b: S.scroll.bolt, f: S.scroll.frost, e: S.scroll.feather, w: S.scroll.ward, g: S.ghoul[0].r, s: S.bat[0], S: S.bat[1], 1: S.portal[1], 2: S.portal[2], 3: S.portal[3],
  }[ch];
  if (ch === '#') { g.fillStyle = '#2e2c9b'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#706deb'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 8, 16, 1); g.fillStyle = '#1c1b63'; g.fillRect(7, 0, 1, 8); g.fillRect(3, 8, 1, 8); g.fillRect(0, 7, 16, 1); }
  else if (ch === ' ') { g.strokeStyle = '#c46c71'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 4); g.lineTo(12, 12); g.moveTo(12, 4); g.lineTo(4, 12); g.stroke(); }
  else if (img) g.drawImage(img, 0, ch === 's' || ch === 'S' ? 3 : 0);
  if (ch === 'S') { g.fillStyle = '#edf171'; g.fillRect(14, 2, 1, 12); }
  return c;
}

export class Editor {
  constructor({ renderer, canvas, palette, onChange }) {
    this.renderer = renderer; this.canvas = canvas; this.onChange = onChange;
    this.def = null; this.state = null; this.tool = '#'; this.cursor = null; this.active = false;
    for (const [ch, label] of TOOLS) {
      const b = document.createElement('button');
      b.className = 'tool'; b.type = 'button'; b.dataset.ch = ch; b.setAttribute('aria-pressed', ch === this.tool);
      b.append(toolIcon(ch), label);
      b.addEventListener('click', () => { this.tool = ch; palette.querySelectorAll('.tool').forEach((t) => t.setAttribute('aria-pressed', t === b)); });
      palette.append(b);
    }
    // One finger or the left button paints (the right erases); two fingers, the middle button,
    // the wheel or the arrow keys move the view; a pinch or Ctrl+wheel zooms; Ctrl+Z undoes.
    const pts = new Map();
    let stroke = null;
    const view = (e) => { const r = canvas.getBoundingClientRect(), R = this.renderer; return [(e.clientX - r.left) / r.width * R.viewW, (e.clientY - r.top) / r.height * R.viewH]; };
    const tile = (e) => { const [x, y] = view(e); return { tx: Math.floor((this.cam[0] + x / this.zoom) / 16), ty: Math.floor((this.cam[1] + y / this.zoom) / 16) }; };
    const pan = (dx, dy) => { this.cam = [this.cam[0] - dx / this.zoom, this.cam[1] - dy / this.zoom]; };
    const zoomAt = ([x, y], f) => {
      const z = this.zoom; this.zoom = Math.max(this.minZoom(), Math.min(4, z * f));
      pan(x * (1 - this.zoom / z), y * (1 - this.zoom / z));
    };
    const two = () => { const [a, b] = [...pts.values()].map(view); return [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.hypot(a[0] - b[0], a[1] - b[1]) || 1]; };
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      canvas.setPointerCapture(e.pointerId); e.preventDefault();
      pts.set(e.pointerId, e);
      if (pts.size > 1 && stroke) { this.def.map = stroke; this.rebuild(); this.onChange?.(); }   // a pinch, not a stroke: take back its first tile
      stroke = null;
      if (pts.size > 1 || e.button === 1) return;
      stroke = [...this.def.map]; this.paintTool = e.button === 2 ? ' ' : this.tool;
      this.paint(tile(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      this.cursor = tile(e);
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      if (pts.size > 1) {
        const [m0, d0] = two(); pts.set(e.pointerId, e);
        const [m1, d1] = two(); zoomAt(m0, d1 / d0); pan(m1[0] - m0[0], m1[1] - m0[1]);
      } else if (stroke) this.paint(this.cursor);
      else { const [a, b] = [view(prev), view(e)]; pan(b[0] - a[0], b[1] - a[1]); }
      pts.set(e.pointerId, e);
    });
    const end = (e) => {
      if (stroke && stroke.join() !== this.def.map.join()) this.undos = [...this.undos.slice(-49), stroke];
      pts.delete(e.pointerId); stroke = null;
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => { if (!pts.size) this.cursor = null; });
    canvas.addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    canvas.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      const d = e.deltaMode ? 16 : 1;
      if (e.ctrlKey) zoomAt(view(e), Math.exp(-e.deltaY * d / 100)); else pan(-e.deltaX * d, -e.deltaY * d);
    }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!this.active || e.target.closest?.('input, select, textarea')) return;
      const step = { ArrowLeft: [64, 0], ArrowRight: [-64, 0], ArrowUp: [0, 64], ArrowDown: [0, -64] }[e.key];
      if (step) pan(...step);
      else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) this.undo();
      else return;
      e.preventDefault();
    });
  }
  open(def) {
    this.def = def; this.undos = []; this.zoom = 1; this.rebuild();
    const R = this.renderer, st = this.state.level.start;
    this.cam = [st.tx * 16 - R.viewW / 3, st.ty * 16 - R.viewH / 2];
  }
  rebuild() {
    const level = parseLevel(this.def);
    this.state = createState(level);
    this.renderer.setLevel(level);
  }
  /** Changes the map and saves it, keeping what was there before for undo. */
  setMap(map) { this.undos = [...this.undos.slice(-49), this.def.map]; this.def.map = map; this.rebuild(); this.onChange?.(); }
  undo() { if (this.undos.length) { this.def.map = this.undos.pop(); this.rebuild(); this.onChange?.(); } }
  paint({ tx, ty }) {
    const map = this.def.map, ch = this.paintTool;
    if (map[ty]?.[tx] === undefined || map[ty][tx] === ch) return;
    const set = (x, y, c) => { map[y] = map[y].slice(0, x) + c + map[y].slice(x + 1); };
    const found = [];      // placing one more than the limit takes away the oldest
    map.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === ch) found.push([x, y]); });
    found.slice(0, found.length + 1 - (LIMIT[ch] ?? Infinity)).forEach(([x, y]) => set(x, y, ' '));
    set(tx, ty, ch);
    this.rebuild();
    this.onChange?.();
  }
  /** Grows or shrinks the level from its bottom-right corner; walls along an edge move with that edge. */
  resize(w, h) {
    const m = this.def.map, ow = m[0].length, oh = m.length;
    const wall = [m.every((r) => r[0] === '#'), m.every((r) => r[ow - 1] === '#'), !/[^#]/.test(m[0]), !/[^#]/.test(m[oh - 1])];
    const at = (x, y) => (wall[0] && !x) || (wall[1] && x === w - 1) || (wall[2] && !y) || (wall[3] && y === h - 1) ? '#'
      : (wall[1] && x >= ow - 1) || (wall[3] && y >= oh - 1) ? ' ' : m[y]?.[x] ?? ' ';
    this.setMap(Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => at(x, y)).join('')));
  }
  clear() { this.setMap(blankLevel(this.def.map[0].length, this.def.map.length).map); }
  problems() { return validateLevel(this.def); }
  /** Zoomed all the way out, the whole level is in view. */
  minZoom() { const R = this.renderer, L = this.state.level; return Math.min(1, R.viewW / L.w / 16, R.viewH / L.h / 16); }
  /** Keeps the view on the level (centred when it all fits), then draws it with a grid. */
  draw() {
    if (!this.state) return;
    const R = this.renderer, L = this.state.level, view = [R.viewW, R.viewH], room = [L.w * 16, L.h * 16];
    this.zoom = Math.max(this.minZoom(), Math.min(4, this.zoom));
    this.cam = this.cam.map((c, i) => { const v = view[i] / this.zoom; return room[i] <= v ? (room[i] - v) / 2 : Math.max(0, Math.min(room[i] - v, c)); });
    R.draw(this.state, { grid: true, cursor: this.cursor, cam: this.cam, zoom: this.zoom });
  }
}
