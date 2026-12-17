<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest } from '@core/services/api.service';
  type Entry = { id: string; title: string; areaName: string | null; areaColor: string | null; completedAt: number | null; estimateMinutes: number | null };
  let entries = $state<Entry[]>([]);
  let total = $state(0);
  let search = $state('');
  let busy = $state(true);
  let error = $state('');

  /**
  - @author arefin
  - @description Loads completed task history from the task workflow logbook endpoint
  */
  async function loadLogbook() {
    busy = true;
    try {
      const result = await apiRequest<{ totalCompleted: number; items: Entry[] }>('/task-workflows/logbook?limit=100');
      entries = result.items ?? [];
      total = result.totalCompleted ?? entries.length;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The logbook could not be loaded.';
    } finally {
      busy = false;
    }
  }

  let filtered = $derived(entries.filter((entry) => `${entry.title} ${entry.areaName ?? ''}`.toLowerCase().includes(search.toLowerCase())));
  onMount(loadLogbook);
</script>

<svelte:head><title>Logbook · LifeTask</title></svelte:head>
<div class="logbook"><header><div><span class="eyebrow">LOOK AT WHAT YOU DID</span><h1>Your logbook.</h1><p>Progress is made of small things that you actually did.</p></div><a href="/tasks">Back to tasks </a></header><div class="summary"><span><AppIcon name="check" /></span><div><strong>{total} {total === 1 ? 'task completed' : 'tasks completed'}</strong><small>Every finished thing deserves a little credit.</small></div></div><label class="search"><span><AppIcon name="search" /></span><input bind:value={search} placeholder="Find a completed task" /></label>{#if error}<div class="error">{error}</div>{/if}{#if busy}<div class="entries">{#each [1,2,3,4] as item}<i></i>{/each}</div>{:else if filtered.length}<section class="entries">{#each filtered as entry (entry.id)}<article><span class="check"><AppIcon name="check" /></span><div><strong>{entry.title}</strong><small>{entry.areaName ?? 'Personal'} · {entry.completedAt ? new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(entry.completedAt)) : 'Completed'}{entry.estimateMinutes ? ` · ${entry.estimateMinutes} min` : ''}</small></div><span class="today">DONE</span></article>{/each}</section>{:else}<div class="empty">Nothing in this part of the logbook yet. It will fill with the things you complete.</div>{/if}</div>
<style>
.logbook{max-width:980px;margin:auto;padding:48px clamp(20px,5vw,65px)}header{display:flex;align-items:flex-end;justify-content:space-between;gap:15px}.eyebrow{font-size:9px;color:#9f9af3;letter-spacing:.14em;font-weight:700}h1{font:italic 35px Georgia;margin:11px 0 6px}header p{font-size:11px;color:#9294a2;margin:0}header>a{font-size:9px;color:#aaa5ff;text-decoration:none;white-space:nowrap}.summary{display:flex;align-items:center;gap:12px;margin:24px 0 13px;padding:15px;background:#1b2423;border:1px solid #30463d;border-radius:10px}.summary>span{height:30px;width:30px;display:grid;place-items:center;border-radius:9px;background:#2a443a;color:#93d1ad}.summary strong,.summary small{display:block}.summary strong{font-size:11px}.summary small{font-size:9px;color:#8ea49a;margin-top:4px}.search{height:40px;display:flex;align-items:center;gap:8px;padding:0 12px;background:#191b24;border:1px solid #2c2e39;border-radius:8px;color:#aaa}.search input{flex:1;border:0;outline:0;background:transparent;color:#eee;font:inherit;font-size:10px}.entries{margin-top:12px;background:#191b24;border:1px solid #2c2e39;border-radius:11px;overflow:hidden}.entries article{min-height:67px;padding:12px 16px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #2b2d37}.entries article:last-child{border:0}.check{height:21px;width:21px;border-radius:50%;background:#35325a;color:#b8b3ff;display:grid;place-items:center;font-size:10px}.entries article div{flex:1}.entries strong,.entries small{display:block}.entries strong{font-size:11px;font-weight:550}.entries small{font-size:9px;color:#8d8f9d;margin-top:5px}.today{font-size:8px;letter-spacing:.1em;color:#82c2a0}.entries>i{display:block;height:60px;margin:8px 12px;border-radius:7px;background:#252732;animation:pulse 1s infinite alternate}@keyframes pulse{to{opacity:.5}}.empty{padding:55px 20px;text-align:center;border:1px dashed #393b47;border-radius:10px;margin-top:12px;color:#9294a2;font-size:10px}.error{margin-top:12px;color:#f0aaa3;font-size:10px}@media(max-width:520px){.logbook{padding:32px 16px}h1{font-size:29px}header p{max-width:240px}.today{display:none}}
</style>
