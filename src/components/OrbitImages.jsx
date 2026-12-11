import { useEffect, useLayoutEffect, useRef } from 'react';

const SAMPLES = 720;
const FINE_SAMPLES = SAMPLES * 8;
const FRONT_GROW = 0.3;
const BACK_SHRINK = 0.45;
const INTRO_SPREAD = 1.3;
const INTRO_FADE = 0.45;
const DRAG_THRESHOLD = 5;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const wrapSigned = value => value - Math.round(value);

const easeOutQuint = t => 1 - Math.pow(1 - t, 5);

const toCssLength = value => (typeof value === 'number' ? `${value}px` : value);

// Points spaced evenly by arc length around a rotated ellipse centred on (0, 0).
// Starts at the left edge and runs left → bottom → right → top.
const sampleEllipse = (rx, ry, rotationDeg) => {
  const angle = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pointAt = t => {
    const px = -rx * Math.cos(t);
    const py = ry * Math.sin(t);
    return [px * cos - py * sin, px * sin + py * cos];
  };

  const fine = [];
  const cumulative = new Float64Array(FINE_SAMPLES + 1);
  for (let j = 0; j <= FINE_SAMPLES; j++) {
    fine.push(pointAt((j / FINE_SAMPLES) * Math.PI * 2));
    if (j > 0) {
      const [ax, ay] = fine[j - 1];
      const [bx, by] = fine[j];
      cumulative[j] = cumulative[j - 1] + Math.hypot(bx - ax, by - ay);
    }
  }
  const length = cumulative[FINE_SAMPLES];
  if (!(length > 0)) return null;

  const lut = new Float32Array(SAMPLES * 2);
  let j = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const target = (i / SAMPLES) * length;
    while (j < FINE_SAMPLES - 1 && cumulative[j + 1] < target) j++;
    const span = cumulative[j + 1] - cumulative[j];
    const f = span > 0 ? (target - cumulative[j]) / span : 0;
    lut[i * 2] = fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f;
    lut[i * 2 + 1] = fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f;
  }
  return { lut, length };
};

