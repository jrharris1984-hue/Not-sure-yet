import { catalogSelection } from './promptCatalog';
import { ageAppearancePrompt, resolveAgeSkin } from './ageAppearance';
import { bustShapePrompt } from "./physiqueControls";
import { gluteSizePrompt } from "@/lib/gluteControls";
import { regionalPhysiquePrompt } from "./physiqueControls";
// Pony V6 XL prompt builder — uses Pony's score_9 quality prefix and booru-style tag weighting.
// Pony expects: score_9, score_8_up, score_7_up, rating_explicit, source_photo (or source_anime), then tag list.
import { expandPrompt } from "@/lib/promptMap";
import { implantVisualPrompt } from "@/lib/implantVisualScale";
import { wardrobeNudity } from "@/lib/wardrobeNudity";
import { intimateAppearancePrompt } from "./intimateAppearance";

// Booru-style tag weighting: wrap phrase in (x:1.3) format
const w = (phrase, weight) => phrase && weight && weight !== 1 ? `(${phrase}:${weight})` : phrase;

// Canonical booru tag mapping for specific DNA values. Anything not mapped falls back to
// the natural-language expansion (which Pony still understands, just less precisely).
const PONY_TAGS = {
  intimate: {
    lactation: {
      "lactating": "lactation, breast_milk",
      "milk drip": "lactation, milk_drip",
      "milk spray": "lactation, milk_spray, spraying_milk",
      "breastfeeding": "breastfeeding, nursing",
      "cow-milked": "cow_print, being_milked, breast_milking",
    },
    squirt: {
      "gushing squirt": "female_ejaculation, squirting",
      "arcing stream": "female_ejaculation, squirting_arc",
      "mid-squirt": "female_ejaculation, squirting",
      "squirting on face": "female_ejaculation, squirt_on_face",
    },
    tears: {
      "mascara tears": "crying, mascara_tears, running_mascara",
      "ugly cry": "crying, ugly_cry",
      "single tear": "single_tear",
      "tear-streaked face": "crying_with_eyes_open, tear_streaked",
    },
    cum_state: {
      "fresh creampie": "creampie, cum_in_pussy",
      "dripping creampie": "cum_drip, creampie, cum_in_pussy",
      "gaping creampie": "gaping, creampie, cum_pool, cum_drip",
      "anal creampie": "anal_creampie, cum_in_ass",
      "cum on face": "cum_on_face, facial",
      "cum on tits": "cum_on_breasts",
      "cum on ass": "cum_on_ass",
      "cum in mouth open display": "cum_in_mouth, tongue_out, cum_pool",
      "cum-covered whole body": "covered_in_cum, cum_everywhere",
    },
  },
  feet: {
    foot_act: {
      "footjob": "footjob, feet_focus",
      "double footjob": "double_footjob",
      "foot worship": "foot_worship, foot_focus",
      "sole licking": "sole_lick, foot_worship, tongue_out",
      "toe sucking": "toe_sucking, foot_worship",
      "foot on face": "foot_on_face, femdom, foot_worship",
      "foot smothering": "foot_smother, femdom",
      "trampling": "trampling, foot_focus",
      "cum on feet": "cum_on_feet, foot_focus",
      "cum on soles": "cum_on_soles, foot_focus",
    },
    sole_presentation: {
      "soles up": "soles, feet_up, foot_focus",
      "sole showcase": "sole_focus, foot_focus",
      "oiled soles": "oiled_soles, wet_feet, foot_focus",
      "dirty soles": "dirty_feet, foot_focus",
      "wrinkled soles": "wrinkled_soles, foot_focus",
    },
  },
  kink: {
    restraint: {
      "rope shibari": "shibari, bondage, rope",
      "hemp bondage": "bondage, rope",
      "leather cuffs": "cuffs, bondage",
      "metal handcuffs": "handcuffs, bondage",
      "spreader bar": "spreader_bar, bondage",
      "hogtie": "hogtie, bondage",
      "suspension": "suspension_bondage, rope, bondage",
      "wrists overhead": "arms_up, bondage, bound_wrists",
      "collar and leash": "collar, leash, pet_play",
      "chastity cage": "chastity, chastity_cage",
      "chastity belt": "chastity_belt",
    },
    gag: {
      "ball gag": "ball_gag, gagged, drool",
      "ring gag": "ring_gag, gagged, tongue_out",
      "tape gag": "tape_gag, gagged",
      "panty gag": "panty_gag, gagged",
      "muzzle": "muzzle, gagged",
    },
    marks: {
      "spanking": "spanking, ass_focus",
      "red handprint": "handprint, red_ass, spanking",
      "welts": "welts, marks",
      "bruises": "bruise",
      "rope marks": "rope_marks",
      "bite marks": "bite_mark",
      "hickeys": "hickey",
    },
    humiliation: {
      "ahegao expression": "ahegao, tongue_out, rolling_eyes",
      "mind-break": "mind_break, ahegao",
      "drooling": "drooling, saliva",
      "puppy hood": "puppy_ears, pet_play",
      "kitten ears and tail plug": "cat_ears, cat_tail, buttplug",
      "collared pet": "collar, pet_play",
      "leash walk": "leash, pet_play, being_led",
      "mascara tears": "crying, mascara_tears",
    },
    orgasm_control: {
      "edged": "edging, denied_orgasm",
      "forced orgasm": "forced_orgasm",
      "overstimulation": "overstimulation, post_orgasm",
      "hitachi torture": "hitachi_magic_wand, forced_orgasm",
    },
    group_kink: {
      "gangbang": "gangbang",
      "double penetration": "double_penetration, 