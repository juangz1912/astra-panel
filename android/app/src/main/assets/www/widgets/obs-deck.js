// OBS deck: flat icon keys (scenes, record, stream). No live thumbnails. Mute keys are optional.
// Glyphs are Tabler Icons (MIT), copied inline. See NOTICE.
import { h, api, API, haptic, tp, toast, t } from '../main.js';
import { W } from '../registry.js';

const ns = 'http://www.w3.org/2000/svg';
function icon(paths, { fill = false, slash = false } = {}) {
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', fill ? 'currentColor' : 'none');
  svg.setAttribute('stroke', fill ? 'none' : 'currentColor');
  svg.setAttribute('stroke-width', fill ? '0' : '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  if (slash) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
    p.setAttribute('d', 'M4 4l16 16');
    svg.append(p);
  }
  return svg;
}

// Tabler Icons v3.35.0, outline (circle is filled). Paths only.
const ICONS = {
  clock: () => icon(['M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0', 'M12 7v5l3 3']),
  game: () => icon(['M2 6m0 2a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2z', 'M6 12h4m-2 -2v4', 'M15 11l0 .01', 'M18 13l0 .01']),
  cam: (off) => icon(['M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2', 'M9 13a3 3 0 1 0 6 0a3 3 0 0 0 -6 0'], { slash: off }),
  video: (off) => icon(['M15 10l4.553 -2.276a1 1 0 0 1 1.447 .894v6.764a1 1 0 0 1 -1.447 .894l-4.553 -2.276v-4z', 'M3 6m0 2a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z'], { slash: off }),
  coffee: () => icon(['M3 14c.83 .642 2.077 1.017 3.5 1c1.423 .017 2.67 -.358 3.5 -1c.83 -.642 2.077 -1.017 3.5 -1c1.423 -.017 2.67 .358 3.5 1', 'M8 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2', 'M12 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2', 'M3 10h14v5a6 6 0 0 1 -6 6h-2a6 6 0 0 1 -6 -6v-5z', 'M16.746 16.726a3 3 0 1 0 .252 -5.555']),
  flag: () => icon(['M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1 -7 0a5 5 0 0 0 -7 0v-9z', 'M5 21v-7']),
  chat: () => icon(['M8 9h8', 'M8 13h6', 'M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z']),
  layers: () => icon(['M8 4m0 2a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z', 'M4 8m0 2a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z']),
  record: () => icon(['M7 3.34a10 10 0 1 1 -4.995 8.984l-.005 -.324l.005 -.324a10 10 0 0 1 4.995 -8.336z'], { fill: true }),
  stream: () => icon(['M18.364 19.364a9 9 0 1 0 -12.728 0', 'M15.536 16.536a5 5 0 1 0 -7.072 0', 'M12 13m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0']),
  mic: (off) => icon(['M9 2m0 3a3 3 0 0 1 3 -3h0a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3z', 'M5 10a7 7 0 0 0 14 0', 'M8 21l8 0', 'M12 17l0 4'], { slash: off }),
  desk: (off) => icon(['M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10z', 'M7 20h10', 'M9 16v4', 'M15 16v4'], { slash: off }),
};

export function sceneIconKind(name) {
  const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/empez|start|soon|pronto|intro|hourglass/.test(n)) return 'clock';
  if (/juego|game/.test(n)) return 'game';
  if (/camara|camera|webcam|\bcam\b/.test(n)) return 'cam';
  if (/vuelvo|brb|enseguida|coffee|break/.test(n)) return 'coffee';
  if (/final|ending|outro|bye|wave/.test(n)) return 'flag';
  if (/chat|discord|message/.test(n)) return 'chat';
  return 'layers';
}

function sceneIcon(name) {
  const kind = sceneIconKind(name);
  const svg = (ICONS[kind] || ICONS.layers)();
  svg.classList.add('od-glyph');
  svg.dataset.kind = kind;
  return svg;
}

function kindOf(name) {
  const n = String(name || '').toLowerCase();
  if (/mic|aux|voice|micro/.test(n)) return 'mic';
  if (/cam|webcam|video/.test(n)) return 'video';
  return 'desk';
}
const dur = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
const hiddenScene = (name) => String(name || '').startsWith('_');

function keyButton(face, label, extra) {
  const b = h('button', 'od-key' + (extra || ''), h('span', 'od-face', face), h('span', 'od-label', label));
  b.type = 'button';
  return b;
}