const createEngine = (root, config) => {
  const query = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const st = {
    lut: null,
    length: 0,
    front: 0,
    yMid: 0,
    yHalf: 1,
    bbox: [0, 0, 1, 1],
    width: 0,
    height: 0,
    scale: 0,
    size: 0,
    items: [],
    lap: 0,
    manual: 0,
    glide: 0,
    speed: 1,
    drag: null,
    seek: null,
    hovered: false,
    hoverIndex: -1,
    suppressUntil: 0,
    introStart: -1,
    introDone: false,
    visible: typeof IntersectionObserver === 'undefined',
    reduced: !!query?.matches,
    raf: 0,
    last: 0,
    destroyed: false
  };
  st.speed = st.reduced ? 0 : 1;

  const collect = () => {
    st.items = Array.from(root.querySelectorAll('[data-orbit-item]')).map(el => ({ el, t: '', o: '', z: '' }));
  };

  const build = () => {
    const cfg = config.current;
    const sampled = sampleEllipse(cfg.radiusX, cfg.radiusY, cfg.rotation);
    if (!sampled) {
      st.lut = null;
      return;
    }
    const { lut, length } = sampled;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    let front = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const x = lut[i * 2];
      const y = lut[i * 2 + 1];
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      if (y > lut[front * 2 + 1] + 1e-6) front = i;
    }
    st.lut = lut;
    st.length = length;
    st.front = front / SAMPLES;
    st.yMid = (y0 + y1) / 2;
    st.yHalf = Math.max(1e-3, (y1 - y0) / 2);
    const depth = clamp(cfg.depth, 0, 1);
    const margin =
      (cfg.itemSize / 2) * (1 + depth * FRONT_GROW) * Math.max(1, cfg.hoverScale) + cfg.maxOffset * cfg.itemSize + 2;
    st.bbox = [x0 - margin, y0 - margin, x1 + margin, y1 + margin];
  };

  const layout = () => {
    st.width = root.clientWidth;
    st.height = root.clientHeight;
    if (!st.lut) return;
    const [bx0, by0, bx1, by1] = st.bbox;
    const scale = Math.min(st.width / (bx1 - bx0), st.height / (by1 - by0));
    st.scale = scale > 0 && isFinite(scale) ? scale : 0;
    st.size = config.current.itemSize * st.scale;
    for (const it of st.items) {
      it.el.style.width = `${st.size}px`;
      it.el.style.height = `${st.size}px`;
    }
  };

  const sample = u => {
    const f = (((u % 1) + 1) % 1) * SAMPLES;
    const i0 = Math.floor(f) % SAMPLES;
    const i1 = (i0 + 1) % SAMPLES;
    const t = f - Math.floor(f);
    const lut = st.lut;
    return [lut[i0 * 2] + (lut[i1 * 2] - lut[i0 * 2]) * t, lut[i0 * 2 + 1] + (lut[i1 * 2 + 1] - lut[i0 * 2 + 1]) * t];
  };

  const progress = () => st.lap + st.manual;

  // Items are spread evenly around the whole ellipse.
  const offsetOf = (index, count) => index / Math.max(1, count);

  const write = (it, key, prop, value) => {
    if (it[key] !== value) {
      it[key] = value;
      it.el.style[prop] = value;
    }
  };

  const render = now => {
    const cfg = config.current;
    if (!st.lut || !st.scale) return;
    const p = progress();
    const count = st.items.length;
    const depth = clamp(cfg.depth, 0, 1);
    const [bx0, by0, bx1, by1] = st.bbox;
    const cx = (bx0 + bx1) / 2;
    const cy = (by0 + by1) / 2;
    const half = st.size / 2;
    const introRunning = st.introStart >= 0;
    const elapsed = introRunning ? (now - st.introStart) / 1000 : 0;
    const spread = introRunning ? easeOutQuint(clamp(elapsed / INTRO_SPREAD, 0, 1)) : 1;
    const appear = introRunning ? clamp(elapsed / INTRO_FADE, 0, 1) : 1;
    for (let i = 0; i < count; i++) {
      const it = st.items[i];
      const offset = cfg.offsets[i];
      let u = p + offsetOf(i, count);
      if (introRunning) u = st.front + wrapSigned(u - st.front) * spread;
      const [x, y] = sample(u);
      const d = clamp((y - st.yMid) / st.yHalf, -1, 1);
      const w = (d + 1) / 2;
      let scale = 1 + depth * (FRONT_GROW * w - BACK_SHRINK * (1 - w));
      let opacity = 1;
      if (introRunning) {
        scale *= 0.7 + 0.3 * appear;
        opacity = appear * appear * (3 - 2 * appear);
      }
      // The random offset is scaled by the intro spread so items still fan out from one point.
      const sx = (x - cx + offset.x * cfg.itemSize * spread) * st.scale + st.width / 2 - half;
      const sy = (y - cy + offset.y * cfg.itemSize * spread) * st.scale + st.height / 2 - half;
      let z = depth > 0 ? (d <= 0 ? 10 + Math.round((d + 1) * 80) : 110 + Math.round(d * 80)) : 1;
      if (i === st.hoverIndex) z += 200;
      write(it, 't', 'transform', `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`);
      write(it, 'o', 'opacity', opacity > 0.999 ? '' : opacity.toFixed(3));
      write(it, 'z', 'zIndex', String(z));
    }
  };

  const frame = now => {
    st.raf = 0;
    if (st.destroyed) return;
    const cfg = config.current;
    const dt = st.last ? clamp((now - st.last) / 1000, 0, 0.1) : 0;
    st.last = now;
    let busy = false;
    if (st.lut && st.scale && st.introStart === -1 && !st.introDone && st.visible) {
      if (st.reduced) {
        st.introDone = true;
      } else {
        st.introStart = now;
      }
      root.removeAttribute('data-intro');
    }
    if (st.introStart >= 0) {
      if ((now - st.introStart) / 1000 >= INTRO_SPREAD) {
        st.introStart = -2;
        st.introDone = true;
      } else {
        busy = true;
      }
    }
    const want = st.reduced ? 0 : st.hovered ? clamp(cfg.hoverSpeed, 0, 1) : 1;
    if (st.speed !== want) {
      st.speed += (want - st.speed) * (1 - Math.exp(-dt / 0.35));
      if (Math.abs(st.speed - want) < 0.002) st.speed = want;
      busy = true;
    }
    if (st.speed > 0 && cfg.duration > 0) {
      st.lap += (dt * st.speed) / cfg.duration;
      busy = true;
    }
    if (st.drag?.active) {
      busy = true;
    } else if (st.seek) {
      st.seek.t = Math.min(1, st.seek.t + dt / st.seek.dur);
      const e = st.seek.t < 0.5 ? 4 * st.seek.t ** 3 : 1 - Math.pow(-2 * st.seek.t + 2, 3) / 2;
      st.manual = st.seek.from + st.seek.delta * e;
      if (st.seek.t >= 1) st.seek = null;
      busy = true;
    } else if (st.glide) {
      st.manual += st.glide * dt;
      st.glide *= Math.exp(-dt / 0.7);
      if (Math.abs(st.glide) < 0.0004) st.glide = 0;
      busy = true;
    }
    render(now);
    const whole = Math.floor(st.lap);
    if (whole) st.lap -= whole;
    if (!st.drag && !st.seek) st.manual -= Math.floor(st.manual);
    if (busy && st.visible && !st.destroyed) st.raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (st.raf || st.destroyed || !st.visible) return;
    st.last = 0;
    st.raf = requestAnimationFrame(frame);
  };

  const local = e => {
    const r = root.getBoundingClientRect();
    const k = root.offsetWidth ? r.width / root.offsetWidth || 1 : 1;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  };

  const dragRate = () => {
    if (!st.lut || !st.scale) return 0;
    const a = sample(st.front - 3 / SAMPLES);
    const b = sample(st.front + 3 / SAMPLES);
    const along = ((b[0] - a[0]) / (6 / SAMPLES)) * st.scale;
    const floor = st.length * st.scale * 0.35;
    return Math.abs(along) < floor ? Math.sign(along || 1) * floor : along;
  };

  const itemIndex = target => {
    const el = target instanceof Element ? target.closest('[data-orbit-item]') : null;
    return el && root.contains(el) ? Number(el.getAttribute('data-orbit-item')) : -1;
  };

  const bringToFront = index => {
    if (!st.lut || index < 0) return;
    const u = progress() + offsetOf(index, st.items.length);
    const delta = wrapSigned(st.front - u);
    st.glide = 0;
    st.seek = { from: st.manual, delta, t: 0, dur: 0.45 + Math.abs(delta) * 1.4 };
    wake();
  };

  const onEnter = () => {
    st.hovered = true;
    wake();
  };

  const onLeave = () => {
    st.hovered = false;
    st.hoverIndex = -1;
    wake();
  };

  const onOver = e => {
    const index = itemIndex(e.target);
    if (index !== st.hoverIndex) {
      st.hoverIndex = index;
      if (st.lut) render(performance.now());
    }
  };

  const onDown = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const [x, y] = local(e);
    st.drag = { id: e.pointerId, x, y, active: false, samples: [], rate: dragRate(), anchor: 0, manual: 0 };
  };

  const onMove = e => {
    const d = st.drag;
    if (!d || e.pointerId !== d.id) return;
    const [x, y] = local(e);
    const along = x - d.x;
    if (!d.active) {
      if (Math.abs(along) < DRAG_THRESHOLD) return;
      if (Math.abs(y - d.y) > Math.abs(along)) {
        st.drag = null;
        return;
      }
      d.active = true;
      d.anchor = along;
      d.manual = st.manual;
      st.seek = null;
      st.glide = 0;
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        // The pointer may already be gone; dragging still works without capture.
      }
      root.setAttribute('data-dragging', '');
    }
    if (d.rate) st.manual = d.manual + (along - d.anchor) / d.rate;
    const now = performance.now();
    d.samples.push([now, along]);
    while (d.samples.length > 2 && now - d.samples[0][0] > 100) d.samples.shift();
    wake();
  };

  const endDrag = (e, cancelled) => {
    const d = st.drag;
    if (!d || e.pointerId !== d.id) return;
    st.drag = null;
    if (!d.active) return;
    root.removeAttribute('data-dragging');
    try {
      root.releasePointerCapture(e.pointerId);
    } catch {
      // Capture was already released by the browser.
    }
    const now = performance.now();
    st.suppressUntil = now + 400;
    const s = d.samples;
    if (!cancelled && s.length > 1 && d.rate) {
      const [t0, a0] = s[0];
      const [t1, a1] = s[s.length - 1];
      if (t1 > t0 && now - t1 < 80) st.glide = clamp((((a1 - a0) / (t1 - t0)) * 1000) / d.rate, -3, 3);
    }
    wake();
  };

  const onUp = e => endDrag(e, false);
  const onCancel = e => endDrag(e, true);

  const onClick = e => {
    if (performance.now() < st.suppressUntil) {
      e.preventDefault();
      e.stopPropagation();
      st.suppressUntil = 0;
      return;
    }
    bringToFront(itemIndex(e.target));
  };

  // Scrolling the page turns the orbit: scrollPerTurn pixels = one full lap.
  let lastScroll = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    const delta = y - lastScroll;
    lastScroll = y;
    const perTurn = config.current.scrollPerTurn;
    if (!delta || !(perTurn > 0)) return;
    st.seek = null;
    st.glide = 0;
    st.manual += delta / perTurn;
    wake();
  };

  const onMotion = () => {
    st.reduced = !!query?.matches;
    wake();
  };

  root.addEventListener('pointerenter', onEnter);
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('pointerover', onOver);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onCancel);
  root.addEventListener('lostpointercapture', onCancel);
  root.addEventListener('click', onClick);
  window.addEventListener('scroll', onScroll, { passive: true });
  query?.addEventListener?.('change', onMotion);

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      layout();
      render(performance.now());
      wake();
    });
    resizeObserver.observe(root);
  }

  let intersection = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersection = new IntersectionObserver(
      entries => {
        st.visible = entries[entries.length - 1].isIntersecting;
        if (st.visible) wake();
      },
      { threshold: 0.05 }
    );
    intersection.observe(root);
  }

  const onVisibility = () => {
    if (!document.hidden) wake();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', wake);

  const refresh = () => {
    collect();
    build();
    layout();
    render(performance.now());
    wake();
  };

  const destroy = () => {
    st.destroyed = true;
    if (st.raf) cancelAnimationFrame(st.raf);
    root.removeEventListener('pointerenter', onEnter);
    root.removeEventListener('pointerleave', onLeave);
    root.removeEventListener('pointerover', onOver);
    root.removeEventListener('pointerdown', onDown);
    root.removeEventListener('pointermove', onMove);
    root.removeEventListener('pointerup', onUp);
    root.removeEventListener('pointercancel', onCancel);
    root.removeEventListener('lostpointercapture', onCancel);
    root.removeEventListener('click', onClick);
    window.removeEventListener('scroll', onScroll);
    query?.removeEventListener?.('change', onMotion);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', wake);
    resizeObserver?.disconnect();
    intersection?.disconnect();
  };

  return { refresh, wake, destroy };
};

