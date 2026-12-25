import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { icons, spells } from '../scripts/ui-art/icons.mjs';
import { hud, SLICES } from '../scripts/ui-art/hud.mjs';

const ui = new URL('../src/assets/ui/', import.meta.url);
const css = ['style.css', 'storybook.css'].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).join('\n');

describe('interface art', () => {
  it('has a painted file for every drawing, and a drawing for every file', () => {
    for (const [dir, set] of Object.entries({ icons, spells, hud })) {
      expect(readdirSync(new URL(`${dir}/`, ui)).sort()).toEqual(Object.keys(set).map((id) => `${id}.webp`).sort());
    }
  });
  it('only asks for pictures that exist in the styles', () => {
    for (const [, path] of css.matchAll(/url\('\.\/assets\/ui\/([^']+)'\)/g)) expect(existsSync(new URL(path, ui)), path).toBe(true);
  });
  it('cuts frames only from known drawings', () => {
    for (const id of Object.keys(SLICES)) expect(hud[id], id).toBeTruthy();
  });
});
