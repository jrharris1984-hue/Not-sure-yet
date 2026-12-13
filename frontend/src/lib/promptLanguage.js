// Conservative cleanup for generated natural-language prompts. Saved library
// values remain unchanged, and model-specific tag syntax is preserved.
const PHRASE_REPLACEMENTS = [
  [/\bprofessional photo\b/gi, 'professional photograph'],
  [/\bnifty-fifty lens\b/gi, '50mm lens'],
  [/\bextreme close-up shot,?\s*tight framing\b/gi, 'tight close-up framing'],
  [/\bphotorealistic,\s*ultra-detailed,\s*hyperrealistic photography\b/gi, 'detailed photorealistic photograph'],
  [/\bhyperrealistic photography\b/gi, 'photorealistic photograph'],
  [/\bshot at (f\/[\d.]+)\b/gi, 'photographed at $1'],
];

const clean = value => String(value ?? '').replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();

function dedupeDelimited(text) {
  const seen = new Set();
  return text.split(/([,;])/).map((piece, index, parts) => {
    if (/^[,;]$/.test(piece)) return piece;
    const key = clean(piece).toLowerCase();
    if (!key || seen.has(key)) return '';
    seen.add(key);
    return piece;
  }).join('').replace(/\s*([,;])\s*/g, '$1 ').trim();
}

export function normalizePromptLanguage(value, {preserveTags = false} = {}) {
  let text = clean(value);
  if (!text || preserveTags) return text;
  PHRASE_REPLACEMENTS.forEach(([pattern, replacement]) => { text = text.replace(pattern, replacement); });
  return dedupeDelimited(clean(text));
}

export const PROMPT_LANGUAGE_GUIDANCE = {
  standard: 'Use natural language in this order: subject and action, composition, setting, lighting, camera, then style.',
  flux: 'Front-load the subject, action, and composition. Describe edits directly and do not rely on a negative-prompt field.',
  qwen: 'Use a clear visual brief covering subject, action, setting, composition, lighting, and style.',
  tagged: 'Preserve tags, weights, score tokens, and ordering; only remove accidental duplication.',
};
