import { validateRedirects } from '../content/contracts.mjs';
import { directory, officialOrigin } from './routes.mjs';

export function exportRedirects(items, registry, approvedExternal = []) {
  validateRedirects(items);
  const rules = new Map();
  for (const { source, destination, type, enabled } of items) {
    if (!enabled) continue;
    const from = directory(source);
    if (registry.reserved(from)) throw new Error('Reserved redirect source ' + from);
    if (rules.has(from)) throw new Error('Duplicate redirect source');
    const url = new URL(destination, officialOrigin);
    let to;
    if (url.origin === officialOrigin) {
      if (url.search || url.hash) throw new Error('Invalid redirect target');
      to = directory(url.pathname);
    } else {
      if (!approvedExternal.includes(url.href) || /[*:\s]/.test(url.pathname + url.search + url.hash) ||
          url.hostname.replace(/\.$/, '').endsWith(new URL(officialOrigin).hostname) ||
          /(^|\.)(pages\.dev|localhost)\.?$/.test(url.hostname)) throw new Error('Unapproved redirect');
      to = url.href;
    }
    if (from === to) throw new Error('Self redirect');
    rules.set(from, { to, type });
  }
  const targets = new Set(registry.routes.filter(r => r.visibility === 'public').map(r => r.path));
  const lines = [];
  for (const [from, { to, type }] of rules) {
    if (rules.has(to)) {
      const seen = new Set([from]);
      let next = to;
      while (rules.has(next)) {
        if (seen.has(next)) throw new Error('Redirect loop');
        seen.add(next);
        next = rules.get(next).to;
      }
      throw new Error('Redirect chain');
    }
    if (to.startsWith('/') && !targets.has(to)) throw new Error('Unpublished redirect target');
    for (const path of [from.slice(0, -1), from]) {
      const line = [path, to, type].join(' ');
      if (line.length > 1000) throw new Error('Redirect too long');
      lines.push(line);
    }
  }
  if (lines.length > 2000) throw new Error('Too many static redirects');
  return lines.length ? lines.join('\n') + '\n' : '';
}
