import type { PulsoIcon } from 'pulsoicon-svelte';
import BatteryCharging from 'pulsoicon-svelte/icons/battery-charging';
import BatteryLow from 'pulsoicon-svelte/icons/battery-low';
import BatteryMedium from 'pulsoicon-svelte/icons/battery-medium';
import Brain from 'pulsoicon-svelte/icons/brain';
import EmojiSatisfied from 'pulsoicon-svelte/icons/emoji-satisfied';
import EmojiSingRightNote from 'pulsoicon-svelte/icons/emoji-sing-right-note';
import EmojiTalkingAngry from 'pulsoicon-svelte/icons/emoji-talking-angry';
import EmojiTalkingHappy from 'pulsoicon-svelte/icons/emoji-talking-happy';
import EmojiThinkLeft from 'pulsoicon-svelte/icons/emoji-think-left';
import FaceCool from 'pulsoicon-svelte/icons/face-cool';
import FaceCry from 'pulsoicon-svelte/icons/face-cry';
import FaceHeart from 'pulsoicon-svelte/icons/face-heart';
import FaceLaughing from 'pulsoicon-svelte/icons/face-laughing';
import FaceMelting from 'pulsoicon-svelte/icons/face-melting';
import FaceNervous from 'pulsoicon-svelte/icons/face-nervous';
import FaceNeutral from 'pulsoicon-svelte/icons/face-neutral';
import FaceSad from 'pulsoicon-svelte/icons/face-sad';
import FaceSadDizzy from 'pulsoicon-svelte/icons/face-sad-dizzy';
import FaceSlightlySmiling from 'pulsoicon-svelte/icons/face-slightly-smiling';
import FaceSmileBeam from 'pulsoicon-svelte/icons/face-smile-beam';
import FaceWrrr from 'pulsoicon-svelte/icons/face-wrrr';
import Flame from 'pulsoicon-svelte/icons/flame';
import PartyPopper from 'pulsoicon-svelte/icons/party-popper';
import Sparkles from 'pulsoicon-svelte/icons/sparkles';
import Zap from 'pulsoicon-svelte/icons/zap';

export type ScaleKind = 'mood' | 'energy' | 'stress';

export interface ScaleOptionMeta {
  score: number;
  label: string;
  tone: string;
  iconColorClass: string;
  glowClass: string;
  icon: PulsoIcon;
}

export interface EmotionReactionMeta {
  label: string;
  group: 'grounded' | 'tense';
  icon: PulsoIcon;
  tone: string;
}

