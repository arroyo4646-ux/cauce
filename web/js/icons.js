// Cauce — authored inline icon set (consistent 1.8 stroke) + deterministic model orbs.

const ICONS = {
  refresh: '<path d="M19.5 8.5A8.2 8.2 0 0 0 5 6.6L3.6 8.4"/><path d="M3.6 4.2v4.2h4.2"/><path d="M4.5 15.5A8.2 8.2 0 0 0 19 17.4l1.4-1.8"/><path d="M20.4 19.8v-4.2h-4.2"/>',
  chevronLeft: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  chevronRight: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m6.5 10.5 5.5-5.5 5.5 5.5"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m6.5 13.5 5.5 5.5 5.5-5.5"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13.5 6.5 5.5 5.5-5.5 5.5"/>',
  external: '<path d="M7 17 17 7"/><path d="M8.5 7H17v8.5"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.6"/><path d="m15.8 15.8 4.2 4.2"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  check: '<path d="m5 12.5 4.4 4.4L19 6.8"/>',
  alert: '<path d="M12 3.8 21 19.5H3L12 3.8Z"/><path d="M12 9.6v4.4"/><circle cx="12" cy="16.7" r="1" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.2"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>',
  moon: '<path d="M20.4 14.6A8.5 8.5 0 0 1 9.4 3.6 8.5 8.5 0 1 0 20.4 14.6Z"/>',
  sun: '<circle cx="12" cy="12" r="4.1"/><path d="M12 2.4v2.3M12 19.3v2.3M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2.4 12h2.3M19.3 12h2.3M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/>',
  pause: '<rect x="7" y="4.8" width="3.4" height="14.4" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.6" y="4.8" width="3.4" height="14.4" rx="1.2" fill="currentColor" stroke="none"/>',
  play: '<path d="M8 5.1v13.8a.8.8 0 0 0 1.2.7l10.5-6.9a.8.8 0 0 0 0-1.4L9.2 4.4A.8.8 0 0 0 8 5.1Z" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  minus: '<path d="M5.5 12h13"/>',
  wave: '<path d="M3 12c2.6-3 5.2-3 7.8 0s5.2 3 7.8 0 2.4-1.5 3.4-1"/><path d="M3 17c2.6-3 5.2-3 7.8 0s5.2 3 7.8 0 2.4-1.5 3.4-1"/><path d="M3 7c2.6-3 5.2-3 7.8 0s5.2 3 7.8 0 2.4-1.5 3.4-1" opacity=".55"/>',
  layers: '<path d="M12 3.5 4 7.6l8 4.1 8-4.1-8-4.1Z"/><path d="M4 12.2l8 4.1 8-4.1"/><path d="M4 16.7l8 4.1 8-4.1"/>',
  compass: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.2 2.1"/><path d="M12 1.9v2.1M22.1 12h-2.1M12 22.1V20M1.9 12h2.1" opacity=".72"/>',
  sliders: '<path d="M4 7.2h9.4M18.6 7.2H20M4 16.8h2.4M11.6 16.8H20"/><circle cx="16" cy="7.2" r="2.5"/><circle cx="8" cy="16.8" r="2.5"/>',
  link: '<path d="M10.2 13.8a4.2 4.2 0 0 0 6 0l2.6-2.6a4.2 4.2 0 0 0-6-6l-1.3 1.3"/><path d="M13.8 10.2a4.2 4.2 0 0 0-6 0l-2.6 2.6a4.2 4.2 0 0 0 6 6l1.3-1.3"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  reset: '<path d="M4.5 5v5h5"/><path d="M5.2 9.8A7.8 7.8 0 1 1 5 14"/>',
  server: '<rect x="4" y="4.5" width="16" height="6.4" rx="2"/><rect x="4" y="13.1" width="16" height="6.4" rx="2"/><path d="M7.7 7.7h.01M7.7 16.3h.01"/><path d="M11.2 7.7h4.2M11.2 16.3h4.2"/>',
  thermo: '<path d="M10 13.6V5.2a2 2 0 0 1 4 0v8.4a4 4 0 0 1-4 0Z"/><path d="M12 10v5.2"/><circle cx="12" cy="17" r="1.2" fill="currentColor" stroke="none"/>',
};

export function icon(name, size = 18, strokeWidth = 1.8) {
  const body = ICONS[name] || ICONS.info;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

const ORB_STYLES = [
  {
    match: /v4\.1-flash|v4-1-flash/i,
    vars: '--orb-a:#1E8C86;--orb-b:#7FEDDF',
  },
  {
    match: /v4-pro|v4\.1-pro/i,
    vars: '--orb-a:#2C8FA4;--orb-b:#A6DDF1',
  },
  {
    match: /haiku/i,
    vars: '--orb-a:#DC5E47;--orb-b:#F7C77B',
  },
  {
    match: /gpt-6|luna/i,
    vars: '--orb-a:#D49C36;--orb-b:#8DE5D5',
  },
  {
    match: /qwen/i,
    vars: '--orb-a:#2CA48C;--orb-b:#F5C66C',
  },
  {
    match: /muse|ember/i,
    vars: '--orb-a:#CF5C48;--orb-b:#F2C067',
  },
  {
    match: /beam/i,
    vars: '--orb-a:#4A9FBA;--orb-b:#7BE9DA',
  },
  {
    match: /hy4/i,
    vars: '--orb-a:#3BAFBD;--orb-b:#A6DDF1',
  },
];

const FALLBACK_ORBS = [
  '--orb-a:#1E8C86;--orb-b:#7FEDDF',
  '--orb-a:#DC5E47;--orb-b:#F7C77B',
  '--orb-a:#D49C36;--orb-b:#8DE5D5',
  '--orb-a:#4A9FBA;--orb-b:#7BE9DA',
];

export function orbBackground(model, fallbackKey = '') {
  const id = `${model?.id || ''} ${model?.name || ''} ${model?.shortName || ''}`;
  const hit = ORB_STYLES.find((entry) => entry.match.test(id));
  if (hit) return hit.vars;
  const key = String(id || fallbackKey || 'cauce');
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return FALLBACK_ORBS[hash % FALLBACK_ORBS.length];
}

export function modelOrb(model, size = 30) {
  return `<span class="model-orb" style="--orb:${size}px;${orbBackground(model)}" aria-hidden="true"></span>`;
}
