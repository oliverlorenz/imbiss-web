import { describe, expect, it } from 'vitest';
import { escapeHtml } from './html';

describe('HTML', () => {
  it('können kein HTML einschleusen', () => {
    expect(escapeHtml('<img src=x onerror="a">')).not.toMatch(/[<>"]/);
  });
});