export const SCALE_REACTIONS: Record<ScaleKind, ScaleOptionMeta[]> = {
  mood: [
    {
      score: 1,
      label: 'Low',
      tone: 'border-rose-500/45 bg-rose-500/15 text-rose-400',
      iconColorClass: 'text-rose-400',
      glowClass: 'bg-rose-500/15',
      icon: FaceCry
    },
    {
      score: 2,
      label: 'Down',
      tone: 'border-orange-500/45 bg-orange-500/15 text-orange-400',
      iconColorClass: 'text-orange-400',
      glowClass: 'bg-orange-500/15',
      icon: FaceSad
    },
    {
      score: 3,
      label: 'Steady',
      tone: 'border-amber-500/45 bg-amber-500/15 text-amber-400',
      iconColorClass: 'text-amber-400',
      glowClass: 'bg-amber-500/15',
      icon: FaceNeutral
    },
    {
      score: 4,
      label: 'Good',
      tone: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400',
      iconColorClass: 'text-emerald-400',
      glowClass: 'bg-emerald-500/15',
      icon: EmojiSatisfied
    },
    {
      score: 5,
      label: 'Great',
      tone: 'border-blue-500/45 bg-blue-500/15 text-blue-400',
      iconColorClass: 'text-blue-400',
      glowClass: 'bg-blue-500/15',
      icon: EmojiTalkingHappy
    }
  ],
  energy: [
    {
      score: 1,
      label: 'Drained',
      tone: 'border-rose-500/45 bg-rose-500/15 text-rose-400',
      iconColorClass: 'text-rose-400',
      glowClass: 'bg-rose-500/15',
      icon: BatteryLow
    },
    {
      score: 2,
      label: 'Low',
      tone: 'border-orange-500/45 bg-orange-500/15 text-orange-400',
      iconColorClass: 'text-orange-400',
      glowClass: 'bg-orange-500/15',
      icon: FaceMelting
    },
    {
      score: 3,
      label: 'Okay',
      tone: 'border-amber-500/45 bg-amber-500/15 text-amber-400',
      iconColorClass: 'text-amber-400',
      glowClass: 'bg-amber-500/15',
      icon: BatteryMedium
    },
    {
      score: 4,
      label: 'Alert',
      tone: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400',
      iconColorClass: 'text-emerald-400',
      glowClass: 'bg-emerald-500/15',
      icon: Zap
    },
    {
      score: 5,
      label: 'Charged',
      tone: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-400',
      iconColorClass: 'text-cyan-400',
      glowClass: 'bg-cyan-500/15',
      icon: BatteryCharging
    }
  ],
  stress: [
    {
      score: 1,
      label: 'Calm',
      tone: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400',
      iconColorClass: 'text-emerald-400',
      glowClass: 'bg-emerald-500/15',
      icon: FaceCool
    },
    {
      score: 2,
      label: 'Light',
      tone: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-400',
      iconColorClass: 'text-cyan-400',
      glowClass: 'bg-cyan-500/15',
      icon: FaceSlightlySmiling
    },
    {
      score: 3,
      label: 'Moderate',
      tone: 'border-amber-500/45 bg-amber-500/15 text-amber-400',
      iconColorClass: 'text-amber-400',
      glowClass: 'bg-amber-500/15',
      icon: EmojiThinkLeft
    },
    {
      score: 4,
      label: 'High',
      tone: 'border-orange-500/45 bg-orange-500/15 text-orange-400',
      iconColorClass: 'text-orange-400',
      glowClass: 'bg-orange-500/15',
      icon: FaceNervous
    },
    {
      score: 5,
      label: 'Overwhelmed',
      tone: 'border-rose-500/45 bg-rose-500/15 text-rose-400',
      iconColorClass: 'text-rose-400',
      glowClass: 'bg-rose-500/15',
      icon: EmojiTalkingAngry
    }
  ]
};

export const EMOTION_REACTIONS: EmotionReactionMeta[] = [
  { label: 'Calm', group: 'grounded', icon: FaceCool, tone: 'text-cyan-400' },
  { label: 'Focused', group: 'grounded', icon: Brain, tone: 'text-primary' },
  { label: 'Grateful', group: 'grounded', icon: FaceHeart, tone: 'text-pink-400' },
  { label: 'Energized', group: 'grounded', icon: Zap, tone: 'text-amber-400' },
  { label: 'Content', group: 'grounded', icon: EmojiSatisfied, tone: 'text-emerald-400' },
  { label: 'Hopeful', group: 'grounded', icon: Sparkles, tone: 'text-sky-400' },
  { label: 'Creative', group: 'grounded', icon: EmojiSingRightNote, tone: 'text-violet-400' },
  { label: 'Proud', group: 'grounded', icon: PartyPopper, tone: 'text-blue-400' },
  { label: 'Relieved', group: 'grounded', icon: FaceSmileBeam, tone: 'text-teal-400' },
  { label: 'Irritable', group: 'tense', icon: EmojiTalkingAngry, tone: 'text-rose-400' },
  { label: 'Overwhelmed', group: 'tense', icon: FaceSadDizzy, tone: 'text-rose-400' },
  { label: 'Anxious', group: 'tense', icon: FaceNervous, tone: 'text-orange-400' },
  { label: 'Tired', group: 'tense', icon: FaceMelting, tone: 'text-amber-400' },
  { label: 'Restless', group: 'tense', icon: FaceWrrr, tone: 'text-orange-400' },
  { label: 'Lonely', group: 'tense', icon: FaceSad, tone: 'text-indigo-400' }
];

const EMOTION_BY_KEY = new Map(
  EMOTION_REACTIONS.map((item) => [item.label.toLowerCase(), item])
);

export interface CompositeReaction {
  id: string;
  headline: string;
  prompt: string;
  icon: PulsoIcon;
  colorClass: string;
  glowClass: string;
}

/**
- @author arefin
- @description Resolves the matching PulsoIcon reaction for a single Mood, Energy, or Stress score
*/
export function getScaleReaction(kind: ScaleKind, score: number | null | undefined): ScaleOptionMeta {
  const list = SCALE_REACTIONS[kind];
  const rounded = Math.max(1, Math.min(5, Math.round(score ?? 3)));
  return list.find((item) => item.score === rounded) ?? list[2];
}

