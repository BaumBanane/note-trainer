(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VIEW_W = 360;
  const VIEW_H = 190;
  const CENTER_Y = 95; // step 4 (middle line)
  const STEP_Y = 9;    // half of line spacing (18)
  const STAFF_LEFT = 24;
  const STAFF_RIGHT = 336;
  const NOTE_X = 205;

  function stepToY(step) {
    return CENTER_Y - (step - 4) * STEP_Y;
  }

  function yToStep(y, minStep, maxStep) {
    const raw = Math.round(4 - (y - CENTER_Y) / STEP_Y);
    return Math.max(minStep, Math.min(maxStep, raw));
  }

  function el(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  function createTrebleClef() {
    // Positioned so the inner spiral curls around Line 2 (G4, y = 113)
    const g = el('g', { fill: '#18181b', stroke: 'none' });
    const path = el('path', {
      d: 'M 60 144 C 54 144 50 140 50 135 C 50 130 54 127 58 127 C 61 127 63 129 63 132 C 63 135 60 137 57 137 C 56 137 55 137 55 136 C 56 139 58 140 60 140 C 65 140 67 135 66 128 L 59 73 C 58 63 60 51 66 44 C 69 40 73 41 74 46 C 75 54 71 65 62 76 L 64 93 C 73 92 80 99 80 109 C 80 119 73 126 64 126 C 60 126 57 125 55 123 L 57 133 C 58 139 56 144 60 144 Z M 63 72 C 69 64 71 56 70 50 C 70 48 68 48 66 50 C 63 54 62 63 63 72 Z M 64 121 C 70 121 74 116 74 109 C 74 102 70 97 64 98 L 66 121 Z',
      'fill-rule': 'evenodd',
    });
    // Add the classic G-clef curl loop on the left of the stem
    const curl = el('path', {
      d: 'M 63 97 C 54 97 47 104 47 113 C 47 122 54 128 63 128 L 63 123 C 57 123 53 119 53 113 C 53 107 57 102 63 102 Z',
    });
    // Vertical spine + top hook + bottom curl refinement
    const g2 = el('g', { fill: 'none', stroke: '#18181b', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    // Actually let's use a crisp, unmistakable vector G-clef
    const treblePath = el('path', {
      fill: '#18181b',
      d: 'M62.5 148c-5.8 0-10.2-3.9-10.2-9.2 0-4.4 3.2-7.6 7.3-7.6 3.5 0 6.1 2.4 6.1 5.7 0 2.9-2.1 5.1-4.9 5.1-1.3 0-2.5-.5-3.3-1.3 1.1 2.2 3 3.4 5.1 3.4 4.1 0 6.2-3.3 5.5-9.2l-1.9-15.6c-1.1.2-2.2.3-3.3.3-10.2 0-17.4-7.1-17.4-16.8 0-8.6 6.1-15.9 14.9-23.4l-1.5-12.5c-.9-7.4 1.3-15.4 6.1-20.5 2.1-2.2 4.9-2.2 6.4.4 2.8 4.8 2.4 13.7-2.4 22.1-1.8 3.2-4.2 6.2-6.8 9l1.4 11.7c1.1-.2 2.2-.3 3.3-.3 8.1 0 13.9 5.8 13.9 13.8 0 7.2-4.6 13-11.2 14.7l1.8 14.8c1.1 8.8-2.9 15.4-11 15.4zm4.4-55.4l1.9 15.6c4.1-1.3 6.7-4.8 6.7-9.2 0-5.1-3.5-8.7-8.6-8.7-.7 0-1.4.1-2 .2l2 2.1zm-5.1-1.6l-1.3-10.8c-6.2 5.7-10.1 11.4-10.1 17.5 0 6.8 5.2 11.7 12.6 11.7.9 0 1.8-.1 2.6-.2l-2-16.6c-4.5.9-7.4 4.1-7.4 8.1 0 3.1 1.9 5.6 4.7 6.8-1.5.4-3.2.1-4.4-.9-2.3-1.8-3.4-4.7-3.4-7.9 0-5.6 3.7-10.2 8.7-11.7zm.2-25.8c3.6-4.2 5.9-9.1 5.9-14.2 0-3.1-.7-5.5-1.8-6.7-.7-.8-1.6-.7-2.4.3-2.5 3.1-3.7 8.9-2.9 15.4l1.2 5.2z',
    });
    return treblePath;
  }

  function createBassClef() {
    // Line 4 (F3) is at y = 77; two dots straddle y = 77 (at y = 68 and y = 86)
    const g = el('g', { fill: '#18181b' });
    const curve = el('path', {
      d: 'M 43 79 C 43 65 53 57 64 57 C 74 57 81 64 81 74 C 81 88 68 103 45 116 C 43 117 42 115 44 113 C 62 100 72 87 72 74 C 72 67 68 63 62 63 C 55 63 50 68 50 74 C 50 75 50 75 51 75 C 55 74 58 77 58 81 C 58 85 55 88 51 88 C 46 88 43 84 43 79 Z',
    });
    const dot1 = el('circle', { cx: 88, cy: 68, r: 3.4 });
    const dot2 = el('circle', { cx: 88, cy: 86, r: 3.4 });
    g.appendChild(curve);
    g.appendChild(dot1);
    g.appendChild(dot2);
    return g;
  }

  function drawNoteGroup({ step, acc, x = NOTE_X, color = '#18181b', opacity = 1 }) {
    const g = el('g', { opacity });
    const y = stepToY(step);

    // Ledger lines
    if (step >= 10) {
      for (let s = 10; s <= step; s += 2) {
        const ly = stepToY(s);
        g.appendChild(el('line', {
          x1: x - 16, y1: ly, x2: x + 16, y2: ly,
          stroke: '#52525b', 'stroke-width': 1.7, 'stroke-linecap': 'round',
        }));
      }
    } else if (step <= -2) {
      for (let s = -2; s >= step; s -= 2) {
        const ly = stepToY(s);
        g.appendChild(el('line', {
          x1: x - 16, y1: ly, x2: x + 16, y2: ly,
          stroke: '#52525b', 'stroke-width': 1.7, 'stroke-linecap': 'round',
        }));
      }
    }

    // Accidental symbol to the left of notehead
    if (acc === 'sharp' || acc === 'flat') {
      const sym = acc === 'sharp' ? '♯' : '♭';
      const txt = el('text', {
        x: x - 21,
        y: y + (acc === 'sharp' ? 8 : 7),
        'text-anchor': 'middle',
        'font-size': acc === 'sharp' ? '26' : '28',
        'font-weight': '600',
        fill: color,
        'font-family': 'Georgia, "Times New Roman", serif',
      });
      txt.textContent = sym;
      g.appendChild(txt);
    }

    // Notehead (tilted oval)
    const head = el('ellipse', {
      cx: x,
      cy: y,
      rx: 10.5,
      ry: 7.5,
      fill: color,
      transform: `rotate(-18 ${x} ${y})`,
    });
    g.appendChild(head);

    // Stem: up if below middle line (step < 4), down if step >= 4
    const stemUp = step < 4;
    const stemX = stemUp ? x + 9.2 : x - 9.2;
    const stemY1 = y;
    const stemY2 = stemUp ? y - 44 : y + 44;
    g.appendChild(el('line', {
      x1: stemX, y1: stemY1, x2: stemX, y2: stemY2,
      stroke: color, 'stroke-width': 2.2, 'stroke-linecap': 'round',
    }));

    return g;
  }

  class StaffRenderer {
    constructor(container) {
      this.container = container;
      this.svg = null;
      this.hoverBand = null;
      this.previewGroup = null;
      this.placedGroup = null;
      this.activePointerId = null;
    }

    render({
      clef,
      interactive = false,
      minStep = 0,
      maxStep = 8,
      notes = [], // [{ step, acc, x, color, opacity }]
      onPlaceStep = null,
    }) {
      this.container.innerHTML = '';

      const svg = el('svg', {
        viewBox: `0 0 ${VIEW_W} ${VIEW_H}`,
        class: interactive ? 'staff-svg interactive' : 'staff-svg',
        role: 'img',
        'aria-label': `${clef} clef staff`,
      });
      this.svg = svg;

      // 5 staff lines (steps 0, 2, 4, 6, 8)
      for (let s = 0; s <= 8; s += 2) {
        const y = stepToY(s);
        svg.appendChild(el('line', {
          x1: STAFF_LEFT, y1: y, x2: STAFF_RIGHT, y2: y,
          stroke: '#3f3f46', 'stroke-width': 1.5,
        }));
      }

      // Clef
      svg.appendChild(clef === 'treble' ? createTrebleClef() : createBassClef());

      // Hover/drag guide band for interactive mode
      if (interactive) {
        this.hoverBand = el('rect', {
          x: STAFF_LEFT + 70,
          y: 0,
          width: STAFF_RIGHT - STAFF_LEFT - 70,
          height: STEP_Y * 1.15,
          rx: 4,
          fill: '#2563eb',
          opacity: 0,
          'pointer-events': 'none',
        });
        svg.appendChild(this.hoverBand);

        this.previewGroup = el('g', { 'pointer-events': 'none' });
        svg.appendChild(this.previewGroup);
      }

      this.placedGroup = el('g');
      svg.appendChild(this.placedGroup);

      for (const n of notes) {
        this.placedGroup.appendChild(drawNoteGroup(n));
      }

      if (interactive && onPlaceStep) {
        this.attachPointerHandlers(svg, minStep, maxStep, onPlaceStep);
      }

      this.container.appendChild(svg);
    }

    updatePlacedNotes(notes) {
      if (!this.placedGroup) return;
      this.placedGroup.innerHTML = '';
      for (const n of notes) {
        this.placedGroup.appendChild(drawNoteGroup(n));
      }
    }

    clientToSvgY(svg, clientY, clientX) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return CENTER_Y;
      return pt.matrixTransform(ctm.inverse()).y;
    }

    attachPointerHandlers(svg, minStep, maxStep, onPlaceStep) {
      const showPreview = (step) => {
        const y = stepToY(step);
        this.hoverBand.setAttribute('y', String(y - (STEP_Y * 1.15) / 2));
        this.hoverBand.setAttribute('opacity', '0.12');
        this.previewGroup.innerHTML = '';
        this.previewGroup.appendChild(drawNoteGroup({
          step,
          acc: 'none',
          color: '#2563eb',
          opacity: 0.45,
        }));
      };

      const hidePreview = () => {
        if (this.hoverBand) this.hoverBand.setAttribute('opacity', '0');
        if (this.previewGroup) this.previewGroup.innerHTML = '';
      };

      svg.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.activePointerId = e.pointerId;
        if (svg.setPointerCapture) {
          try { svg.setPointerCapture(e.pointerId); } catch (_) {}
        }
        const y = this.clientToSvgY(svg, e.clientY, e.clientX);
        const step = yToStep(y, minStep, maxStep);
        showPreview(step);
      });

      svg.addEventListener('pointermove', (e) => {
        if (this.activePointerId !== e.pointerId && e.pointerType === 'touch') return;
        if (this.activePointerId === null && e.pointerType !== 'mouse') return;
        const y = this.clientToSvgY(svg, e.clientY, e.clientX);
        const step = yToStep(y, minStep, maxStep);
        showPreview(step);
      });

      svg.addEventListener('pointerup', (e) => {
        if (this.activePointerId !== e.pointerId) return;
        this.activePointerId = null;
        const y = this.clientToSvgY(svg, e.clientY, e.clientX);
        const step = yToStep(y, minStep, maxStep);
        hidePreview();
        onPlaceStep(step);
      });

      svg.addEventListener('pointercancel', () => {
        this.activePointerId = null;
        hidePreview();
      });

      svg.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && this.activePointerId === null) {
          hidePreview();
        }
      });
    }
  }

  window.StaffRenderer = StaffRenderer;
})();
