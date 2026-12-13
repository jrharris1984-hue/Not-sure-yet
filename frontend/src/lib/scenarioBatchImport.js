const clean = value => String(value || '').replace(/\s+/g, ' ').trim();

export function parseScenarioBatchInput(input) {
  const text = String(input || '').replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('Paste scenario titles and prompts first.');
  const lines = text.split(/\r?\n/);
  const scenarioTitle = /^[a-z]{2,4}-\d+\s+·\s+.+$/i;
  const setHeader = /^set\s+[^\r\n]+$/i;
  if (lines.some(line => scenarioTitle.test(line.trim()))) {
    const rows = [];
    let current = null;
    let setName = '';
    const flush = () => {
      if (!current) return;
      const description = clean(current.lines.join(' '));
      if (!description) throw new Error(`Scenario ${rows.length + 1} needs prompt text.`);
      if (description.length > 12000) throw new Error(`Scenario ${rows.length + 1} exceeds the 12,000 character limit.`);
      rows.push(setName ? { name: current.name, description, setName } : { name: current.name, description });
      current = null;
    };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (setHeader.test(line)) { flush(); setName = line; continue; }
      if (scenarioTitle.test(line)) { flush(); current = { name: clean(line).slice(0, 80), lines: [] }; continue; }
      if (current) current.lines.push(line);
    }
    flush();
    if (rows.length > 500) throw new Error('Import between 1 and 500 scenarios at a time.');
    return rows;
  }
  const blocks = text.split(/\r?\n\s*\r?\n/).map(block => block.trim()).filter(Boolean);
  if (!blocks.length || blocks.length > 500) throw new Error('Import between 1 and 500 scenarios at a time.');

  return blocks.map((block, index) => {
    const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length < 2) throw new Error(`Scenario ${index + 1} needs a title line and prompt text.`);
    const name = clean(lines.shift()).slice(0, 80);
    const description = clean(lines.join(' '));
    if (!name || !description) throw new Error(`Scenario ${index + 1} needs a title and prompt text.`);
    if (description.length > 12000) throw new Error(`Scenario ${index + 1} exceeds the 12,000 character limit.`);
    return { name, description };
  });
}

export function scenarioBatchPayloads(input, folderId = '') {
  return parseScenarioBatchInput(input).map(({ name, description }) => ({
    name,
    description,
    folder_id: folderId || '',
    cast_category: 'Uncategorized',
    tags: [],
    count: 1,
    shape: 'Portrait',
    scene_name: 'Use current scene',
    negative_prompt: '',
    selected_lora: {},
    scene_overrides: {},
    workflow_id: '',
    workflow_name: '',
    seed: null,
  }));
}