/**
- @author arefin
- @description Returns the PulsoIcon metadata for an emotion tag slug or defaults smoothly
*/
export function getEmotionReaction(emotion: string): EmotionReactionMeta {
  return (
    EMOTION_BY_KEY.get(emotion.trim().toLowerCase()) ?? {
      label: emotion,
      group: 'grounded',
      icon: Sparkles,
      tone: 'text-primary'
    }
  );
}

/**
- @author arefin
- @description Derives a live composite emoji expression and reflective prompt from daily check-in state
*/
export function resolveMoodReaction(
  moodScore: number,
  energyScore: number,
  stressScore: number,
  emotions: string[]
): CompositeReaction {
  const lowered = new Set(emotions.map((item) => item.toLowerCase()));

  if (lowered.has('irritable') || stressScore >= 5) {
    return {
      id: 'heated-overwhelmed',
      headline: stressScore >= 5 ? 'High Pressure / Overwhelmed' : 'Feeling Irritable',
      prompt: 'Name the friction point out loud — getting it into words cools reactivity.',
      icon: EmojiTalkingAngry,
      colorClass: 'text-rose-400',
      glowClass: 'bg-rose-500/20 border-rose-500/35'
    };
  }

  if (lowered.has('anxious') || stressScore === 4) {
    return {
      id: 'tense-anxious',
      headline: 'Carrying Elevated Tension',
      prompt: 'Pick one tiny next step or pause for two slow exhales before deciding.',
      icon: FaceNervous,
      colorClass: 'text-orange-400',
      glowClass: 'bg-orange-500/20 border-orange-500/35'
    };
  }

  if (lowered.has('overwhelmed')) {
    return {
      id: 'mentally-loaded',
      headline: 'Overloaded Bandwidth',
      prompt: 'Consider deferring non-essential tasks to Later for breathing room.',
      icon: FaceSadDizzy,
      colorClass: 'text-rose-400',
      glowClass: 'bg-rose-500/20 border-rose-500/35'
    };
  }

  if (lowered.has('tired') || energyScore === 1) {
    return {
      id: 'low-battery',
      headline: 'Running Low on Fuel',
      prompt: 'Protect recovery time tonight — low energy asks for gentle pacing.',
      icon: FaceMelting,
      colorClass: 'text-amber-400',
      glowClass: 'bg-amber-500/20 border-amber-500/35'
    };
  }

  if (moodScore >= 5 && energyScore >= 4) {
    return {
      id: 'radiant-peak',
      headline: 'Energized & Thriving',
      prompt: 'Channel this clarity into a meaningful milestone or mark a Happy Memory.',
      icon: FaceLaughing,
      colorClass: 'text-blue-400',
      glowClass: 'bg-blue-500/20 border-blue-500/35'
    };
  }

  if (lowered.has('grateful') || moodScore >= 4) {
    return {
      id: 'warm-positive',
      headline: 'Positive & Balanced',
      prompt: 'Capture what clicked today so future-you remembers what fuels your momentum.',
      icon: lowered.has('grateful') ? FaceHeart : EmojiTalkingHappy,
      colorClass: 'text-emerald-400',
      glowClass: 'bg-emerald-500/20 border-emerald-500/35'
    };
  }

  if (moodScore <= 2) {
    const lowScale = getScaleReaction('mood', moodScore);
    return {
      id: `low-${moodScore}`,
      headline: moodScore === 1 ? 'Heavy Low Day' : 'A Bit Down',
      prompt: 'Be kind to yourself today — honest check-ins help spot subtle patterns.',
      icon: lowScale.icon,
      colorClass: lowScale.iconColorClass,
      glowClass: 'bg-orange-500/15 border-orange-500/35'
    };
  }

  if (energyScore >= 5) {
    return {
      id: 'high-flame',
      headline: 'Steady Mind, Charged Body',
      prompt: 'Great focus fuel available — lock in one block on your top priority.',
      icon: Flame,
      colorClass: 'text-cyan-400',
      glowClass: 'bg-cyan-500/15 border-cyan-500/35'
    };
  }

  return {
    id: 'steady-calm',
    headline: 'Steady & Grounded',
    prompt: 'Notice what keeps your baseline centered as you wrap up the day.',
    icon: lowered.has('calm') ? FaceCool : EmojiSatisfied,
    colorClass: 'text-amber-400',
    glowClass: 'bg-amber-500/15 border-amber-500/35'
  };
}
