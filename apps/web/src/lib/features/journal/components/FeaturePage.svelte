<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest, jsonBody } from '@core/services/api.service';
  type Entry = { id: string; entryDate: string; title: string | null; content: string; isHappyMemory: boolean; wordCount: number };
  type Stats = { totalEntries: number; totalMemories: number; currentStreak: number; monthsJournaling: number; months: Array<{ yearMonth: string; count: number }>; memoryYears: Array<{ year: string; count: number }> };
  type Template = { id: string; name: string; content: string; isDefault: boolean };
  let entries = $state<Entry[]>([]);
  let stats = $state<Stats | null>(null);
  let templates = $state<Template[]>([]);
  let selectedId = $state('');
  let title = $state('');
  let content = $state('');
  let happyMemory = $state(false);
  let loading = $state(true);
  let saving = $state(false);
  let status = $state('Saved privately');
  let error = $state('');
  let saveTimer: ReturnType<typeof setTimeout>;
  let selected = $derived(entries.find((entry) => entry.id === selectedId) ?? null);

  /**
  - @author arefin
  - @description Loads journal entries, reflection metrics, and available writing templates
  */
  async function loadJournal() {
    loading = true;
    try {
      const [entryResult, statsResult, templateResult] = await Promise.all([
        apiRequest<{ items?: Entry[] }>('/journal-entries?limit=100'),
        apiRequest<Stats>('/journal-insights/stats'),
        apiRequest<{ items?: Template[] }>('/journal-templates?limit=100')
      ]);
      entries = entryResult.items ?? [];
      stats = statsResult;
      templates = templateResult.items ?? [];
      const today = new Date().toISOString().slice(0, 10);
      const todayEntry = entries.find((entry) => entry.entryDate === today);
      if (todayEntry) selectEntry(todayEntry);
      else await openToday();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Your journal could not be loaded.';
    } finally {
      loading = false;
    }
  }

  /**
  - @author arefin
  - @description Opens or creates the daily journal entry using the configured reflection template
  */
  async function openToday() {
    try {
      const result = await apiRequest<{ entry: Entry }>('/journal-insights/entries/today', { method: 'POST', body: jsonBody({ applyTemplate: true }) });
      if (!entries.some((entry) => entry.id === result.entry.id)) entries = [result.entry, ...entries];
      selectEntry(result.entry);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Today’s entry could not be opened.';
    }
  }

  /**
  - @author arefin
  - @description Loads an entry's text and memory state into the editor
  */
  function selectEntry(entry: Entry) {
    selectedId = entry.id;
    title = entry.title ?? '';
    content = entry.content;
    happyMemory = entry.isHappyMemory;
  }

  /**
  - @author arefin
  - @description Saves journal edits and refreshes the entry list and reflection metrics
  */
  async function saveEntry() {
    if (!selectedId) return;
    saving = true;
    status = 'Saving…';
    try {
      const words = content.trim().split(/\s+/).filter(Boolean).length;
      await apiRequest(`/journal-entries/${selectedId}`, { method: 'PATCH', body: jsonBody({ title: title || null, content, wordCount: words, isHappyMemory: happyMemory, happyMemoryExcerpt: happyMemory ? content.trim().slice(0, 180) : null }) });
      entries = entries.map((entry) => entry.id === selectedId ? { ...entry, title: title || null, content, wordCount: words, isHappyMemory: happyMemory } : entry);
      status = 'Saved privately';
      const nextStats = await apiRequest<Stats>('/journal-insights/stats');
      stats = nextStats;
    } catch (cause) {
      status = 'Unable to save';
      error = cause instanceof Error ? cause.message : 'Your entry could not be saved.';
    } finally {
      saving = false;
    }
  }

  /**
  - @author arefin
  - @description Schedules a short autosave delay for journal title and content edits
  */
  function scheduleSave() {
    status = 'Unsaved changes';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveEntry, 800);
  }

  /**
  - @author arefin
  - @description Starts a new backfilled entry for the selected calendar day
  */
  async function createForDate(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    if (!input.value) return;
    try {
      const result = await apiRequest<{ entry: Entry }>('/journal-insights/entries/today', { method: 'POST', body: jsonBody({ entryDate: input.value, applyTemplate: true }) });
      if (!entries.some((entry) => entry.id === result.entry.id)) entries = [result.entry, ...entries];
      selectEntry(result.entry);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The selected date could not be opened.';
    }
  }

  /**
  - @author arefin
  - @description Applies a saved writing prompt template to the active journal entry
  */
  function applyTemplate(event: Event) {
    const id = (event.currentTarget as HTMLSelectElement).value;
    const template = templates.find((item) => item.id === id);
    if (template) {
      content = template.content;
      scheduleSave();
    }
  }

  onMount(() => {
    loadJournal();
    return () => clearTimeout(saveTimer);
  });
