<script lang="ts">
  import { AnimatePresence, MotionDiv } from '@humanspeak/svelte-motion';
  import { SPRINGS } from '@shared/motion';
  import { Badge } from '@shared/ui/badge';
  import { resolveMoodReaction } from './mood-reactions';

  let {
    moodScore,
    energyScore,
    stressScore,
    emotions = []
  }: {
    moodScore: number;
    energyScore: number;
    stressScore: number;
    emotions?: string[];
  } = $props();

  const hero = $derived(resolveMoodReaction(moodScore, energyScore, stressScore, emotions));
</script>

<div class="relative overflow-hidden rounded-2xl border p-4 transition-colors {hero.glowClass}">
  <div class="flex items-center gap-4">
    <div class="relative flex size-16 shrink-0 items-center justify-center rounded-2xl border border-border/60 bg-background/80 shadow-xs">
      <AnimatePresence mode="wait">
        {#key hero.id}
          {@const HeroEmoji = hero.icon}
          <MotionDiv
            key={hero.id}
            initial={{ opacity: 0, scale: 0.72, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.72, rotate: 8 }}
            transition={SPRINGS.pop}
            class="flex items-center justify-center {hero.colorClass}"
          >
            <HeroEmoji size={38} solid={true} play={true} />
          </MotionDiv>
        {/key}
      </AnimatePresence>
    </div>

    <div class="min-w-0 flex-1 space-y-1.5">
      <div class="flex flex-wrap items-center gap-1.5">
        <p class="text-sm font-semibold text-foreground">{hero.headline}</p>
        <Badge variant="outline" class="text-[10px]">Mood {moodScore}/5</Badge>
        <Badge variant="outline" class="text-[10px]">Energy {energyScore}/5</Badge>
        <Badge variant="outline" class="text-[10px]">Stress {stressScore}/5</Badge>
      </div>
      <p class="text-xs leading-relaxed text-muted-foreground">{hero.prompt}</p>
    </div>
  </div>
</div>
