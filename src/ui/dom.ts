/** Wie `querySelector`, aber ein fehlendes Element ist ein Fehler im Aufbau der Seite. */
export function queryOrFail<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Element fehlt: ${selector}`);
  return element;
}
