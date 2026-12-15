import { buildPromptPriorityPlan, prioritizePrompt } from './promptPriority';
import { PHOTO_DETAIL, LIMB_DETAIL } from './photographicGuidance';

test('budget trimming retains each selected complete outfit clause before optional details', () => {
  const dna = {identity:{age:72, gender:'female'}, wardrobe:{outfit_set:'navy pantsuit, white blouse, black shoes', exposure_mode:'slightly revealing'}};
  const plan = buildPromptPriorityPlan({dna});
  const base = '72-year-old adult, female adult subject, studio background, soft illumination, navy pantsuit, white blouse, black shoes, selected outfit remains on and correctly worn, a modest neckline or leg reveal, chest and pelvis remain covered';
  const result = prioritizePrompt(base, plan, 'sdxl', {budgetWords:10});
  for (const phrase of ['navy pantsuit','white blouse','black shoes','selected outfit remains on and correctly worn']) expect(result.positive).toContain(phrase);
  expect(result.positive).not.toContain('studio background');
  expect(dna.wardrobe).not.toHaveProperty('exposure_direction');
});

test('budget trimming keeps shared photographic guidance as complete clauses', () => {
  const result = prioritizePrompt(
    `identity, ${PHOTO_DETAIL}; ${LIMB_DETAIL}`,
    { mustMatch: [], important: [], detail: [] },
    'sdxl',
    { budgetWords: 5 },
  );
  expect(result.positive).toContain(PHOTO_DETAIL);
  expect(result.positive).toContain(LIMB_DETAIL);
});
