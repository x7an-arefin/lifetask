<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { apiRequest, jsonBody } from '@core/services/api.service';
  type Metric = { currentAverage: number | null; previousAverage: number | null; deltaPercent: number | null; sampleCount: number };
  type Summary = { mood: Metric; energy: Metric; stress: Metric; currentSeries: Array<{ date: string; mood: number | null; energy: number | null; stress: number | null }>; mostCommonEmotions: Array<{ slug: string; count: number }> };
  type Emotion = { id: string; name?: string; label?: string; slug: string };
  let summary = $state<Summary | null>(null);
  let emotions = $state<Emotion[]>([]);
  let selectedEmotions = $state<string[]>([]);
  let mood = $state(3);
  let energy = $state(3);
  let stress = $state(3);
  let note = $state('');
  let timeframe = $state('last_7_days');
  let busy = $state(true);
  let saving = $state(false);
  let saved = $state(false);
  let error = $state('');
  const timeframes = [['last_7_days', 'Last 7 days'], ['last_30_days', 'Last 30 days'], ['last_90_days', 'Last 90 days'], ['last_365_days', 'Last year'], ['this_week', 'This week'], ['last_week', 'Last week'], ['this_month', 'This month'], ['last_month', 'Last month'], ['this_year', 'This year'], ['last_year', 'Last year'], ['all_time', 'All time'], ['none', 'Hide charts']];
  const today = new Date().toISOString().slice(0, 10);

  /**
  - @author arefin
  - @description Loads comparative wellbeing metrics and emotion presets from the API
  */
  async function loadData() {
    busy = true;
    error = '';
    try {
      const [metrics, presetResult, checkinResult] = await Promise.all([
        apiRequest<Summary>(`/habit-analytics/wellbeing/summary?timeframe=${timeframe}`),
        apiRequest<{ items?: Emotion[] }>('/emotion-presets?limit=100'),
        apiRequest<{ items?: Array<{ checkinDate: string; moodScore: number | null; energyScore: number | null; stressScore: number | null; emotionsJson: string | null; note: string | null }> }>('/wellbeing-checkins?limit=100')
      ]);
      summary = metrics;
      emotions = presetResult.items ?? [];
      const todayCheckin = checkinResult.items?.find((item) => item.checkinDate === today);
      if (todayCheckin) {
        mood = todayCheckin.moodScore ?? 3;
        energy = todayCheckin.energyScore ?? 3;
        stress = todayCheckin.stressScore ?? 3;
        note = todayCheckin.note ?? '';
        selectedEmotions = todayCheckin.emotionsJson ? JSON.parse(todayCheckin.emotionsJson) as string[] : [];
      }
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Your wellbeing history could not be loaded.';
    } finally {
      busy = false;
    }
  }

  /**
  - @author arefin
  - @description Saves the single daily mood, energy, stress, and emotion snapshot
  */
  async function saveCheckin() {
    saving = true;
    saved = false;
    error = '';
    try {
      await apiRequest('/habit-analytics/wellbeing/upsert', { method: 'POST', body: jsonBody({ checkinDate: today, moodScore: mood, energyScore: energy, stressScore: stress, emotionsJson: JSON.stringify(selectedEmotions), note: note || null, isEncrypted: false }) });
      saved = true;
      await loadData();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Your check-in could not be saved.';
    } finally {
      saving = false;
    }
  }

  /**
  - @author arefin
  - @description Adds or removes an emotion from the current daily reflection
  */
  function toggleEmotion(slug: string) {
    selectedEmotions = selectedEmotions.includes(slug) ? selectedEmotions.filter((item) => item !== slug) : [...selectedEmotions, slug];
  }

  /**
  - @author arefin
  - @description Returns a compact visual bar height for an average rating
  */
  function barHeight(value: number | null) {
    return value === null ? 4 : Math.max(8, Math.round(value * 19));
  }

  $effect(() => { timeframe; loadData(); });
</script>

