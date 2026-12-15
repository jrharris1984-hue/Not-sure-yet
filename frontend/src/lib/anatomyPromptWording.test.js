import { anatomyDetailPrompt, expandPrompt } from './promptMap';
import { compileModelPrompts } from './modelPromptCompilers';

const details = {
  nipple_size: 'large nipple tips',
  nipple_shape: 'conical nipple tips',
  areola_size: 'wide areolas',
  areola_shape: 'oval areolas',
  areola_color: 'deep brown areolas',
  areola_detail: 'visible Montgomery glands',
};

test('breast-detail wording keeps diameter, profile, outline, pigmentation, and texture on separate axes', () => {
  const prompt = anatomyDetailPrompt(details);

  expect(prompt).toContain('NIPPLE TIP SIZE');
  expect(prompt).toContain('large nipple tip diameter');
  expect(prompt).toContain('NIPPLE PROFILE / TIP SHAPE');
  expect(prompt).toContain('conical nipple tip');
  expect(prompt).toContain('AREOLA DIAMETER');
  expect(prompt).toContain('wide areola diameter');
  expect(prompt).toContain('AREOLA OUTLINE / CONTOUR');
  expect(prompt).toContain('oval or elliptical areola outline');
  expect(prompt).toContain('AREOLA PIGMENTATION');
  expect(prompt).toContain('deep-brown pigmentation around each nipple');
  expect(prompt).toContain('AREOLA SURFACE DETAIL');
  expect(prompt).toContain('Montgomery glands');
});

test('legacy combined choices still use precise expanded anatomy wording', () => {
  const prompt = anatomyDetailPrompt({ areolas: 'large brown', nipples: 'small' });

  expect(prompt).toContain('NIPPLE BASELINE');
  expect(prompt).toContain('small nipple tip diameter');
  expect(prompt).toContain('AREOLA BASELINE');
  expect(prompt).toContain('wide areola diameter');
  expect(prompt).toContain('warm brown pigmentation around each nipple');
});

test.each(['standard', 'chroma', 'krea2', 'pony', 'sdxl'])('%s receives labeled expanded anatomy axes', promptStyle => {
  const result = compileModelPrompts({
    promptStyle,
    workflowKind: 'image',
    dna: {
      identity: { age: 31, gender: 'female' },
      wardrobe: { exposure_mode: 'nude' },
      intimate: details,
    },
  });

  expect(result.positive).toContain('NIPPLE TIP SIZE');
  expect(result.positive).toContain('NIPPLE PROFILE / TIP SHAPE');
  expect(result.positive).toContain('AREOLA DIAMETER');
  expect(result.positive).toContain('AREOLA OUTLINE / CONTOUR');
  expect(result.positive).toContain('AREOLA PIGMENTATION');
  expect(result.positive).toContain('AREOLA SURFACE DETAIL');
});

test('representative control choices expand to distinct visual instructions', () => {
  const choices = [
    expandPrompt('intimate', 'nipple_size', 'small nipple tips'),
    expandPrompt('intimate', 'nipple_size', 'large nipple tips'),
    expandPrompt('intimate', 'nipple_shape', 'flat nipples'),
    expandPrompt('intimate', 'nipple_shape', 'prominently projecting nipples'),
    expandPrompt('intimate', 'areola_size', 'small areolas'),
    expandPrompt('intimate', 'areola_size', 'oversized areolas'),
    expandPrompt('intimate', 'areola_color', 'pale pink areolas'),
    expandPrompt('intimate', 'areola_color', 'dark brown areolas'),
  ];

  expect(new Set(choices).size).toBe(choices.length);
});
