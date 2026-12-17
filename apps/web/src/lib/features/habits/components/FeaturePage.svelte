<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest, jsonBody } from '@core/services/api.service';
  type Habit = { id: string; name: string; color: string; period: string; targetCount: number; currentStreak: number; recordStreak: number; trackingMode: string; logs: Array<{ id: string; logDate: string; count: number; status: string }> };
  type MatrixGroup = { groupId: string | null; name: string; color: string | null; habits: Habit[] };
  let groups = $state<MatrixGroup[]>([]);
  let dates = $state<string[]>([]);
  let loading = $state(true);
  let saving = $state(false);
  let error = $state('');
  let createOpen = $state(false);
  let habitName = $state('');
  let period = $state('daily');
  let trackingMode = $state('binary');
  let targetCount = $state(1);
  let color = $state('violet');
  const today = new Date().toISOString().slice(0, 10);

  /**
  - @author arefin
  - @description Creates the visible two-week habit matrix from today backwards
  */
  function makeDates() {
    return Array.from({ length: 14 }, (_, index) => {
      const date = new Date(`${today}T12:00:00`);
      date.setDate(date.getDate() - (13 - index));
      return date.toISOString().slice(0, 10);
    });
  }

  /**
  - @author arefin
  - @description Loads grouped habits, streaks, and completion records for the recent two weeks
  */
  async function loadMatrix() {
    loading = true;
    error = '';
    dates = makeDates();
    try {
      const result = await apiRequest<{ groups: MatrixGroup[] }>('/habit-analytics/matrix?' + new URLSearchParams({ startDate: dates[0], endDate: today }));
      groups = result.groups ?? [];
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Your habits could not be loaded.';
    } finally {
      loading = false;
    }
  }

  /**
  - @author arefin
  - @description Records a habit completion or undo action and reloads its current streak
  */
  async function track(habit: Habit, delta: number, skip = false, logDate = today) {
    try {
      await apiRequest(`/habit-analytics/habits/${habit.id}/track`, { method: 'POST', body: jsonBody({ logDate, delta, skip, source: 'manual' }) });
      await loadMatrix();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The habit could not be updated.';
    }
  }

  /**
  - @author arefin
  - @description Creates a daily habit with complete defaults accepted by the API schema
  */
  async function createHabit(event: SubmitEvent) {
    event.preventDefault();
    if (!habitName.trim()) return;
    saving = true;
    try {
      await apiRequest('/habits', { method: 'POST', body: jsonBody({ groupId: null, name: habitName.trim(), description: null, color, period, trackingMode, targetCount, polarity: 'positive', daysOfWeek: '127', scheduledTime: null, timeNeededMinutes: null, reminderTimesJson: null, currentStreak: 0, recordStreak: 0, isArchived: false, sortOrder: groups.reduce((count, group) => count + group.habits.length, 0), isEncrypted: false, encryptionNonce: null }) });
      habitName = '';
      period = 'daily';
      trackingMode = 'binary';
      targetCount = 1;
      createOpen = false;
      await loadMatrix();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The habit could not be created.';
    } finally {
      saving = false;
    }
  }

  /**
  - @author arefin
  - @description Checks whether a habit has a completed log for the requested day
  */
  function isComplete(habit: Habit, date: string) {
    return habit.logs.some((log) => log.logDate === date && log.count > 0 && log.status !== 'skipped');
  }

  /**
  - @author arefin
  - @description Formats a date into the compact weekday and day labels used by the matrix
  */
  function dateLabel(date: string) {
    return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00`));
  }

  onMount(loadMatrix);
</script>

<svelte:head><title>Habits · LifeTask</title><meta name="description" content="Build small rituals and notice your progress over time." /></svelte:head>
<div class="habit-page"><div class="head"><div><span class="eyebrow">SMALL RITUALS, REAL MOMENTUM</span><h1>Habits, at your pace.</h1><p>Consistency can be gentle. See the little ways you are showing up.</p></div><button class="add" onclick={() => createOpen = true}><AppIcon name="add" /> New habit</button></div><div class="overview"><div class="overview-icon"><AppIcon name="habits" size={22} /></div><div><span>READY FOR TODAY</span><strong>{groups.reduce((count, group) => count + group.habits.filter((habit) => !isComplete(habit, today)).length, 0)} little rituals</strong></div><a href="/mood">Check in with yourself </a></div>{#if error}<div class="error">{error}</div>{/if}<section class="matrix-card"><div class="matrix-head"><div><span class="eyebrow">YOUR LAST TWO WEEKS</span><h2>A little adds up.</h2></div><div class="legend"><span></span> Done <i></i> Today</div></div>{#if loading}<div class="loading">{#each [1,2,3,4] as item}<div><span></span><i></i><i></i><i></i></div>{/each}</div>{:else if groups.flatMap((group) => group.habits).length}<div class="matrix-scroll"><div class="date-row"><span class="habit-name-col">HABIT</span>{#each dates as date}<span class:today={date === today} class="date-head" title={date}>{dateLabel(date)}</span>{/each}<span class="streak-head">STREAK</span></div>{#each groups as group (group.groupId ?? group.name)}<div class="group-title">{group.name}</div>{#each group.habits as habit (habit.id)}<div class="habit-row"><div class="habit-name"><span class="habit-color"><AppIcon name="memories" size={14} /></span><div><strong>{habit.name}</strong><small>{habit.period} · target {habit.targetCount}</small></div></div>{#each dates as date}<button class:done={isComplete(habit, date)} class:today-cell={date === today} class="day-cell" aria-label="{habit.name} {date} {isComplete(habit, date) ? 'completed' : 'not completed'}" onclick={() => track(habit, isComplete(habit, date) ? -1 : 1, false, date)}>{#if isComplete(habit, date)}<AppIcon name="check" size={14} />{/if}</button>{/each}<button class="streak" aria-label="Skip today's {habit.name}" onclick={() => track(habit, 0, true)}><span>{habit.currentStreak}</span> <small>days · best {habit.recordStreak}</small></button></div>{/each}{/each}</div><p class="matrix-note">Tap today’s tile to track or undo. Your history is always here, without guilt.</p>{:else}<div class="empty"><span><AppIcon name="habits" size={22} /></span><h2>Start with one small ritual</h2><p>Choose a habit that supports the way you want to feel.</p><button class="add" onclick={() => createOpen = true}>Create your first habit</button></div>{/if}</section><div class="foot-grid"><a href="/mood"><span><AppIcon name="mood" /></span><div><strong>Mood & energy</strong><small>Notice how your routines affect your wellbeing.</small></div><b><AppIcon name="external" size={14} /></b></a><a href="/calendar"><span><AppIcon name="calendar" /></span><div><strong>Make time for habits</strong><small>Give your routines a little room in the day.</small></div><b><AppIcon name="external" size={14} /></b></a></div></div>
{#if createOpen}<div class="overlay"><div role="dialog" aria-modal="true" aria-labelledby="create-title" class="sheet" tabindex="-1"><header><div><span class="eyebrow">A SMALL PROMISE TO YOURSELF</span><h2 id="create-title">Create a habit</h2><p>Keep it simple enough to return to.</p></div><button onclick={() => createOpen = false} aria-label="Close"><AppIcon name="close" /></button></header><form onsubmit={createHabit}><label>What would you like to practice?<input bind:value={habitName} placeholder="Take a short walk" required /></label><div class="habit-options"><label>Repeat<select bind:value={period}><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label><label>Tracking<select bind:value={trackingMode}><option value="binary">Once</option><option value="count">Many times</option></select></label>{#if trackingMode !== 'binary'}<label>Target<input bind:value={targetCount} type="number" min="1" max="1000" /></label>{/if}</div><div class="colors">{#each ['blue','cyan','green','lime','yellow','amber','orange','coral','pink','purple'] as swatch}<button type="button" class:chosen={color === swatch} aria-label="{swatch} habit color" onclick={() => color = swatch}><i class={swatch}></i></button>{/each}</div><footer><button type="button" onclick={() => createOpen = false}>Cancel</button><button disabled={saving}>{saving ? 'Saving…' : 'Create habit'}</button></footer></form></div></div>{/if}

<style>
.habit-page{max-width:1250px;margin:auto;padding:47px clamp(22px,5vw,66px) 55px}.eyebrow{font-size:9px;color:#9893f2;letter-spacing:.14em;font-weight:700}.head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:25px}.head h1{font-size:34px;letter-spacing:-.045em;margin:11px 0 7px}.head p{font-size:12px;color:#9799a6;margin:0}.add{height:42px;padding:0 15px;border:0;border-radius:8px;background:#8580ee;color:#fff;font-size:11px;font-weight:650}.overview{display:flex;align-items:center;gap:13px;padding:17px;background:linear-gradient(110deg,#24223a,#1b1d27);border:1px solid #35334e;border-radius:12px;margin-bottom:17px}.overview-icon{height:38px;width:38px;border-radius:11px;display:grid;place-items:center;background:#35315c;color:#c0bcff;font-size:17px}.overview>div:nth-child(2){flex:1}.overview span,.overview strong{display:block}.overview>div span{font-size:8px;color:#9691f2;letter-spacing:.12em}.overview strong{font-size:13px;margin-top:4px}.overview a{font-size:10px;color:#b4afff;text-decoration:none}.matrix-card{background:#191b24;border:1px solid #2c2e39;border-radius:13px;padding:22px}.matrix-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}.matrix-head h2{font:italic 21px Georgia,serif;margin:7px 0 0}.legend{font-size:9px;color:#9496a4}.legend span,.legend i{display:inline-block;width:8px;height:8px;border-radius:3px;background:#484277;vertical-align:-1px;margin-right:4px}.legend i{background:#a19aff;margin-left:10px}.matrix-scroll{overflow-x:auto}.date-row,.habit-row{display:grid;grid-template-columns:minmax(155px,1.4fr) repeat(14,minmax(27px,1fr)) minmax(50px,.6fr);align-items:center;gap:6px;min-width:760px}.date-row{padding-bottom:11px;border-bottom:1px solid #30323c}.date-head{font-size:8px;color:#747786;text-align:center;white-space:nowrap}.date-head.today{color:#c4c0ff}.habit-name-col,.streak-head{font-size:8px;letter-spacing:.08em;color:#7e8090}.streak-head{text-align:right}.group-title{font-size:9px;letter-spacing:.1em;color:#9691f2;text-transform:uppercase;padding:16px 0 6px}.habit-row{min-height:52px;border-bottom:1px solid #292b35}.habit-name{display:flex;align-items:center;gap:9px;min-width:0}.habit-color{color:#aaa5ff}.habit-name strong,.habit-name small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.habit-name strong{font-size:10px;font-weight:560}.habit-name small{font-size:8px;color:#7d7f8e;margin-top:4px;text-transform:capitalize}.day-cell{width:24px;height:24px;justify-self:center;border:1px solid #353743;border-radius:7px;background:#21232d;color:#fff;font-size:10px;padding:0}.day-cell:disabled{cursor:default;opacity:.7}.day-cell.today-cell{border-color:#615c9b}.day-cell.done{background:#55508b;border-color:#706ab1}.day-cell.done.today-cell{background:#8580ee;border-color:#aaa5ff}.streak{justify-self:end;border:0;background:transparent;color:#e6bf79;font-size:9px}.streak small{color:#777989}.matrix-note{font-size:9px;color:#777987;margin:15px 0 0}.loading>div{height:54px;border-bottom:1px solid #2a2c36;display:flex;align-items:center;gap:10px}.loading span,.loading i{height:9px;width:100px;border-radius:8px;background:#292b36;animation:pulse 1s infinite alternate}.loading i{width:23px;height:23px}@keyframes pulse{to{opacity:.45}}.empty{min-height:260px;display:grid;place-content:center;justify-items:center;text-align:center}.empty>span{font-size:30px;color:#aaa5ff}.empty h2{font:italic 21px Georgia;margin:12px 0 5px}.empty p{font-size:10px;color:#9294a2;margin:0 0 14px}.error{margin-bottom:12px;padding:11px;background:#332326;color:#f0aaa3;border-radius:8px;font-size:10px}.foot-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:14px}.foot-grid a{display:flex;align-items:center;gap:11px;padding:15px;border-radius:10px;background:#191b24;border:1px solid #2a2c37;text-decoration:none;color:#eee}.foot-grid a>span{font-size:18px;color:#a9a4ff}.foot-grid a div{flex:1}.foot-grid strong,.foot-grid small{display:block}.foot-grid strong{font-size:10px}.foot-grid small{font-size:9px;color:#898b9a;margin-top:5px}.foot-grid b{color:#9d99e9;font-size:13px}.overlay{position:fixed;inset:0;z-index:15;background:#07080bbc;display:flex;justify-content:flex-end}.sheet{width:min(100%,520px);height:100%;background:#191b24;padding:25px;display:flex;flex-direction:column}.sheet header{display:flex;justify-content:space-between;align-items:flex-start}.sheet header button{border:0;background:transparent;color:#aaa;font-size:23px}.sheet h2{font-size:22px;margin:9px 0 5px}.sheet p{font-size:11px;color:#9092a0;margin:0}.sheet form{margin-top:25px;display:flex;flex-direction:column;flex:1}.sheet label{font-size:11px;color:#c4c5cf}.sheet input{display:block;width:100%;margin-top:8px;padding:12px;background:#22242e;border:1px solid #393b47;border-radius:8px;color:white;font:inherit}.habit-options{display:flex;gap:10px}.habit-options label{flex:1;font-size:9px;color:#b8bac5}.habit-options select,.habit-options input{display:block;width:100%;height:36px;margin-top:7px;padding:0 8px;background:#22242e;border:1px solid #393b47;border-radius:7px;color:#eee;font:inherit}.colors{display:flex;gap:8px}.colors button{height:31px;width:31px;padding:4px;border:1px solid transparent;border-radius:50%;background:transparent}.colors button.chosen{border-color:#aaa5ff}.colors i{display:block;height:100%;width:100%;border-radius:50%}.colors i.blue{background:#6494ee}.colors i.cyan{background:#56c0d4}.colors i.green{background:#66bd8c}.colors i.lime{background:#b1ce65}.colors i.yellow{background:#e9cf65}.colors i.amber{background:#e6a953}.colors i.orange{background:#e7895d}.colors i.coral{background:#e97d7d}.colors i.pink{background:#dd83b9}.colors i.purple{background:#9c81e5}.sheet footer{margin-top:auto;border-top:1px solid #30323c;padding-top:15px;display:flex;justify-content:flex-end;gap:9px}.sheet footer button{height:40px;padding:0 14px;border-radius:7px;border:1px solid #393b47;background:transparent;color:#ddd;font-size:10px}.sheet footer button:last-child{background:#8580ee;border-color:#8580ee;color:#fff}.sheet footer button:disabled{opacity:.6}@media(max-width:650px){.habit-page{padding:32px 16px}.head h1{font-size:28px}.head p{max-width:250px}.overview{align-items:flex-start}.overview a{max-width:90px;line-height:1.5}.matrix-card{padding:16px 12px}.foot-grid{grid-template-columns:1fr}.matrix-head h2{font-size:18px}}
</style>
