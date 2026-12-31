import { readFileSync } from 'node:fs';

const platforms = {
  facebook: ['Facebook', 'fa-facebook-f'],
  instagram: ['Instagram', 'fa-instagram'],
  linkedin: ['LinkedIn', 'fa-linkedin-in'],
  github: ['GitHub', 'fa-github'],
  x: ['X', 'fa-x-twitter'],
  youtube: ['YouTube', 'fa-youtube'],
  tiktok: ['TikTok', 'fa-tiktok'],
  whatsapp: ['WhatsApp', 'fa-whatsapp'],
};

export function renderFooterSocial(configured = JSON.parse(readFileSync(new URL('../src/social-links.json', import.meta.url), 'utf8'))) {
  const items = Object.entries(platforms).flatMap(([key, [label, icon]]) => {
    if (!configured[key]) return [];
    const url = new URL(configured[key]);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid social URL for ' + key);
    const href = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    return ['<li><a class="footer-round footer-social__link" href="' + href + '" target="_blank" rel="noopener noreferrer" aria-label="' + label + '"><i class="fa-brands ' + icon + '" aria-hidden="true"></i></a></li>'];
  });
  return items.length ? '<ul class="footer-social" aria-label="{{t:footer.socialLabel}}">' + items.join('') + '</ul>' : '';
}
