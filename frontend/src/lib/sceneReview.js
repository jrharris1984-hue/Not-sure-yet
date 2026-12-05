import { catalogControl } from './promptCatalog';
import { buildCompactNarrative } from './compactNarrative';

// A readable snapshot of resolved compiler inputs, not a claim about the image
// or about wording added later by a manual/AI prompt override.
export function buildSceneReview(subjects, catalog, compiler, raunch, {video = false, motion = '', sharedPose = ''} = {}) {
  const {sceneParts} = buildCompactNarrative(subjects, catalog, compiler, raunch);
  const {cast, shared, framing, frame} = sceneParts;
  const characterCount = sceneParts.count;
  const count = frame?.castValue === 'her and one other' ? Math.max(2, characterCount) : characterCount;
  const sections = cast.map(person => ({
    label: count > 1 ? `Subject ${person.label}` : 'Subject',
    details: [person.identity, person.wardrobe && !frame?.wardrobe && `Outfit: ${person.wardrobe}`,
      person.pose && `Pose and framing: ${person.pose}`, person.appearance && `Appearance: ${person.appearance}`,
      person.details && `Visible details: ${person.details}`].filter(Boolean),
  }));
  const context = shared.map(item => `${item.section.charAt(0).toUpperCase() + item.section.slice(1)}: ${item.text}`);
  const story = frame && [
    frame.setting && `Setting: ${frame.setting}`,
    frame.cast && `In-frame cast: ${frame.cast}`,
    frame.activity && `Action: ${frame.activity}`,
    frame.stage && `Moment: ${frame.stage}`,
    frame.wardrobe && `Scene outfit: ${frame.wardrobe}`,
    frame.focus && `Camera focus: ${frame.focus}`,
    frame.mood && `Mood: ${frame.mood}`,
  ].filter(Boolean);
  if (story?.length) context.push(...story);
  if (sharedPose) context.push(`Shared pose: ${sharedPose}`);
  if (framing) context.push(framing);
  if (motion.trim()) context.push(`Motion: ${motion.trim()}`);
  if (context.length) sections.push({label:'Shared scene', details:context});
  const missing = ['scene', 'lighting', 'camera'].filter(key => {
    const hasSharedSelection = shared.some(item => item.section === key && item.text);
    const hasFrameSelection = (key === 'scene' && frame?.setting) || (key === 'camera' && frame?.focus);
    return !hasSharedSelection && !hasFrameSelection;
  });
  const soloFrame = ['her alone','her, caught unawares','her, aware of the lens','her, someone just out of frame','hands in frame'].includes(frame?.castValue);
  const frameAdjustments = [
    characterCount > 1 && soloFrame && 'The selected character count takes precedence over the solo Scene Frame cast choice.',
    frame?.wardrobe && cast.some(person => person.wardrobe) && 'The Scene Frame outfit takes priority over the character wardrobe for this shot.',
  ].filter(Boolean);
  return {version:1, task:video ? 'text-to-video' : 'text-to-image', subject_count:count, sections, aspect_ratio:String(catalogControl(subjects[0]?.dna, 'camera', 'aspect_ratio') || ''), framing:subjects.map(subject => String(catalogControl(subject.dna, 'pose', 'distance') || 'unspecified')),
    missing, adjustments:[...new Set([...subjects.flatMap(subject => (subject.controlNotes || []).map(note => note.text).filter(Boolean)), ...frameAdjustments])]};
}