</script>

<svelte:head><title>Journal · LifeTask</title></svelte:head>
<div class="journal-page"><div class="security-warning">End-to-end encryption is not enabled in the web client yet. Avoid writing sensitive journal content until the vault is ready.</div><header class="page-head"><div><span class="eyebrow">A SOFTER PLACE TO LAND</span><h1>Make space for the day.</h1><p>Some days need a sentence. Some days need more. Both count.</p></div><button class="today-button" onclick={openToday}><AppIcon name="add" /> Today’s entry</button></header><div class="stats-grid"><article><span>ENTRIES</span><strong>{stats?.totalEntries ?? '—'}</strong></article><article><span>HAPPY MEMORIES</span><strong>{stats?.totalMemories ?? '—'}</strong></article><article><span>CURRENT STREAK</span><strong>{stats?.currentStreak ?? '—'} <small>days</small></strong></article><article><span>MONTHS PRESENT</span><strong>{stats?.monthsJournaling ?? '—'}</strong></article></div>{#if error}<div class="error">{error}</div>{/if}<div class="journal-layout"><aside class="entry-list"><div class="list-head"><span class="eyebrow">YOUR RECENT DAYS</span><label class="date-pick"><AppIcon name="add" /><input aria-label="Create entry for date" type="date" onchange={createForDate} /></label></div>{#if loading}<div class="list-skeleton"><i></i><i></i><i></i></div>{:else}{#each entries as entry (entry.id)}<button class:active={selectedId === entry.id} class="entry-link" onclick={() => selectEntry(entry)}><span>{new Intl.DateTimeFormat(undefined,{month:'short',day:'2-digit'}).format(new Date(`${entry.entryDate}T12:00:00`)).toUpperCase()}</span><strong>{entry.title || new Intl.DateTimeFormat(undefined,{weekday:'long'}).format(new Date(`${entry.entryDate}T12:00:00`))}</strong><small>{entry.content.slice(0,65) || 'A fresh page…'}</small>{#if entry.isHappyMemory}<i><AppIcon name="memories" size={12} /> MEMORY</i>{/if}</button>{/each}{/if}<a class="memory-link" href="/journal/memories">Happy memories archive </a><a class="template-link" href="/journal/templates">Edit reflection templates </a></aside><section class="editor"><div class="editor-top"><span class="date-label">{selected ? new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(`${selected.entryDate}T12:00:00`)) : 'Your journal'}</span><label class="memory-toggle"><input type="checkbox" bind:checked={happyMemory} onchange={scheduleSave} />Keep as a happy memory</label></div>{#if loading}<div class="editor-skeleton"><i></i><i></i><i></i></div>{:else if selected}<input class="title-input" bind:value={title} oninput={scheduleSave} placeholder="Give today a name, if you like" /><textarea class="content-input" bind:value={content} oninput={scheduleSave} placeholder="What is on your mind today? It does not need to be polished."></textarea><div class="editor-tools"><select onchange={applyTemplate}><option value="">Use a reflection prompt…</option>{#each templates as template}<option value={template.id}>{template.name}</option>{/each}</select><span>{selected.wordCount} words</span><small>{status}</small><button onclick={saveEntry} disabled={saving}>{saving ? 'Saving…' : 'Save entry'}</button></div>{:else}<div class="empty">Your journal is ready when you are.</div>{/if}</section></div></div>

<style>
.security-warning{padding:10px 12px;margin-bottom:15px;background:#30281d;border:1px solid #59482d;border-radius:8px;color:#e8cc96;font-size:9px;line-height:1.5}.journal-page{max-width:1240px;margin:auto;padding:46px clamp(20px,5vw,66px) 60px}.eyebrow{font-size:9px;letter-spacing:.14em;color:#a09bf4;font-weight:700}.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:22px}.page-head h1{font:italic 34px Georgia,serif;margin:10px 0 6px}.page-head p{font-size:11px;color:#9799a6;margin:0}.today-button{height:39px;padding:0 13px;border:0;border-radius:8px;background:#8580ee;color:white;font-size:10px;white-space:nowrap}.stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-bottom:15px}.stats-grid article{padding:14px;background:#191b24;border:1px solid #2b2d37;border-radius:9px}.stats-grid span{display:block;font-size:8px;letter-spacing:.1em;color:#858796}.stats-grid strong{display:block;margin-top:7px;font-size:20px}.stats-grid small{font-size:9px;color:#9294a2;font-weight:400}.journal-layout{display:grid;grid-template-columns:minmax(205px,.65fr) minmax(0,1.75fr);gap:13px}.entry-list,.editor{background:#191b24;border:1px solid #2b2d37;border-radius:12px}.entry-list{padding:15px;align-self:start;max-height:70vh;overflow:auto}.list-head{display:flex;align-items:center;justify-content:space-between;padding:2px 0 10px}.date-pick{position:relative;color:#aaa5ff;font-size:20px}.date-pick input{position:absolute;inset:0;width:22px;opacity:0;cursor:pointer}.entry-link{display:block;width:100%;text-align:left;padding:11px 9px;border:0;border-left:2px solid transparent;border-radius:6px;background:transparent;color:#eee}.entry-link.active{border-left-color:#8a84ef;background:#232431}.entry-link span,.entry-link strong,.entry-link small,.entry-link i{display:block}.entry-link span{font-size:8px;color:#a29df2;letter-spacing:.1em}.entry-link strong{font:italic 13px Georgia,serif;margin:5px 0}.entry-link small{font-size:9px;line-height:1.4;color:#888a98}.entry-link i{font-style:normal;font-size:7px;color:#e6bf79;margin-top:6px}.memory-link,.template-link{display:block;text-decoration:none;color:#a8a3f2;font-size:9px;padding:11px 7px 0}.template-link{color:#9395a2}.editor{min-height:480px;padding:22px;display:flex;flex-direction:column}.editor-top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2c2e38;padding-bottom:14px}.date-label{font:italic 16px Georgia,serif;color:#dedce8}.memory-toggle{font-size:9px;color:#a4a5b2;display:flex;align-items:center;gap:5px}.memory-toggle input{accent-color:#8781ed}.title-input{margin:20px 0 10px;width:100%;border:0;outline:0;background:transparent;color:#eee;font:italic 25px Georgia,serif}.title-input::placeholder{color:#656775}.content-input{flex:1;min-height:260px;resize:vertical;border:0;outline:0;background:transparent;color:#d7d6e0;font:14px/1.8 Georgia,serif}.content-input::placeholder{color:#777988}.editor-tools{display:flex;align-items:center;gap:9px;border-top:1px solid #2c2e38;padding-top:13px}.editor-tools select{max-width:200px;min-width:0;height:31px;background:#232530;border:1px solid #383a46;border-radius:6px;color:#aaaab7;font-size:8px}.editor-tools span,.editor-tools small{font-size:8px;color:#858796;white-space:nowrap}.editor-tools span{margin-left:auto}.editor-tools button{height:32px;padding:0 10px;border:0;border-radius:6px;background:#8580ee;color:white;font-size:9px;white-space:nowrap}.editor-tools button:disabled{opacity:.6}.error{margin-bottom:12px;padding:10px;border-radius:8px;background:#332326;color:#efa9a3;font-size:10px}.list-skeleton i{display:block;height:44px;margin:8px 0;border-radius:6px;background:#272933}.editor-skeleton i{display:block;height:14px;width:55%;margin:18px 0;border-radius:7px;background:#292b36}.editor-skeleton i:nth-child(2){width:96%;height:170px}.empty{margin:auto;color:#9092a0;font-size:11px}@media(max-width:760px){.journal-layout{grid-template-columns:1fr}.entry-list{max-height:250px}.entry-link{display:inline-block;width:48%;vertical-align:top}.editor{min-height:430px}.stats-grid{grid-template-columns:1fr 1fr}}@media(max-width:520px){.journal-page{padding:30px 15px}.page-head h1{font-size:28px}.page-head p{max-width:250px}.editor{padding:16px}.editor-tools{flex-wrap:wrap}.editor-tools select{max-width:100%;width:100%}.editor-tools span{margin-left:0}}
</style>
