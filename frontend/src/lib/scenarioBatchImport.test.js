import { parseScenarioBatchInput, scenarioBatchPayloads } from './scenarioBatchImport';

test('parses title and multiline prompt blocks', () => {
  const rows = parseScenarioBatchInput('shot-01 · solo\nA seated portrait.\nWarm window light.\n\nshot-02 · solo\nA standing portrait.');
  expect(rows).toEqual([
    { name: 'shot-01 · solo', description: 'A seated portrait. Warm window light.' },
    { name: 'shot-02 · solo', description: 'A standing portrait.' },
  ]);
});

test('creates save-ready scenario payloads for a folder', () => {
  const [payload] = scenarioBatchPayloads('shot-01\nA prompt.', 'folder-1');
  expect(payload).toMatchObject({ name: 'shot-01', description: 'A prompt.', folder_id: 'folder-1', count: 1 });
});

test('recognizes set headers and scenario ids without requiring blank lines', () => {
  const rows = parseScenarioBatchInput('SET A — GRANNY, SOLO\ngr-01 · solo · 64 · standing\nFirst prompt.\ngr-02 · seated divan\nSecond prompt.\n\nSET B — GRANDMOTHER, MOTHER, DAUGHTER\ngmd-01 · three women · standing\nThree-person prompt.\n\nSET C — IDENTICAL TWINS\ntw-01 · twins · standing\nTwin prompt.');
  expect(rows).toHaveLength(4);
  expect(rows[0]).toMatchObject({ name: 'gr-01 · solo · 64 · standing', setName: 'SET A — GRANNY, SOLO' });
  expect(rows[2]).toMatchObject({ name: 'gmd-01 · three women · standing', setName: 'SET B — GRANDMOTHER, MOTHER, DAUGHTER' });
  expect(rows[3]).toMatchObject({ name: 'tw-01 · twins · standing', setName: 'SET C — IDENTICAL TWINS' });
});
