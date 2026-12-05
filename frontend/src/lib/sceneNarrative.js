import { buildCompactNarrative } from './compactNarrative';

const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
const sentence = value => {
  const text = clean(value);
  return text ? text + (/[.!?]$/.test(text) ? '' : '.') : '';
};

const STAGE_SENTENCES = {
  'just started': 'The action has only just begun',
  'in the middle': 'The action is already underway',
  'nearly done': 'The action is almost finished',
  interrupted: 'The subject has been interrupted mid-task',
  'finished, still there': 'The task is finished, but the subject lingers in place',
};

function sceneSubjectCount(frame, count) {
  return frame.castValue === 'her and one other' ? Math.max(2, count) : count;
}

// Turn the selected Scene Frame controls into connected prose. Each sentence
// describes the same moment, person, location, clothing and camera setup.
export function buildSceneNarrative(subjects, catalog, compiler, raunch, {motion = '', video = false} = {}) {
  const compact = buildCompactNarrative(subjects, catalog, compiler, raunch);
  const {lead, framing, cast, shared, frame, count:characterCount} = compact.sceneParts;
  const count = sceneSubjectCount(frame, characterCount);
  const selected = key => shared.find(item => item.section === key)?.text || '';
  const tagged = ['sdxl','sdxl_dmd2','pony'].includes(compiler);
  const adjustments = [];
  const soloFrame = ['her alone','her, caught unawares','her, aware of the lens','her, someone just out of frame','hands in frame'].includes(frame.castValue);
  const showFrameCast = !(characterCount > 1 && soloFrame);
  if (characterCount > 1 && soloFrame) adjustments.push('The selected character count takes precedence over the solo Scene Frame cast choice.');
  const frameWardrobeOverrides = !!(frame.wardrobe && cast.some(person => person.wardrobe));
  if (frameWardrobeOverrides) adjustments.push('The Scene Frame outfit takes priority over the character wardrobe for this shot.');
  const opening = video
    ? `One continuous cinematic shot showing exactly ${count} adult ${count === 1 ? 'person' : 'people'}.`
    : count === characterCount
      ? lead.trim()
      : lead.trim().replace(/exactly\s+\d+\s+adult\s+people?/i, `exactly ${count} adult people`);

  const introduction = [];
  if (frame.setting) introduction.push(sentence(`The scene takes place in ${frame.setting}`));
  else if (selected('scene')) introduction.push(sentence(`The scene is situated in ${selected('scene')}`));

  if (frame.cast && showFrameCast) {
    introduction.push(sentence(`The composition shows ${frame.cast}`));
  }

  const people = cast.map(person => {
    const reference = characterCount > 1 ? `Subject ${person.label}` : 'The subject';
    return [
      sentence(`${reference} is ${person.identity}`),
      person.appearance && sentence(`${reference}'s appearance includes ${person.appearance}`),
      person.wardrobe && !frameWardrobeOverrides && sentence(`${reference} wears ${person.wardrobe}`),
      person.pose && sentence(`${reference} holds the selected pose: ${person.pose}`),
      person.details && sentence(`Other selected visible details include ${person.details}`),
    ].filter(Boolean).join(' ');
  });

  const action = frame.activity
    ? sentence(`In this moment, the subject is captured ${frame.activity}`)
    : selected('scenario') && sentence(`The subjects and action share this context: ${selected('scenario')}`);
  const story = [];
  if (action) story.push(action);
  if (frame.stage) story.push(sentence(STAGE_SENTENCES[frame.stageValue] || `The scene captures this stage of the activity: ${frame.stage}`));
  if (frame.wardrobe) story.push(sentence(frameWardrobeOverrides
    ? `For this shot, the subject wears ${frame.wardrobe} instead of the saved character outfit`
    : `The subject is wearing ${frame.wardrobe}`));
  if (frame.focus) story.push(sentence(`The selected camera framing is: ${frame.focus}`));

  if (selected('lighting')) story.push(sentence(`Lighting throughout the scene uses ${selected('lighting')}`));
  if (selected('camera')) story.push(sentence(`The camera is configured with ${selected('camera')}`));
  if (frame.mood) story.push(sentence(`The overall mood feels ${frame.mood}`));
  if (selected('style')) story.push(sentence(`The visual treatment follows ${selected('style')}`));

  const content = [opening, framing, ...introduction, ...people, ...story,
    video && motion.trim() && sentence(`As the shot continues, ${motion.trim()}`),
    video
      ? 'Keep the selected person, outfit, setting and lighting consistent throughout the continuous shot.'
      : 'Show the selected person, activity, clothing and surroundings together in one believable moment, with consistent perspective and lighting.',
  ].filter(Boolean);
  const present = {
    setting:!!(frame.setting || selected('scene')),
    lighting:!!selected('lighting'),
    camera:!!(frame.focus || selected('camera')),
    action:!!(frame.activity || compact.requirements.some(item => item.section === 'pose' && ['action','position','hands','body_language'].includes(item.field)) || selected('scenario') || motion.trim()),
    outfit:!!(frame.wardrobe || cast.some(person => person.wardrobe)),
  };
  return {
    positive:content.join(' '), requirements:compact.requirements, profile:'scene-narrative-v2',
    scenePlan:{version:2, task:video ? 'text-to-video' : 'text-to-image', language:tagged ? 'narrative-with-model-tags' : 'natural-language',
      subjectCount:count, selectedSubjects:cast.length, present, missing:Object.keys(present).filter(key => !present[key]),
      defaults:['consistent perspective and lighting'], references:cast.map(person => person.label),
      story:{setting:frame.setting || selected('scene'), cast:frame.cast, activity:frame.activity, stage:frame.stage,
        wardrobe:frame.wardrobe, cameraFocus:frame.focus, mood:frame.mood}, adjustments},
  };
}
