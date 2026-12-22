/** Zugriff auf den Browserspeicher, der auch gesperrt sein kann. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Speicher gesperrt: gilt dann nur für diese Sitzung
  }
}