W['obs-deck'] = {
  needs: ['tick'],
  create(box, ctx) {
    const { o } = ctx;
    box.classList.add('obs-deck');
    if (o.title) box.append(h('div', 'w-title', o.title));
    const scenesEl = h('div', 'od-scenes');
    const controlsEl = h('div', 'od-controls');
    box.append(scenesEl, controlsEl);
    let alive = true, data = null, images = {}, built = '', fetchedAt = 0, pop = null;
    const showHidden = o.showHidden === true;
    const showMixer = o.showMixer === true;
    const send = async (action, args = {}) => {
      haptic();
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(args)) if (v != null) q.set(k, String(v));
      const qs = q.toString();
      const r = await api('/controls/obs/' + action + (qs ? '?' + qs : ''), 'POST', 20000);
      if (!r.ok) throw new Error(r.error || tp('OBS did not do it'));
      built = '';
    };
    const closePop = () => { pop?.remove(); pop = null; };
    const openVolume = (anchor, input) => {
      closePop();
      const range = document.createElement('input');
      range.type = 'range'; range.min = '0'; range.max = '100'; range.value = String(input.volume ?? 0);
      range.setAttribute('aria-label', input.name + ' volume');
      range.addEventListener('input', () => { void send('volume', { id: input.id, value: range.value }).catch((e) => toast(e.message, 'err')); });
      range.addEventListener('pointerdown', (e) => e.stopPropagation());
      pop = h('div', 'od-pop', range);
      anchor.append(pop);
      range.focus();
    };
    const press = (el, onTap, onHold) => {
      let timer = 0, held = false;
      el.addEventListener('pointerdown', (e) => {
        if (e.button != null && e.button !== 0) return;
        held = false;
        clearTimeout(timer);
        timer = setTimeout(() => { held = true; onHold?.(); }, 480);
      });
      const end = (e) => {
        if (!timer) return;
        clearTimeout(timer); timer = 0;
        if (!held && e.type === 'pointerup') onTap();
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', () => { clearTimeout(timer); timer = 0; });
    };
    function face(key, fallback) {
      const rev = images[key];
      if (!rev) return fallback();
      const img = h('img', 'od-custom');
      img.alt = '';
      img.src = `${API}/deck-key?key=${encodeURIComponent(key)}&v=${encodeURIComponent(rev)}`;
      img.onerror = () => { img.replaceWith(fallback()); };
      return img;
    }
    function render(force) {
      if (!alive) return;
      const since = Date.now() - fetchedAt;
      if (!data) { if (force) box.querySelector('.od-empty') || scenesEl.replaceChildren(h('div', 'empty od-empty', t('w.loading'))); return; }
      if (!data.connected) {
        scenesEl.replaceChildren(h('div', 'empty', data.error || tp('Connect this integration in desktop settings')));
        controlsEl.replaceChildren();
        built = '';
        return;
      }
      const sceneNames = (data.scenes || []).filter((name) => showHidden || !hiddenScene(name));
      const inputs = showMixer ? (data.inputs || []).filter((i) => i && i.muted != null).slice(0, 6) : [];
      const sig = JSON.stringify([sceneNames, data.scene, inputs.map((i) => [i.id, i.muted, i.volume]), !!data.streaming, !!data.recording, !!data.recordPaused, images, showMixer]);
      const times = () => {
        const rec = controlsEl.querySelector('[data-act="record"] .od-time');
        const live = controlsEl.querySelector('[data-act="stream"] .od-time');
        if (rec) rec.textContent = data.recording ? dur((data.recordPaused ? data.recordMs : data.recordMs + since)) : '';
        if (live) live.textContent = data.streaming ? dur((data.streamMs || 0) + since) : '';
      };
      if (!force && sig === built) { times(); return; }
      built = sig;
      closePop();
      scenesEl.replaceChildren(...sceneNames.map((name) => {
        const cur = name === data.scene;
        const glyph = images['scene:' + name] ? face('scene:' + name, () => sceneIcon(name)) : sceneIcon(name);
        const b = keyButton(glyph, name, cur ? ' cur' : '');
        b.dataset.act = 'scene';
        if (o.control !== false) b.addEventListener('click', () => { if (name !== data?.scene) void send('scene', { id: name }).catch((e) => toast(e.message, 'err')); });
        return b;
      }));
      const recOn = !!data.recording && !data.recordPaused;
      const rec = keyButton(face('record', ICONS.record), 'Record', (recOn ? ' live' : '') + (data.recordPaused ? ' paused' : ''));
      rec.dataset.act = 'record';
      rec.append(h('span', 'od-time', data.recording ? dur(data.recordMs || 0) : ''));
      const live = keyButton(face('stream', ICONS.stream), 'Stream', data.streaming ? ' live' : '');
      live.dataset.act = 'stream';
      live.append(h('span', 'od-time', data.streaming ? dur(data.streamMs || 0) : ''));
      if (o.control !== false) {
        rec.addEventListener('click', () => void send('record').catch((e) => toast(e.message, 'err')));
        live.addEventListener('click', () => void send('stream').catch((e) => toast(e.message, 'err')));
      }
      const mutes = inputs.map((input) => {
        const draw = () => ICONS[kindOf(input.name)](!!input.muted);
        const b = keyButton(face('input:' + input.id, draw), input.name, input.muted ? ' muted' : '');
        b.dataset.act = 'mute';
        if (o.control !== false) press(b,
          () => void send('mute', { id: input.id, enabled: !input.muted }).catch((e) => toast(e.message, 'err')),
          () => { if (input.volume != null) openVolume(b, input); });
        return b;
      });
      controlsEl.classList.toggle('mix', showMixer && mutes.length > 0);
      controlsEl.replaceChildren(live, rec, ...mutes);
      times();
    }
    return {
      async update() {
        if (!alive) return;
        try {
          const next = await api('/controls/obs', 'GET', 15000);
          if (!alive) return;
          data = next; fetchedAt = Date.now();
          try { images = (await api('/deck-keys', 'GET', 8000)).images || {}; } catch (_) {}
          render(false);
        } catch (e) { if (alive && !data) { scenesEl.replaceChildren(h('div', 'empty', e.message || tp('Integration is unavailable'))); } }
      },
      destroy() { alive = false; closePop(); },
    };
  },
};
