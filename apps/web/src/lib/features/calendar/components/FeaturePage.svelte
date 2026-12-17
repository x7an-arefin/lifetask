<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest, jsonBody } from '@core/services/api.service';
  type CalendarEvent = { id: string; title: string; startAt: number; endAt: number; videoJoinUrl: string | null; meetingNoteId: string | null };
  type TimeBlock = { id: string; itemType: string; itemId: string | null; title: string | null; startMinute: number; durationMinutes: number; status: string; color: string };
  type Task = { id: string; title: string; areaId: string; estimateMinutes: number | null };
  type Plan = { date: string; events: CalendarEvent[]; timeBlocks: TimeBlock[]; nextHabit: { id: string; name: string; loggedCount: number; targetCount: number } | null; pendingHabitsCount: number };
  let date = $state(new Date().toISOString().slice(0, 10));
  let plan = $state<Plan | null>(null);
  let tasks = $state<Task[]>([]);
  let loading = $state(true);
  let saving = $state(false);
  let error = $state('');
  let createOpen = $state(false);
  let title = $state('');
  let selectedTask = $state('');
  let startAt = $state('09:00');
  let duration = $state(25);

  /**
  - @author arefin
  - @description Loads the selected day timeline together with available tasks to schedule
  */
  async function loadDay() {
    loading = true;
    error = '';
    try {
      const [dayPlan, taskList] = await Promise.all([
        apiRequest<Plan>(`/daily-planner/day?date=${date}`),
        apiRequest<{ items?: Task[] }>('/tasks?limit=100')
      ]);
      plan = dayPlan;
      tasks = taskList.items ?? [];
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Your calendar could not be loaded.';
    } finally {
      loading = false;
    }
  }

  /**
  - @author arefin
  - @description Moves the calendar view by one day in either direction
  */
  function changeDate(delta: number) {
    const nextDate = new Date(`${date}T12:00:00`);
    nextDate.setDate(nextDate.getDate() + delta);
    date = nextDate.toISOString().slice(0, 10);
  }

  /**
  - @author arefin
  - @description Creates a time block linked to the selected task or custom calendar title
  */
  async function createBlock(event: SubmitEvent) {
    event.preventDefault();
    saving = true;
    try {
      const task = tasks.find((item) => item.id === selectedTask);
      const [hour, minute] = startAt.split(':').map(Number);
      await apiRequest('/time-blocks', { method: 'POST', body: jsonBody({ itemType: task ? 'task' : 'custom', itemId: task?.id ?? null, title: task?.title ?? title.trim(), blockDate: date, startMinute: hour * 60 + minute, durationMinutes: duration, color: 'violet', status: 'planned', isEncrypted: false, encryptionNonce: null }) });
      createOpen = false;
      title = '';
      selectedTask = '';
      await loadDay();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The time block could not be created.';
    } finally {
      saving = false;
    }
  }

  /**
  - @author arefin
  - @description Removes a time block from the selected day
  */
  async function deleteBlock(block: TimeBlock) {
    try {
      await apiRequest(`/time-blocks/${block.id}`, { method: 'DELETE' });
      await loadDay();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The time block could not be removed.';
    }
  }

  /**
  - @author arefin
  - @description Creates a meeting note linked to a calendar event
  */
  async function createMeetingNote(event: CalendarEvent) {
    try {
      await apiRequest(`/daily-planner/events/${event.id}/meeting-note`, { method: 'POST', body: jsonBody({ title: event.title }) });
      await loadDay();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'A meeting note could not be created.';
    }
  }

  /**
  - @author arefin
  - @description Formats minutes after midnight as a compact clock label
  */
  function timeLabel(minutes: number) {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60));
  }

  const events = $derived(plan?.events ?? []);
  const blocks = $derived(plan?.timeBlocks ?? []);
  $effect(() => { date; loadDay(); });
</script>

