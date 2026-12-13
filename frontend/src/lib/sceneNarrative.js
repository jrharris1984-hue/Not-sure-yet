import { buildCompactNarrative } from './compactNarrative';
import { normalizePromptLanguage } from './promptLanguage';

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
export function buildSceneNarrative(subjects, catalog, compiler, raunch, {motion = '', video = false, storyDirection = ''} = {}) {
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

  const setting = frame.setting || selected('scene');
  const castMoment = frame.cast && showFrameCast ? frame.cast : '';
  const introduction = setting
    ? sentence(`The scene is situated in ${setting}${castMoment ? `, with ${castMoment}` : ''}`)
    : castMoment ? sentence(`The frame holds ${castMoment}`) : '';
  const groupComposition = count > 1
    ? count === 2
      ? 'Show both named subjects at the same time, side by side, Subject A on the viewer’s left and Subject B on the viewer’s right. Keep both faces and bodies distinct and unobstructed; neither person is hidden behind the other.'
      : `Show all ${count} named subjects at the same time, arranged with clear space between them so every face and body remains distinct and unobstructed.`
    : '';

  const people = cast.map(person => {
    const reference = characterCount > 1 ? `Subject ${person.label}` : 'The subject';
    return [
      sentence(`${reference} is ${person.identity}${person.appearance ? `, with ${person.appearance}` : ''}`),
      person.wardrobe && !frameWardrobeOverrides && sentence(`${reference} wears ${person.wardrobe}`),
      person.pose && sentence(`The pose keeps ${reference.toLowerCase()} ${person.pose}`),
      person.details && sentence(`Small visible details include ${person.details}`),
    ].filter(Boolean).join(' ');
  });

  const action = frame.activity
    ? sentence(`The image catches the moment: ${frame.activity}`)
    : selected('scenario') && sentence(`The scene follows this shared context: ${selected('scenario')}`);
  const story = [];
  if (action) story.push(action);
  if (storyDirection.trim()) story.push(sentence(storyDirection.trim()));
  if (frame.stage) story.push(sentence(count > 1
    ? `The shared moment is ${frame.stage}`
    : STAGE_SENTENCES[frame.stageValue] || `The action is ${frame.stage}`));
  if (frame.wardrobe) story.push(sentence(frameWardrobeOverrides
    ? `For this shot, ${count > 1 ? 'every subject wears' : 'the subject wears'} ${frame.wardrobe} instead of the saved character outfit`
    : `The outfit is ${frame.wardrobe}`));
  if (frame.focus || selected('camera')) story.push(sentence(`The camera frames ${frame.focus || 'the scene'}${selected('camera') ? ` with ${selected('camera')}` : ''}`));

  if (selected('lighting') || frame.mood || selected('style')) {
    story.push(sentence([selected('lighting') && `Light falls ${selected('lighting')}`,
      frame.mood && `the mood stays ${frame.mood}`,
      selected('style') && `the image carries ${selected('style')}`].filter(Boolean).join('; ')));
  }

  const content = [opening, groupComposition, framing, introduction, ...people, ...story,
    video && motion.trim() && sentence(`As the shot continues, ${motion.trim()}`),
    video
      ? `Keep ${count === 1 ? 'the selected person' : `all ${count} selected people`}, their outfits, setting and lighting consistent throughout the continuous shot.`
      : `Show ${count === 1 ? 'the selected person' : `all ${count} selected people`} with the activity, clothing and surroundings together in one believable moment, with consistent perspective and lighting.`
  ].filter(Boolean);
  const present = {
    setting:!!(frame.setting || selected('scene')),
    lighting:!!selected('lighting'),
    camera:!!(frame.focus || selected('camera')),
    action:!!(frame.activity || compact.requirements.some(item => item.section === 'pose' && ['action','position','hands','body_language'].includes(item.field)) || selected('scenario') || motion.trim()),
    outfit:!!(frame.wardrobe || cast.some(person => person.wardrobe)),
  };
  return {
    positive:normalizePromptLanguage(content.join(' '), {preserveTags:tagged}), requirements:compact.requirements, profile:'scene-narrative-v2',
    scenePlan:{version:2, task:video ? 'text-to-video' : 'text-to-image', language:tagged ? 'narrative-with-model-tags' : 'natural-language',
      subjectCount:count, selectedSubjects:cast.length, present, missing:Object.keys(present).filter(key => !present[key]),
      defaults:['consistent perspective and lighting'], references:cast.map(person => person.label),
      story:{setting:frame.setting || selected('scene'), cast:frame.cast, activity:frame.activity, stage:frame.stage,
        direction:storyDirection.trim(),
        wardrobe:frame.wardrobe, cameraFocus:frame.focus, mood:frame.mood}, adjustments},
  };
}
