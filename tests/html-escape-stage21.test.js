import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { escapeHtml } from '../js/infrastructure/HtmlEscape.js';

const appSource = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('HTML escaping handles script payloads, quotes, ampersands and non-string values', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(escapeHtml('" onmouseover="alert(1)&\'x'), '&quot; onmouseover=&quot;alert(1)&amp;&#039;x');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml({ value: 1 }), '[object Object]');
  assert.equal(escapeHtml(42), '42');
});

test('achievement labels from restored storage are escaped before HTML insertion', () => {
  assert.match(appSource, /achievements\.map\(a\s*=>\s*`<span class="achievement">\$\{escapeHtml\(achievementNames\[a\] \|\| a\)\}<\/span>`\)/);
});

test('daily goal descriptions are escaped and numeric styles are normalized', () => {
  assert.match(appSource, /goal-title">\$\{escapeHtml\(goal\.description\)\}/);
  assert.match(appSource, /Number\.isFinite\(Number\(goal\.progress\)\)/);
  assert.match(appSource, /Math\.min\(100, \(progress \/ target\) \* 100\)/);
});
