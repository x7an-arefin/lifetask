<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest } from '@core/services/api.service';
  type Memory = { id: string; entryDate: string; year: string; title: string | null; excerpt: string; moodScore: number | null };
  let memories = $state<Memory[]>([]);
  let year = $state(String(new Date().getFullYear()));
  let busy = $state(true);
  let error = $state('');

  /**
  - @author arefin
  - @description Loads happy memory excerpts from the selected year
  */
  async function loadMemories() {
    busy = true;
    try {
      const result = await apiRequest<{ items?: Memory[] }>(`/journal-insights/memories?year=${year}&limit=100`);
      memories = result.items ?? [];
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Memories could not be loaded.';
    } finally {
      busy = false;
    }
  }

  onMount(loadMemories);
</script>

<svelte:head><title>Happy memories · LifeTask</title></svelte:head>
<div class="memories"><span class="eyebrow">MOMENTS WORTH KEEPING</span><h1>A little light, remembered.</h1><p>Small moments count, too.</p><label>Year <input bind:value={year} type="number" min="1900" max="2200" onchange={loadMemories} /></label>{#if error}<div class="error">{error}</div>{/if}{#if busy}<div class="memory-grid">{#each [1,2,3] as item}<div class="skeleton"></div>{/each}</div>{:else if memories.length}<div class="memory-grid">{#each memories as memory (memory.id)}<article><span>{new Intl.DateTimeFormat(undefined,{month:'long',day:'numeric',year:'numeric'}).format(new Date(`${memory.entryDate}T12:00:00`))}</span><h2>{memory.title ?? 'A moment from the day'}</h2><p>{memory.excerpt}</p>{#if memory.moodScore}<small>Mood {memory.moodScore} / 5</small>{/if}<a href="/journal">Open journal entry </a></article>{/each}</div>{:else}<div class="empty">No saved memories in {year} yet. Mark an entry as a happy memory to keep it here.</div>{/if}</div>
<style>
.memories{max-width:1080px;margin:auto;padding:50px clamp(20px,5vw,65px)}.eyebrow{font-size:9px;letter-spacing:.14em;color:#aaa5ff;font-weight:700}.memories h1{font:italic 35px Georgia;margin:12px 0 5px}.memories>p{font-size:11px;color:#9294a0;margin:0 0 22px}.memories>label{font-size:9px;color:#aaa;display:flex;align-items:center;gap:8px;margin-bottom:18px}.memories input{width:100px;background:#20222c;border:1px solid #383a46;border-radius:6px;color:white;padding:7px}.memory-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.memory-grid article,.skeleton,.empty{min-height:180px;padding:18px;background:#191b24;border:1px solid #2c2e39;border-radius:11px}.memory-grid article>span{font-size:9px;color:#aaa5ff}.memory-grid h2{font:italic 18px Georgia;margin:12px 0 7px}.memory-grid p{font:13px/1.6 Georgia,serif;color:#c5c4ce}.memory-grid small{color:#e7c47e;font-size:8px}.memory-grid a{display:block;color:#a9a4ff;font-size:9px;text-decoration:none;margin-top:13px}.skeleton{background:linear-gradient(90deg,#20222c 25%,#2b2d38 50%,#20222c 75%);background-size:200% 100%;animation:shine 1s infinite}@keyframes shine{to{background-position:-200% 0}}.empty{display:grid;place-items:center;color:#9395a2;font-size:11px}.error{color:#f0aaa3;font-size:10px}@media(max-width:700px){.memory-grid{grid-template-columns:1fr}.memories{padding:33px 16px}.memories h1{font-size:28px}}
</style>
