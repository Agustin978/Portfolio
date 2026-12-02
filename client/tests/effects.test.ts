import { describe, expect, it } from 'vitest';

// Every source file, as text.
const sources = import.meta.glob<string>('../src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// React calls whatever an effect returns when it cleans up. An arrow without braces returns its
// expression, and an async function returns a promise: if that is not a function, React fails with
// "destroy is not a function" and the screen is lost. It happened with scrollIntoView, which
// returns a promise in current browsers. The same goes for the layout and insertion effects.
const RISKY_EFFECT = /use(?:Layout|Insertion)?Effect\(\s*(?:async\b|\([^)]*\)\s*=>(?!\s*\{))/g;

const riskyEffects = (files: Record<string, string>) =>
  Object.entries(files).flatMap(([path, text]) =>
    [...text.matchAll(RISKY_EFFECT)].map(
      ({ index }) => `${path.replace('../', '')}:${text.slice(0, index).split('\n').length}`,
    ),
  );

describe('effects', () => {
  it('finds the effects that could return something other than their cleanup', () => {
    const lines = [
      // Risky.
      'useEffect(() => element.scrollIntoView(), []);',
      'useLayoutEffect(() =>',
      '  setOpen(false), [path]);',
      'useInsertionEffect(() => insertRule(css), [css]);',
      'useInsertionEffect(async () => {',
      '  await load();',
      '}, []);',
      // Fine.
      'useLayoutEffect(() => {',
      '  measure();',
      '}, []);',
      'useInsertionEffect(() => {',
      '  insertRule(css);',
      '}, [css]);',
      // Risky.
      'useEffect(async () => {',
      '  await load();',
      '}, []);',
      // Fine.
      'useEffect(() => {',
      '  element.focus();',
      '}, []);',
      'useEffect(',
      '  () => {',
      '    return () => stop();',
      '  },',
      '  [],',
      ');',
    ];
    expect(riskyEffects({ 'a.tsx': lines.join('\n') })).toEqual([
      'a.tsx:1',
      'a.tsx:2',
      'a.tsx:4',
      'a.tsx:5',
      'a.tsx:14',
    ]);
  });

  it('are always written with braces, and never async', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(riskyEffects(sources)).toEqual([]);
  });
});