const NO_OFFSET = { x: 0, y: 0 };

/**
 * Images spinning around a tilted ellipse, stacked front-to-back.
 *
 * Each image: { src, alt, ratio?, offset? }
 * - ratio: width / height to crop the image to; omit to keep its own shape.
 * - offset: { x, y } nudge from its spot on the ellipse, in multiples of itemSize.
 *
 * scrollPerTurn: pixels of page scroll that spin the orbit one full lap (0 turns it off).
 */
export default function OrbitImages({
  images = [],
  radiusX = 300,
  radiusY = 110,
  rotation = -8,
  duration = 40,
  itemSize = 64,
  height = '100%',
  depth = 0.5,
  hoverScale = 1.08,
  hoverSpeed = 0.3,
  scrollPerTurn = 0
}) {
  const rootRef = useRef(null);
  const engineRef = useRef(null);
  const config = useRef(null);

  // Keep the engine's settings current. Declared first so it runs before the engine is created.
  useLayoutEffect(() => {
    const offsets = images.map(image => image.offset ?? NO_OFFSET);
    config.current = {
      radiusX,
      radiusY,
      rotation,
      duration,
      itemSize,
      depth,
      hoverScale,
      hoverSpeed,
      scrollPerTurn,
      offsets,
      maxOffset: offsets.reduce((max, o) => Math.max(max, Math.abs(o.x), Math.abs(o.y)), 0)
    };
  });

  useLayoutEffect(() => {
    const engine = createEngine(rootRef.current, config);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    engineRef.current?.refresh();
  }, [images, radiusX, radiusY, rotation, itemSize, depth, hoverScale, height]);

  useEffect(() => {
    engineRef.current?.wake();
  });

  return (
    <div
      ref={rootRef}
      className="group/orbit relative isolate mx-auto w-full cursor-grab select-none [-webkit-tap-highlight-color:transparent] [touch-action:pan-y_pinch-zoom] data-dragging:cursor-grabbing [&[data-dragging]_*]:cursor-grabbing"
      style={{ height: toCssLength(height), '--orbit-hover-scale': String(hoverScale) }}
      aria-hidden="true"
      data-intro=""
    >
      {images.map((image, index) => (
        <div
          key={image.src}
          className="group/item absolute left-0 top-0 cursor-pointer will-change-[transform,opacity] group-data-intro/orbit:opacity-0"
          data-orbit-item={index}
        >
          <div className="flex h-full w-full items-center justify-center">
            <img
              src={image.src}
              alt={image.alt ?? ''}
              draggable={false}
              decoding="async"
              style={image.ratio ? { aspectRatio: String(image.ratio) } : undefined}
              className={[
                'pointer-events-none block max-h-full max-w-full transition-transform duration-450 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none group-hover/item:scale-(--orbit-hover-scale) [-webkit-user-drag:none]',
                // A set ratio crops the photo to that shape; otherwise it keeps its own.
                !image.ratio && 'h-auto w-auto',
                image.ratio >= 1 && 'h-auto w-full object-cover',
                image.ratio > 0 && image.ratio < 1 && 'h-full w-auto object-cover'
              ]
                .filter(Boolean)
                .join(' ')}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
