import { anatomyDetailPrompt, anatomyDetailNegativePrompt, expandPrompt } from './promptMap';
import { compileModelPrompts } from './modelPromptCompilers';
import { buildPromptPriorityPlan } from './promptPriority';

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
  expect(prompt).toContain('deep-brown areola pigmentation around each nipple');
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

test('areola diameter stays independent from breast volume and receives a size guard', () => {
  const small = anatomyDetailPrompt({ areola_size: 'small areolas' });
  const large = anatomyDetailPrompt({ areola_size: 'oversized areolas' });

  expect(small).toContain('small areola diameter');
  expect(small).toContain('independently of breast volume');
  expect(large).toContain('oversized areola diameter');
  expect(large).toContain('spanning much of the visible breast');
  expect(small).not.toBe(large);
  expect(anatomyDetailNegativePrompt({ areola_size: 'small areolas' })).toContain('oversized areolas');
  expect(anatomyDetailNegativePrompt({ areola_size: 'oversized areolas' })).toContain('small areolas');
});

test('compiled prompts carry the areola size guard into the negative prompt', () => {
  const small = compileModelPrompts({
    promptStyle: 'moss_image',
    workflowKind: 'image',
    dna: { identity: { age: 31, gender: 'female' }, wardrobe: { exposure_mode: 'nude' }, intimate: { areola_size: 'small areolas' } },
  });
  const large = compileModelPrompts({
    promptStyle: 'moss_image',
    workflowKind: 'image',
    dna: { identity: { age: 31, gender: 'female' }, wardrobe: { exposure_mode: 'nude' }, intimate: { areola_size: 'oversized areolas' } },
  });

  expect(small.positive).toContain('small areola diameter');
  expect(small.positive).toContain('MOSS ANATOMY PRIORITY');
  expect(small.negative).toContain('oversized areolas');
  expect(large.positive).toContain('oversized areola diameter');
  expect(large.negative).toContain('small areolas');
});

test('MOSS replace-mode recipes keep exposed anatomy controls instead of discarding them', () => {
  const result = compileModelPrompts({
    promptStyle: 'moss_image',
    workflowKind: 'image',
    workflowName: 'MOSS test recipe',
    dna: {
      identity: { age: 31, gender: 'female' },
      wardrobe: { exposure_mode: 'nude' },
      intimate: {
        nipple_size: 'large nipple tips',
        nipple_shape: 'conical nipple tips',
        areola_size: 'wide areolas',
        areola_shape: 'oval areolas',
        areola_color: 'deep brown areolas',
      },
      custom_scene_recipes: { recipe: 'wildcard' },
    },
    promptCatalog: {
      sections: [{
        key: 'custom_scene_recipes',
        exact_fields: true,
        fields: [{
          key: 'recipe', label: 'Recipe', type: 'chips',
          options: [{ value: 'wildcard', label: 'Wildcard', keywords: 'portrait of an adult person, {breast and nipples covered with fabric|breast and nipples are visible}', prompt_mode: 'replace' }],
        }],
      }],
    },
  });

  expect(result.profile).toBe('full-scene-recipe');
  expect(result.positive).toContain('upper chest visibly uncovered');
  expect(result.positive).toContain('NIPPLE TIP SIZE');
  expect(result.positive).toContain('AREOLA DIAMETER');
  expect(result.positive).toContain('deep-brown areola pigmentation');
});

test('exposed anatomy controls are protected as must-match prompt requirements', () => {
  const plan = buildPromptPriorityPlan({
    dna: {
      intimate: {
        nipple_size: 'large nipple tips',
        nipple_shape: 'conical nipple tips',
        areola_size: 'wide areolas',
        areola_shape: 'oval areolas',
        areola_color: 'deep brown areolas',
        areola_detail: 'visible Montgomery glands',
      },
    },
  });

  expect(plan.mustMatch.map(item => item.key)).toEqual(expect.arrayContaining([
    'intimate.nipple_size', 'intimate.nipple_shape', 'intimate.areola_size',
    'intimate.areola_shape', 'intimate.areola_color', 'intimate.areola_detail',
  ]));
});
