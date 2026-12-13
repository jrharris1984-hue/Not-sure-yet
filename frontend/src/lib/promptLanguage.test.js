import {normalizePromptLanguage} from './promptLanguage';

test('normalizes repetitive camera and photo wording for natural-language prompts', () => {
  expect(normalizePromptLanguage('professional photo, nifty-fifty lens, shot at f/2.8')).toBe('professional photograph, 50mm lens, photographed at f/2.8');
});

test('does not alter tag-oriented model syntax', () => {
  const value = 'score_9, score_8_up, source_photo, photorealistic';
  expect(normalizePromptLanguage(value, {preserveTags:true})).toBe(value);
});
