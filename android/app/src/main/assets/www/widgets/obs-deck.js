// OBS deck: big square keys (scene thumbnails, record, stream, mute) instead of text lists and always-on sliders.
import { h, api, API, pages, curPage, nightOn, idle, haptic, tp, toast, t } from '../main.js';
import { W } from '../registry.js';

const ns = 'http://www.w3.org/2000/svg';
function icon(paths, slash) {
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  if (slash) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M5 5l14 14');
    svg.append(p);
  }
  return svg;
}
const ICONS = {
  scene: () => icon(['M4 7h16v10H4z', 'M8 7V5h8v2']),
  record: () => icon(['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 3v2', 'M12 19v2', 'M3 12h2', 'M19 12h2']),
  stream: () => icon(['M5 9v6', 'M9 7v10', 'M12 4a8 8 0 0 1 0 16', 'M16 8a4 4 0 0 1 0 8']),
  mic: (off) => icon(['M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z', 'M6 11a6 6 0 0 0 12 0', 'M12 17v3'], off),
  cam: (off) => icon(['M4 8h10v8H4z', 'M14 11l6-3v8l-6-3z'], off),
  desk: (off) => icon(['M3 6h18v10H3z', 'M8 20h8', 'M12 16v4'], off),
};

function kindOf(name) {
  const n = String(name || '').toLowerCase();
  if (/mic|aux|voice|micro/.test(n)) return 'mic';
  if (/cam|webcam/.test(n)) return 'cam';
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
    const { o, page } = ctx;
    box.classList.add('obs-deck');
    if (o.title) box.append(h('div', 'w-title', o.title));
    const scenesEl = h('div', 'od-scenes');
    const controlsEl = h('div', 'od-controls');
    box.append(scenesEl, controlsEl);
    let alive = true, data = null, images = {}, built = '', shotAt = 0, fetchedAt = 0, pop = null;
    const showHidden = o.showHidden === true;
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
    function shots() {
      if (!alive || nightOn || idle() || pages[curPage]?.id !== page.id) return;
      if (Date.now() - shotAt < 4000) return;
      shotAt = Date.now();
      for (const img of scenesEl.querySelectorAll('img.od-shot')) {
        const scene = img.dataset.scene;
        if (!scene || images['scene:' + scene]) continue;
        const next = new Image();
        next.onload = () => { if (alive) { img.src = next.src; img.hidden = false; img.parentElement?.querySelector('svg')?.remove(); } };
        next.src = `${API}/obs/scene-shot?scene=${encodeURIComponent(scene)}&t=${Math.floor(Date.now() / 4000)}`;
      }
    }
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
      const inputs = (data.inputs || []).filter((i) => i && i.muted != null).slice(0, 6);
      const sig = JSON.stringify([sceneNames, data.scene, inputs.map((i) => [i.id, i.muted, i.volume]), !!data.streaming, !!data.recording, !!data.recordPaused, images]);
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
        const shot = h('img', 'od-shot');
        shot.alt = ''; shot.hidden = true; shot.dataset.scene = name;
        const fb = () => ICONS.scene();
        const custom = images['scene:' + name] ? face('scene:' + name, fb) : h('span', 'od-stack', fb(), shot);
        const b = keyButton(custom, name, cur ? ' cur' : '');
        b.dataset.act = 'scene';
        if (o.control !== false) b.addEventListener('click', () => { if (name !== data?.scene) void send('scene', { id: name }).catch((e) => toast(e.message, 'err')); });
        return b;
      }));
      const recOn = !!data.recording && !data.recordPaused;
      const rec = keyButton(face('record', ICONS.record), 'Rec', (recOn ? ' live' : '') + (data.recordPaused ? ' paused' : ''));
      rec.dataset.act = 'record';
      rec.append(h('span', 'od-time', data.recording ? dur(data.recordMs || 0) : ''));
      const live = keyButton(face('stream', ICONS.stream), 'Live', data.streaming ? ' live' : '');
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
      controlsEl.replaceChildren(rec, live, ...mutes);
      shots();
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
          shots();
        } catch (e) { if (alive && !data) { scenesEl.replaceChildren(h('div', 'empty', e.message || tp('Integration is unavailable'))); } }
      },
      destroy() { alive = false; closePop(); },
    };
  },
};
