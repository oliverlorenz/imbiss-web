/** Die Chef-Taste: sieht nach Arbeit aus und tippt selbst. */
import text1 from '../../assets/chef_text1.txt?raw';
import text2 from '../../assets/chef_text2.txt?raw';

import textEn from './chef_text_en.txt?raw';
import { queryOrFail } from './dom';
import type { LanguageCode } from './i18n';

const overlay = queryOrFail('#boss');
const output = queryOrFail('pre', overlay);
let timer: number | undefined;

export function toggleBoss(language: LanguageCode, show = overlay.hidden !== false): void {
  window.clearInterval(timer);
  overlay.hidden = !show;
  if (!show) return;
  // Die Originaltexte gibt es nur auf Deutsch
  const german = Math.random() < 0.5 ? text1 : text2;
  const text = language === 'de' ? german : textEn;
  let length = 0;
  output.textContent = '█';
  timer = window.setInterval(() => {
    output.textContent = `${text.slice(0, ++length)}█`;
    if (length >= text.length) window.clearInterval(timer);
  }, 60);
}

overlay.addEventListener('click', () => {
  window.clearInterval(timer);
  overlay.hidden = true;
});
