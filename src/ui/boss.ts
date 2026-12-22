/** Die Chef-Taste: sieht nach Arbeit aus und tippt selbst. */
import text1 from '../../assets/chef_text1.txt?raw';
import text2 from '../../assets/chef_text2.txt?raw';

const overlay = document.querySelector<HTMLElement>('#boss')!;
const output = overlay.querySelector('pre')!;
let timer: number | undefined;

export function toggleBoss(show = overlay.hidden): void {
  window.clearInterval(timer);
  overlay.hidden = !show;
  if (!show) return;
  const text = Math.random() < 0.5 ? text1 : text2;
  let length = 0;
  output.textContent = '█';
  timer = window.setInterval(() => {
    output.textContent = `${text.slice(0, ++length)}█`;
    if (length >= text.length) window.clearInterval(timer);
  }, 60);
}

overlay.addEventListener('click', () => toggleBoss(false));