<svelte:head><title>Calendar · LifeTask</title></svelte:head>
<div class="calendar-page"><header class="page-head"><div><span class="eyebrow">MAKE TIME FOR WHAT MATTERS</span><h1>Your day, with room to breathe.</h1><p>Time blocks are gentle intentions, not deadlines.</p></div><button class="create" onclick={() => createOpen = true}><AppIcon name="add" /> Plan a block</button></header><div class="day-switch"><button onclick={() => changeDate(-1)} aria-label="Previous day"><AppIcon name="chevron-left" /></button><div><span>{new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date(`${date}T12:00:00`))}</span><small>{date === new Date().toISOString().slice(0,10) ? 'TODAY' : date}</small></div><button onclick={() => changeDate(1)} aria-label="Next day"><AppIcon name="chevron-right" /></button><button class="today-button" onclick={() => date = new Date().toISOString().slice(0,10)}>Today</button></div>{#if error}<div class="error">{error}</div>{/if}<div class="calendar-columns"><section class="timeline"><div class="timeline-heading"><div><span class="eyebrow">YOUR TIMELINE</span><h2>Plan gently.</h2></div><span>{events.length + blocks.length} planned</span></div>{#if loading}<div class="loading">{#each [1,2,3,4,5,6] as item}<i></i>{/each}</div>{:else if events.length || blocks.length}<div class="timeline-list">{#each [...events.map((event) => ({ id: event.id, kind: 'event' as const, title: event.title, start: new Date(event.startAt).getHours() * 60 + new Date(event.startAt).getMinutes(), end: new Date(event.endAt).getHours() * 60 + new Date(event.endAt).getMinutes(), event })), ...blocks.map((block) => ({ id: block.id, kind: 'block' as const, title: block.title ?? 'Time block', start: block.startMinute, end: block.startMinute + block.durationMinutes, block }))].sort((left, right) => left.start - right.start) as item (item.id)}<article class:external={item.kind === 'event'} class="timeline-item"><div class="time-col">{timeLabel(item.start)}<small>{timeLabel(item.end)}</small></div><div class="timeline-mark"></div><div class="item-content"><span>{item.kind === 'event' ? 'CALENDAR EVENT' : 'TIME BLOCK'}</span><strong>{item.title}</strong>{#if item.kind === 'event' && item.event.videoJoinUrl}<a href={item.event.videoJoinUrl} target="_blank" rel="noreferrer">Join meeting </a>{/if}{#if item.kind === 'event'}<button class="mini-action" onclick={() => createMeetingNote(item.event)}>{item.event.meetingNoteId ? 'Open meeting note' : 'Create meeting note'}</button>{:else}<button class="mini-action remove" onclick={() => deleteBlock(item.block)}>Remove block</button>{/if}</div></article>{/each}</div>{:else}<div class="empty"><span><AppIcon name="calendar" /></span><strong>A little open space.</strong><p>Choose a task and give it a calm place in your day.</p><button class="create" onclick={() => createOpen = true}>Plan your first block</button></div>{/if}</section><aside class="day-sidebar"><section class="side-card"><span class="eyebrow">NEXT HABIT</span>{#if plan?.nextHabit}<h3>{plan.nextHabit.name}</h3><p>{plan.nextHabit.loggedCount} of {plan.nextHabit.targetCount} today</p><a href="/habits">Open habit tracker </a>{:else}<h3>You have space for a ritual.</h3><p>{plan?.pendingHabitsCount ?? 0} habits waiting for whenever feels right.</p><a href="/habits">See your habits </a>{/if}</section><section class="side-card quick"><span class="eyebrow">CATCH A THOUGHT</span><h3>Quick Note</h3><p>Keep your focus where you are. Your scratchpad is always one tap away.</p><button onclick={() => document.querySelector<HTMLButtonElement>('[aria-label="Open Quick Note"]')?.click()}>Open scratchpad</button></section><section class="side-card"><span class="eyebrow">CALENDAR CONNECTIONS</span><h3>Bring in your events</h3><p>Connect an ICS, CalDAV, or external calendar from your workspace settings.</p><a href="/settings">Manage connections </a></section></aside></div></div>
{#if createOpen}<div class="overlay"><div role="dialog" aria-modal="true" aria-labelledby="block-title" class="sheet" tabindex="-1"><header><div><span class="eyebrow">MAKE A LITTLE SPACE</span><h2 id="block-title">Plan a time block</h2><p>Choose a task, or give this block its own name.</p></div><button aria-label="Close" onclick={() => createOpen = false}><AppIcon name="close" /></button></header><form onsubmit={createBlock}><label>Choose a task<select bind:value={selectedTask}><option value="">Custom time block</option>{#each tasks as task}<option value={task.id}>{task.title}</option>{/each}</select></label>{#if !selectedTask}<label>What would you like to make time for?<input bind:value={title} placeholder="Focus time" required /></label>{/if}<div class="form-row"><label>Start time<input bind:value={startAt} type="time" required /></label><label>Minutes<input bind:value={duration} type="number" min="5" max="1440" required /></label></div><footer><button type="button" onclick={() => createOpen = false}>Cancel</button><button disabled={saving}>{saving ? 'Saving…' : 'Add to day'}</button></footer></form></div></div>{/if}

<style>
.calendar-page{max-width:1240px;margin:auto;padding:46px clamp(20px,5vw,68px) 55px}.eyebrow{font-size:9px;letter-spacing:.13em;color:#9d98f1;font-weight:700}.page-head{display:flex;justify-content:space-between;align-items:flex-end;gap:18px}.page-head h1{font-size:33px;letter-spacing:-.045em;margin:10px 0 6px}.page-head p{margin:0;color:#9698a5;font-size:12px}.create{height:41px;padding:0 14px;background:#8580ee;border:0;border-radius:8px;color:white;font-size:10px;font-weight:650;white-space:nowrap}.day-switch{display:flex;align-items:center;gap:13px;padding:15px 0;margin:18px 0 16px;border-top:1px solid #2b2d37;border-bottom:1px solid #2b2d37}.day-switch>button:first-child,.day-switch>button:nth-child(3){height:35px;width:35px;border:1px solid #333541;border-radius:8px;background:#1b1d26;color:#d8d8e2;font-size:23px}.day-switch>div{flex:1}.day-switch>div span,.day-switch>div small{display:block}.day-switch>div span{font:italic 18px Georgia}.day-switch>div small{margin-top:4px;color:#8f91a0;font-size:8px;letter-spacing:.12em}.today-button{background:none;border:0;color:#a9a4ff;font-size:10px}.calendar-columns{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(230px,.75fr);gap:14px}.timeline,.side-card{background:#191b24;border:1px solid #2b2d37;border-radius:12px}.timeline{padding:21px}.timeline-heading{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:17px}.timeline-heading h2{font:italic 20px Georgia;margin:7px 0 0}.timeline-heading>span{font-size:9px;color:#8c8e9d}.timeline-list{display:flex;flex-direction:column}.timeline-item{display:grid;grid-template-columns:58px 14px minmax(0,1fr);gap:10px;min-height:84px}.time-col{text-align:right;color:#c6c6d0;font-size:10px;padding-top:4px}.time-col small{display:block;color:#777987;font-size:8px;margin-top:5px}.timeline-mark{position:relative}.timeline-mark:before{content:'';position:absolute;left:6px;top:6px;width:8px;height:8px;border-radius:50%;background:#8d87f0;z-index:1}.timeline-mark:after{content:'';position:absolute;left:9px;top:14px;bottom:0;width:1px;background:#353744}.external .timeline-mark:before{background:#e5bd79}.item-content{margin:0 0 13px;padding:11px 13px;border-radius:9px;border:1px solid #343248;background:#22212f}.external .item-content{border-color:#49402e;background:#25231d}.item-content>span{display:block;color:#a9a4ff;letter-spacing:.1em;font-size:7px}.external .item-content>span{color:#ddbd80}.item-content strong{display:block;margin:6px 0;font-size:11px;font-weight:580}.item-content>a,.mini-action{font-size:9px;color:#aaa5ff;text-decoration:none}.mini-action{display:block;background:transparent;border:0;padding:6px 0 0}.mini-action.remove{color:#999baa}.empty{min-height:270px;display:grid;place-content:center;justify-items:center;text-align:center}.empty>span{font-size:26px;color:#aaa5ff}.empty strong{font:italic 18px Georgia;margin-top:12px}.empty p{font-size:10px;color:#9294a1}.loading i{display:block;height:56px;margin:8px;background:#242630;border-radius:8px;animation:fade 1s infinite alternate}@keyframes fade{to{opacity:.5}}.day-sidebar{display:flex;flex-direction:column;gap:11px}.side-card{padding:17px}.side-card h3{font-size:13px;margin:10px 0 6px}.side-card p{font-size:10px;line-height:1.6;color:#9092a0;margin:0 0 12px}.side-card a,.side-card button{font-size:9px;color:#aaa5ff;text-decoration:none;background:transparent;border:0;padding:0}.quick{background:#22213a;border-color:#393650}.error{padding:10px;background:#322326;color:#efaaa3;border-radius:8px;font-size:10px;margin-bottom:12px}.overlay{position:fixed;inset:0;background:#07080bbb;z-index:15;display:flex;justify-content:flex-end}.sheet{height:100%;width:min(100%,520px);padding:26px;background:#191b24;display:flex;flex-direction:column}.sheet header{display:flex;justify-content:space-between}.sheet header h2{font-size:21px;margin:8px 0 5px}.sheet header p{font-size:10px;color:#9092a0;margin:0}.sheet header button{border:0;background:transparent;color:#aaa;font-size:22px}.sheet form{display:flex;flex-direction:column;gap:17px;margin-top:25px;flex:1}.sheet label{font-size:10px;color:#c8c8d1;flex:1}.sheet input,.sheet select{display:block;width:100%;height:40px;margin-top:7px;padding:0 10px;background:#22242e;border:1px solid #393b47;border-radius:7px;color:#eee;font:inherit}.form-row{display:flex;gap:12px}.sheet footer{margin-top:auto;padding-top:15px;border-top:1px solid #30323c;display:flex;justify-content:flex-end;gap:8px}.sheet footer button{height:39px;padding:0 13px;border:1px solid #3b3d49;border-radius:7px;background:transparent;color:#ddd;font-size:9px}.sheet footer button:last-child{border-color:#8580ee;background:#8580ee;color:white}.sheet footer button:disabled{opacity:.6}@media(max-width:800px){.calendar-columns{grid-template-columns:1fr}.day-sidebar{display:grid;grid-template-columns:repeat(2,1fr)}.day-sidebar .side-card:last-child{grid-column:1/-1}}@media(max-width:560px){.calendar-page{padding:30px 16px}.page-head h1{font-size:27px}.page-head p{max-width:240px;font-size:11px}.page-head .create{padding:0 10px}.timeline{padding:15px 10px}.timeline-item{grid-template-columns:48px 14px minmax(0,1fr);gap:7px}.day-sidebar{grid-template-columns:1fr}.day-sidebar .side-card:last-child{grid-column:auto}}
</style>
