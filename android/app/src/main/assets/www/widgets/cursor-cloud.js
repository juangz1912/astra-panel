// Cursor cloud agents. The agent reads api.cursor.com with the key kept on the computer and answers /api/cursor-cloud.
// Glyphs are Tabler Icons (MIT), the same set as the OBS deck. See NOTICE.
import { ago, api, h, t } from '../main.js';
import { W } from '../registry.js';
import { every } from './helpers.js';

const ns = 'http://www.w3.org/2000/svg';
function icon(paths) {
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}
const GLYPH = {
  cloud: () => icon(['M6.657 18c-2.572 0 -4.657 -2.007 -4.657 -4.483c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927 -1.551 3.487 -3.465 3.487h-11.878']),
  branch: () => icon(['M7 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M7 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M17 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M7 8l0 8', 'M9 18h6a2 2 0 0 0 2 -2v-5', 'M14 14l3 -3l3 3']),
  key: () => icon(['M16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1 -4.069 0l-.301 -.301l-6.558 6.558a2 2 0 0 1 -1.239 .578l-.175 .008h-1.172a1 1 0 0 1 -.993 -.883l-.007 -.117v-1.172a2 2 0 0 1 .467 -1.284l.119 -.13l.414 -.414h2v-2h2v-2l2.144 -2.144l-.301 -.301a2.877 2.877 0 0 1 0 -4.069l2.643 -2.643a2.877 2.877 0 0 1 4.069 0z', 'M15 9h.01']),
};

const STATUS = { running: 'w.cursorCloud.running', finished: 'w.cursorCloud.finished', error: 'w.cursorCloud.error' };

function row(a) {
  const status = STATUS[a.status] ? t(STATUS[a.status]) : (a.status || '');
  const meta = [a.repo, a.branch].filter(Boolean).join(' · ');
  const when = a.updatedAt ? ago(Date.parse(a.updatedAt)) : '';
  const line = h('div', 'cc-sub', h('span', 'cc-meta', meta || status));
  if (meta && status) line.append(h('span', 'cc-status ' + (a.status || ''), status));
  if (when) line.append(h('span', 'cc-when', when));
  if (a.prUrl) line.append(h('span', 'cc-pr', 'PR'));
  return h('div', 'cc-row ' + (a.status || ''), h('span', 'cc-ico', GLYPH.branch()), h('div', 'cc-body', h('div', 'cc-name', a.name || a.id), line));
}

W['cursor-cloud'] = {
  needs: ['tick'],
  create(box) {
    box.classList.add('w-cursor-cloud');
    const title = h('div', 'w-title', t('w.cursorCloud.title'));
    const body = h('div', 'cc-list');
    box.append(title, body);
    let data = null, failed = false, last = '';
    const load = () => api('/cursor-cloud', 'GET', 12000).then((r) => { data = r; failed = false; }, () => { failed = true; });
    const render = () => {
      const key = JSON.stringify([data, failed]);
      if (key === last) return;
      last = key;
      if (failed && !data) { body.replaceChildren(h('div', 'empty', t('w.cursorCloud.unreachable'))); return; }
      if (!data) { body.replaceChildren(h('div', 'empty', t('w.loading'))); return; }
      if (!data.configured) {
        body.replaceChildren(h('div', 'cc-empty', h('span', 'cc-ico', GLYPH.key()), h('div', 'cc-name', t('w.cursorCloud.noKey')), h('div', 'cc-sub', t('w.cursorCloud.noKeyHint'))));
        return;
      }
      if (data.error === 'unauthorized') { body.replaceChildren(h('div', 'empty', t('w.cursorCloud.badKey'))); return; }
      if (data.error) { body.replaceChildren(h('div', 'empty', t('w.cursorCloud.unreachable'))); return; }
      const agents = data.agents || [];
      if (!agents.length) { body.replaceChildren(h('div', 'empty', t('w.cursorCloud.empty'))); return; }
      body.replaceChildren(...agents.map(row));
    };
    const tick = every(60_000, async () => { await load(); render(); return !failed; }, 20_000);
    return { update() { tick(); render(); } };
  },
};
