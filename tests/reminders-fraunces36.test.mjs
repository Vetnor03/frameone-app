import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateFraunces36 } from '../frame/tools/generate_fraunces36.mjs';

const fonts = new URL('../frame/src/assets/fonts/', import.meta.url);
const original = readFileSync(new URL('RemindEditorialFonts.cpp', fonts), 'utf8');
const generated = readFileSync(new URL('RemindFraunces36.cpp', fonts), 'utf8');

function parse(source, size) {
  const bitmap = source.match(new RegExp('RemindFraunces' + size + 'Bitmaps\\[\\] PROGMEM = \\{([\\s\\S]*?)\\};'))[1];
  const glyphs = source.match(new RegExp('RemindFraunces' + size + 'Glyphs\\[\\] PROGMEM = \\{([\\s\\S]*?)\\};'))[1];
  return {
    bytes: [...bitmap.matchAll(/0x([0-9a-f]{2})/gi)].map(m => parseInt(m[1], 16)),
    glyphs: [...glyphs.matchAll(/\{([^}]+)\}/g)].map(m => m[1].split(',').map(Number)),
  };
}
const small = parse(generated, 36);
const old = parse(original, 48);
const large = parse(original, 72);

function hasInk(font, glyph) {
  const [offset, width, height] = glyph;
  return font.bytes.slice(offset, offset + Math.ceil(width * height / 8)).some(Boolean);
}
function textWidth(font, text) {
  return [...text].reduce((width, char) => width + font.glyphs[char.charCodeAt(0) - 32][3], 0);
}
function wrap(font, title, width) {
  const lines = [];
  let line = '';
  for (const word of title.split(' ')) {
    const candidate = line ? line + ' ' + word : word;
    if (line && textWidth(font, candidate) > width) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

test('Fraunces36 is reproducible and keeps every printable original glyph', () => {
  assert.equal(generateFraunces36(original), generated);
  assert.equal(small.glyphs.length, 224);
  assert.equal(large.glyphs.length, 224);
  let nextOffset = 0;
  small.glyphs.forEach((glyph, index) => {
    const [offset, width, height, advance] = glyph;
    assert.equal(offset, nextOffset);
    nextOffset += Math.ceil(width * height / 8);
    assert.equal(advance, Math.round(large.glyphs[index][3] / 2));
    if (hasInk(large, large.glyphs[index])) assert.ok(hasInk(small, glyph), 'Lost codepoint ' + (index + 32));
  });
  assert.equal(small.bytes.length, nextOffset);
  for (const char of 'ÆØÅæøå°') assert.ok(hasInk(small, small.glyphs[char.charCodeAt(0) - 32]));
});

test('native 36px glyph metrics make the photographed reminder two lines at 350px instead of three', () => {
  const title = 'God jul fra alle oss i Improbonanza';
  const before = wrap(old, title, 350);
  const after = wrap(small, title, 350);
  assert.equal(before.length, 3);
  assert.equal(after.length, 2);
  assert.equal(after.join(' '), title);
  assert.ok(after.every(line => textWidth(small, line) <= 350));
});