<svelte:head><title>Mood & wellbeing · LifeTask</title></svelte:head>
<div class="mood-page"><div class="security-warning">Encryption setup is pending. Mood reflections currently reach the API without end-to-end encryption. Avoid sensitive details for now.</div><div class="head"><div><span class="eyebrow">A MOMENT FOR YOU</span><h1>How are you, really?</h1><p>There is no right answer. Just a chance to notice.</p></div><a href="/habits">Back to habits </a></div><section class="checkin"><div class="checkin-title"><span>DAILY REFLECTION</span><small>{new Intl.DateTimeFormat(undefined,{dateStyle:'full'}).format(new Date(`${today}T12:00:00`))}</small></div><div class="ratings">{#each [{ label: 'Mood', value: mood, set: (value: number) => mood = value, icons: ['heart','heart','heart','heart','heart'] },{ label: 'Energy', value: energy, set: (value: number) => energy = value, icons: ['sparkles','sparkles','sparkles','sparkles','sparkles'] },{ label: 'Stress', value: stress, set: (value: number) => stress = value, icons: ['circle','circle','circle','circle','circle'] }] as metric}<div class="rating"><h2>{metric.label}</h2><div class="rating-options">{#each metric.icons as icon, index}<button class:selected={metric.value === index + 1} aria-label="{metric.label} {index + 1} of 5" onclick={() => metric.set(index + 1)}><AppIcon name={icon} size={16} /></button>{/each}</div><div class="range-labels"><span>Low</span><span>High</span></div></div>{/each}</div><div class="emotion-section"><h2>What feelings are here?</h2><div class="emotion-list">{#each emotions.slice(0, 36) as emotion (emotion.id)}<button class:chosen={selectedEmotions.includes(emotion.slug)} onclick={() => toggleEmotion(emotion.slug)}>{emotion.name ?? emotion.label ?? emotion.slug}</button>{/each}{#if !emotions.length}{#each ['Calm','Hopeful','Grateful','Focused','Tired','Anxious','Curious','Content'] as emotion}<button class:chosen={selectedEmotions.includes(emotion.toLowerCase())} onclick={() => toggleEmotion(emotion.toLowerCase())}>{emotion}</button>{/each}{/if}</div></div><label class="note-field"><span>Anything else you want to remember?</span><textarea bind:value={note} placeholder="A word, a reason, a small detail…"></textarea></label><div class="save-row"><span>{saved ? 'Check-in saved for today' : 'One gentle check-in per day'}</span><button onclick={saveCheckin} disabled={saving}>{saving ? 'Saving…' : 'Save today’s check-in'}</button></div></section><section class="analytics"><div class="analytics-head"><div><span class="eyebrow">PATTERNS, NOT PERFORMANCE</span><h2>Your wellbeing over time</h2></div><select bind:value={timeframe} aria-label="Wellbeing timeframe">{#each timeframes as [value, label]}<option {value}>{label}</option>{/each}</select></div>{#if error}<div class="error">{error}</div>{/if}{#if busy}<div class="metrics-grid">{#each [1,2,3,4] as item}<div class="metric-card skeleton"></div>{/each}</div>{:else if timeframe === 'none'}<div class="hidden-charts">Charts hidden. Your check-in history remains saved privately.</div>{:else if summary}<div class="metrics-grid">{#each [{label:'Mood', metric:summary.mood, key:'mood', tint:'violet'}, {label:'Energy',metric:summary.energy,key:'energy',tint:'green'}, {label:'Stress',metric:summary.stress,key:'stress',tint:'coral'}] as card}<article class="metric-card"><span>{card.label}</span><strong>{card.metric.currentAverage?.toFixed(1) ?? '—'}<small> / 5</small></strong><div class="trend">{#each summary.currentSeries as point}<i style={`height:${barHeight(point[card.key as 'mood' | 'energy' | 'stress'])}px`} class={card.tint}></i>{/each}</div><footer><span>{card.metric.sampleCount} check-ins</span><b>{card.metric.deltaPercent === null ? 'No comparison' : `${card.metric.deltaPercent > 0 ? '+' : ''}${card.metric.deltaPercent}% vs prior`}</b></footer></article>{/each}<article class="metric-card common"><span>COMMON FEELINGS</span>{#if summary.mostCommonEmotions.length}<div class="common-tags">{#each summary.mostCommonEmotions.slice(0,5) as emotion}<span>{emotion.slug}<b>{emotion.count}</b></span>{/each}</div>{:else}<p>As you check in, patterns will appear here.</p>{/if}</article></div>{/if}</section></div>

<style>
.security-warning{padding:10px 12px;margin-bottom:16px;background:#30281d;border:1px solid #59482d;border-radius:8px;color:#e8cc96;font-size:9px;line-height:1.5}.mood-page{max-width:1180px;margin:auto;padding:46px clamp(20px,5vw,66px) 60px}.eyebrow{font-size:9px;font-weight:700;letter-spacing:.14em;color:#a29df7}.head{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:23px;gap:15px}.head h1{font-size:34px;letter-spacing:-.045em;margin:10px 0 6px}.head p{font-size:12px;color:#9698a5;margin:0}.head>a{font-size:10px;color:#aaa5ff;text-decoration:none;white-space:nowrap}.checkin,.analytics{border:1px solid #2c2e39;background:#191b24;border-radius:13px;padding:23px;margin-bottom:16px}.checkin-title,.save-row,.analytics-head{display:flex;align-items:center;justify-content:space-between}.checkin-title>span{font-size:9px;letter-spacing:.13em;color:#aaa5ff;font-weight:700}.checkin-title small{font-size:9px;color:#858796}.ratings{display:grid;grid-template-columns:repeat(3,1fr);gap:15px;margin:22px 0}.rating{padding:16px;border-radius:10px;background:#20222c;border:1px solid #2d303b}.rating h2,.emotion-section h2{font-size:11px;margin:0 0 13px;font-weight:600}.rating-options{display:flex;gap:7px}.rating-options button{height:39px;width:39px;border:1px solid #393b48;border-radius:9px;background:#242630;color:#aaaaba;font-size:17px}.rating-options button.selected{border-color:#7771db;background:#363258;color:#d1ceff;transform:translateY(-2px)}.range-labels{display:flex;justify-content:space-between;color:#777987;font-size:8px;margin-top:8px}.emotion-section{margin:19px 0}.emotion-list{display:flex;flex-wrap:wrap;gap:7px}.emotion-list button{padding:7px 10px;border:1px solid #353743;border-radius:18px;background:#20222c;color:#aeb0bc;font-size:9px}.emotion-list button.chosen{background:#333052;border-color:#6963ac;color:#d0ccff}.note-field{display:block;font-size:10px;color:#c4c4cf}.note-field textarea{display:block;width:100%;height:67px;margin-top:8px;padding:11px;resize:vertical;border:1px solid #343642;border-radius:8px;background:#20222c;color:#efeff4;font:inherit;font-size:11px}.note-field textarea::placeholder{color:#777988}.save-row{border-top:1px solid #2c2e38;padding-top:15px;margin-top:14px}.save-row span{font-size:9px;color:#8cc9ad}.save-row button{height:39px;padding:0 14px;border:0;border-radius:7px;background:#8580ee;color:white;font-size:10px;font-weight:600}.save-row button:disabled{opacity:.6}.analytics{padding:22px}.analytics-head{margin-bottom:16px}.analytics-head h2{font-size:17px;margin:7px 0 0}.analytics-head select{height:35px;padding:0 10px;background:#22242e;border:1px solid #373945;border-radius:7px;color:#d3d3dc;font-size:9px}.metrics-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.metric-card{min-height:145px;padding:14px;background:#20222c;border:1px solid #30323d;border-radius:9px}.metric-card>span{font-size:9px;color:#9597a5}.metric-card>strong{display:block;font-size:23px;margin:8px 0}.metric-card>strong small{font-size:9px;color:#858796;font-weight:400}.trend{height:50px;display:flex;align-items:flex-end;gap:4px;border-bottom:1px solid #393b47}.trend i{flex:1;min-width:3px;border-radius:3px 3px 0 0;background:#827be0;opacity:.8}.trend i.green{background:#6eb595}.trend i.coral{background:#de8c81}.metric-card footer{display:flex;justify-content:space-between;gap:4px;margin-top:9px;font-size:8px;color:#7e8090}.metric-card footer b{color:#a8a3f1;font-weight:500}.common{grid-column:1/-1;min-height:100px}.common-tags{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}.common-tags span{padding:7px 9px;border-radius:16px;background:#292744;color:#c7c2ff;font-size:9px}.common-tags b{margin-left:7px;color:#aaa5ff}.common p,.hidden-charts{font-size:10px;color:#8c8e9b}.hidden-charts{padding:20px;background:#20222c;border-radius:9px}.skeleton{height:145px;background:linear-gradient(90deg,#20222c 25%,#292b36 50%,#20222c 75%);background-size:200% 100%;animation:shine 1.2s infinite}@keyframes shine{to{background-position:-200% 0}}.error{font-size:10px;color:#f0aaa3;padding:11px;background:#322326;border-radius:8px;margin-bottom:12px}@media(max-width:850px){.metrics-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.common{grid-column:1/-1}}@media(max-width:600px){.mood-page{padding:32px 16px}.head h1{font-size:28px}.ratings{grid-template-columns:1fr;gap:8px}.rating{padding:12px}.rating-options button{flex:1}.checkin,.analytics{padding:16px}.analytics-head{align-items:flex-start;gap:10px}.analytics-head h2{font-size:15px}.metrics-grid{grid-template-columns:1fr 1fr}.metric-card{padding:11px}.metric-card footer{flex-direction:column}.save-row span{max-width:120px;line-height:1.4}}
</style>
