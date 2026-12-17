<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { page } from '$app/state';
  import { onMount, type Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { apiRequest, jsonBody } from '@core/services/api.service';
  let { children }: { children: Snippet } = $props();
  let drawerOpen = $state(false);
  let query = $state('');
  let expanded = $state(['Everyday']);
  let searchOpen = $state(false);
  let globalQuery = $state('');
  let globalResults = $state<Array<{ id: string; title: string; type: string; href: string }>>([]);
  let globalSearchBusy = $state(false);
  let pendingHabits = $state(0);
  let overduePeople = $state(0);
  let activeFocus = $state<{ id: string; taskId: string; endsAt: number; durationMinutes: number } | null>(null);
  let currentTime = $state(Date.now());
  let quickNoteOpen = $state(false);
  let quickNoteContent = $state('');
  let quickNoteId = $state<string | null>(null);
  let quickNoteStatus = $state('Saved privately');
  let quickNoteTimer: ReturnType<typeof setTimeout>;
  let quickNoteRevision = 1;
  const groups = [{ name: 'Everyday', items: [{ label: 'Tasks', icon: 'check', href: '/tasks' }, { label: 'Calendar', icon: 'calendar', href: '/calendar' }, { label: 'Habits', icon: 'habits', href: '/habits' }, { label: 'Journal', icon: 'journal', href: '/journal' }, { label: 'Notes', icon: 'notes', href: '/notes' }, { label: 'People', icon: 'people', href: '/people' }, { label: 'Mood', icon: 'mood', href: '/mood' }, { label: 'Quick note', icon: 'quicknote', href: '/quick-note' }] }, { name: 'Your space', items: [{ label: 'Logbook', icon: 'check', href: '/logbook' }, { label: 'Areas', icon: 'areas', href: '/areas' }, { label: 'Goals', icon: 'goals', href: '/goals' }, { label: 'Notebooks', icon: 'notes', href: '/notebooks' }, { label: 'Templates', icon: 'quicknote', href: '/journal/templates' }, { label: 'Memories', icon: 'memories', href: '/journal/memories' }, { label: 'Integrations', icon: 'integrations', href: '/integrations' }, { label: 'Settings', icon: 'settings', href: '/settings' }] }];
  const currentTitle = $derived(groups.flatMap((group) => group.items).find((item) => item.href === page.url.pathname)?.label ?? 'Workspace');
  const secondsRemaining = $derived(activeFocus ? Math.max(0, Math.ceil((activeFocus.endsAt - currentTime) / 1000)) : 0);

  /**
  - @author arefin
  - @description Formats the active timer's remaining time as minutes and seconds
  */
  function formatTimer(seconds: number) {
    return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  }

  /**
  - @author arefin
  - @description Filters the navigation tile collection using the current quick search query
  */
  function matching(items: typeof groups[number]['items']) {
    return items.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));
  }

  /**
  - @author arefin
  - @description Toggles a navigation category and preserves its expanded state
  */
  function toggleGroup(name: string) {
    expanded = expanded.includes(name) ? expanded.filter((item) => item !== name) : [...expanded, name];
  }

  /**
  - @author arefin
  - @description Ends the current API session and returns to the sign-in screen
  */
  async function signOut() {
    await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'include' });
    await goto('/signin');
  }

  /**
  - @author arefin
  - @description Completes the active focus session through the task workflow API
  */
  async function completeFocus() {
    if (!activeFocus) return;
    const focusId = activeFocus.id;
    activeFocus = null;
    await apiRequest(`/task-workflows/focus/${focusId}/complete`, { method: 'POST' }).catch(() => undefined);
    loadOverview();
  }

  /**
  - @author arefin
  - @description Cancels the active focus session and refreshes shell status
  */
  async function cancelFocus() {
    if (!activeFocus) return;
    const focusId = activeFocus.id;
    activeFocus = null;
    await apiRequest(`/task-workflows/focus/${focusId}/cancel`, { method: 'POST' }).catch(() => undefined);
    loadOverview();
  }

  /**
  - @author arefin
  - @description Redirects protected workspace views when the API has no active session
  */
  async function checkSession() {
    if (page.url.pathname === '/signin') return;
    try {
      const response = await fetch('/api/auth/get-session', { credentials: 'include' });
      const session = await response.json() as { user?: { id: string } } | null;
      if (!response.ok || !session?.user) await goto('/signin');
    } catch {
      await goto('/signin');
    }
  }

  /**
  - @author arefin
  - @description Loads pending habit and relationship counts for workspace navigation badges
  */
  async function loadOverview() {
    if (page.url.pathname === '/signin') return;
    try {
      const overview = await apiRequest<{ pendingHabitsCount: number; overdueRelationshipsCount: number; activeFocusSession: typeof activeFocus }>('/workspace-sync/overview');
      pendingHabits = overview.pendingHabitsCount;
      overduePeople = overview.overdueRelationshipsCount;
      activeFocus = overview.activeFocusSession;
    } catch {
      pendingHabits = 0;
      overduePeople = 0;
      activeFocus = null;
    }
  }

  /**
  - @author arefin
  - @description Loads the active scratchpad content from the API for quick capture
  */
  async function loadQuickNote() {
    if (page.url.pathname === '/signin') return;
    try {
      const result = await apiRequest<{ items?: Array<{ id: string; content: string; revision: number }> }>('/quick-notes?limit=1');
      const note = result.items?.[0];
      if (note) {
        quickNoteId = note.id;
        quickNoteContent = note.content;
        quickNoteRevision = note.revision;
      }
    } catch {
      quickNoteStatus = 'Connect to save your note';
    }
  }

  /**
  - @author arefin
  - @description Persists scratchpad text through the API and advances its revision
  */
  async function saveQuickNote() {
    if (!quickNoteContent.trim()) return;
    quickNoteStatus = 'Saving…';
    try {
      const payload = { content: quickNoteContent, revision: quickNoteRevision + 1, isEncrypted: false, encryptionNonce: null };
      const result = await apiRequest<{ id?: string; revision?: number }>(quickNoteId ? `/quick-notes/${quickNoteId}` : '/quick-notes', { method: quickNoteId ? 'PATCH' : 'POST', body: jsonBody(payload) });
      quickNoteId = result.id ?? quickNoteId;
      quickNoteRevision = result.revision ?? quickNoteRevision + 1;
      quickNoteStatus = 'Saved privately';
    } catch {
      quickNoteStatus = 'Could not save';
    }
  }

  /**
  - @author arefin
  - @description Promotes the quick note scratchpad into a permanent note or journal entry
  */
  async function promoteQuickNote(target: 'note' | 'journal') {
    if (!quickNoteContent.trim()) return;
    try {
      await saveQuickNote();
      const result = await apiRequest<{ target: string; createdId: string; cleared: boolean }>('/daily-planner/quick-note/promote', { method: 'POST', body: jsonBody({ target, clearAfter: false }) });
      quickNoteStatus = target === 'note' ? 'Promoted to Notes' : 'Promoted to Journal';
      await goto(target === 'note' ? '/notes' : '/journal');
      quickNoteOpen = false;
      void result;
    } catch (cause) {
      quickNoteStatus = cause instanceof Error ? cause.message : 'Could not promote this note';
    }
  }

  /**
  - @author arefin
  - @description Debounces scratchpad changes before saving them through the API
  */
  function scheduleQuickNoteSave() {
    quickNoteStatus = 'Unsaved changes';
    clearTimeout(quickNoteTimer);
    quickNoteTimer = setTimeout(saveQuickNote, 650);
  }

  /**
  - @author arefin
  - @description Searches the authenticated workspace and flattens module results for quick navigation
  */
  async function searchWorkspace() {
    if (globalQuery.trim().length < 2) {
      globalResults = [];
      return;
    }
    globalSearchBusy = true;
    try {
      const result = await apiRequest<Record<string, unknown>>(`/workspace-sync/search?q=${encodeURIComponent(globalQuery.trim())}`);
      const modules = [
        ['tasks', '/tasks', 'Task'],
        ['goals', '/goals', 'Goal'],
        ['notes', '/notes', 'Note'],
        ['journalEntries', '/journal', 'Journal'],
        ['habits', '/habits', 'Habit'],
        ['contacts', '/people', 'Person']
      ] as const;
      globalResults = modules.flatMap(([key, href, type]) => {
        const entries = result[key];
        return Array.isArray(entries) ? entries.map((entry) => {
          const item = entry as { id: string; title?: string; name?: string; firstName?: string };
          return { id: item.id, title: item.title ?? item.name ?? item.firstName ?? type, type, href };
        }) : [];
      });
    } catch {
      globalResults = [];
    } finally {
      globalSearchBusy = false;
    }
  }

  let searchTimer: ReturnType<typeof setTimeout>;

  /**
  - @author arefin
  - @description Debounces global search requests while the user types
  */
  function scheduleGlobalSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(searchWorkspace, 250);
  }

  /**
  - @author arefin
  - @description Handles global navigation shortcuts and search dialog dismissal
  */
  function handleShortcut(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    const isTextEntry = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLElement && event.target.isContentEditable);
    if (event.key === 'Escape') {
      searchOpen = false;
      if (quickNoteOpen) quickNoteOpen = false;
    }
    if ((event.metaKey || event.ctrlKey) && ['k', 'f'].includes(key)) {
      event.preventDefault();
      searchOpen = true;
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === ',') {
      event.preventDefault();
      goto('/settings');
      return;
    }
    if ((event.metaKey || event.ctrlKey) && key === 's') {
      event.preventDefault();
      quickNoteOpen = !quickNoteOpen;
      return;
    }
    if ((event.metaKey || event.ctrlKey) && ['1', '2', '3', '4', '5'].includes(key)) {
      event.preventDefault();
      const route = ({ '1': '/tasks', '2': '/habits', '3': '/journal', '4': '/notes', '5': '/people' } as Record<string, string>)[key];
      if (route) goto(route);
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || isTextEntry) return;
    const routes: Record<string, string> = { t: '/tasks', h: '/habits', j: '/journal', n: '/notes', r: '/people', m: '/mood' };
    const target = routes[key];
    if (target) goto(target);
  }

  $effect(() => {
    if (activeFocus && secondsRemaining === 0) completeFocus();
    if (searchOpen) document.querySelector<HTMLInputElement>('.global-search-box input')?.focus();
  });

  onMount(() => {
    checkSession();
    loadOverview();
    loadQuickNote();
    const interval = setInterval(loadOverview, 30000);
    const clock = setInterval(() => currentTime = Date.now(), 1000);
    return () => {
      clearInterval(interval);
      clearInterval(clock);
      clearTimeout(searchTimer);
      clearTimeout(quickNoteTimer);
    };
  });
</script>

<svelte:window onkeydown={handleShortcut} />
<div class="app-frame">
  {#if drawerOpen}<button class="scrim" aria-label="Close navigation" onclick={() => drawerOpen = false}></button>{/if}
  <aside class:drawer-open={drawerOpen} class="sidebar">
    <div class="brand"><button class="brand-mark" aria-label="Toggle navigation" onclick={() => drawerOpen = !drawerOpen}><span>l</span></button><div><strong>lifetask</strong><small>YOUR LIFE, IN FLOW</small></div><button class="collapse" aria-label="Close navigation" onclick={() => drawerOpen = false}><AppIcon name="close" /></button></div>
    <label class="search"><span><AppIcon name="search" /></span><input bind:value={query} placeholder="Quick search" aria-label="Quick search" /><kbd>⌘ K</kbd></label>
    <nav>{#each groups as group}<section class="nav-group"><button class="group-title" onclick={() => toggleGroup(group.name)}><span>{group.name}</span><span>{#if expanded.includes(group.name)}<AppIcon name="more" size={14} />{:else}<AppIcon name="external" size={14} />{/if}</span></button>{#if expanded.includes(group.name)}<div class="tile-grid">{#each matching(group.items) as item}<a class:active={page.url.pathname === item.href} href={item.href} onclick={() => drawerOpen = false}><span class="tile-icon"><AppIcon name={item.icon} size={20} /></span><span>{item.label}</span>{#if item.label === 'People' && overduePeople > 0}<i>{overduePeople}</i>{/if}{#if item.label === 'Habits' && pendingHabits > 0}<i>{pendingHabits}</i>{/if}</a>{/each}</div>{/if}</section>{/each}</nav>
    <div class="sidebar-bottom"><div class="streak"><span><AppIcon name="memories" /></span><div><strong>You're showing up</strong><small>Every small step counts.</small></div><b>3 <small>day streak</small></b></div><button class="profile" onclick={signOut} title="Sign out"><span class="avatar">A</span><span><strong>Alex Morgan</strong><small>Personal workspace</small></span><span class="profile-more">···</span></button></div>
  </aside>
  <main><header class="topbar"><button class="mobile-menu" aria-label="Open navigation" onclick={() => drawerOpen = true}><AppIcon name="menu" /></button><div class="breadcrumbs"><span>Workspace</span><b>/</b><strong>{currentTitle}</strong></div>{#if activeFocus}<div class="focus-clock"><span><AppIcon name="clock" size={14} /> {formatTimer(secondsRemaining)}</span><button onclick={completeFocus}>Finish</button><button class="clock-cancel" onclick={cancelFocus} aria-label="Cancel focus session"><AppIcon name="close" /></button></div>{/if}<div class="top-actions"><span class="security-status"><AppIcon name="security" size={12} /> Encryption off</span><button class="icon-button" aria-label="Search workspace" onclick={() => searchOpen = true}><AppIcon name="search" /></button><button class="icon-button" aria-label="Open Quick Note" onclick={() => quickNoteOpen = !quickNoteOpen}><AppIcon name="quicknote" /></button><button class="icon-button notification" aria-label="Notifications" onclick={() => goto('/people')}><AppIcon name="people" />{#if overduePeople > 0}<i></i>{/if}</button><span class="top-avatar">A</span></div></header>{@render children()}</main>
</div>
{#if quickNoteOpen}<aside class="quicknote-panel"><header><div><strong>Quick Note</strong><small>Scratchpad · auto-saves</small></div><button aria-label="Close Quick Note" onclick={() => quickNoteOpen = false}><AppIcon name="close" /></button></header><textarea bind:value={quickNoteContent} oninput={scheduleQuickNoteSave} placeholder="Catch a thought before it floats away…"></textarea><footer><span>{quickNoteStatus}</span><div><button onclick={() => promoteQuickNote('note')} disabled={!quickNoteContent.trim()}>Promote to note</button><button onclick={() => promoteQuickNote('journal')} disabled={!quickNoteContent.trim()}>Promote to journal</button><button onclick={saveQuickNote}>Save now</button></div></footer></aside>{/if}
{#if searchOpen}<div class="search-overlay" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) searchOpen = false; }}><div class="search-dialog" role="dialog" aria-modal="true" aria-label="Search your workspace" tabindex="-1"><div class="global-search-box"><span><AppIcon name="search" /></span><input bind:value={globalQuery} oninput={scheduleGlobalSearch} placeholder="Search tasks, notes, goals, people…" /><kbd>ESC</kbd></div>{#if globalSearchBusy}<div class="search-state">Searching your workspace…</div>{:else if globalQuery.length > 1 && !globalResults.length}<div class="search-state">No matches yet. Try another phrase.</div>{:else if globalResults.length}<div class="search-results">{#each globalResults as result (result.type + result.id)}<a href={result.href} onclick={() => searchOpen = false}><span class="result-kind">{result.type}</span><strong>{result.title}</strong><span><AppIcon name="external" size={14} /></span></a>{/each}</div>{:else}<div class="search-state">Type at least two characters to search across your workspace.</div>{/if}<div class="search-foot">Search stays within your account <span>⌘ K</span></div></div></div>{/if}

<style>
:global(*){box-sizing:border-box} :global(body){margin:0;background:#11131a;color:#efeff5;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;-webkit-font-smoothing:antialiased} :global(button),:global(a){font:inherit}.app-frame{min-height:100vh}.sidebar{width:368px;position:fixed;inset:0 auto 0 0;background:#151720;border-right:1px solid #272933;display:flex;flex-direction:column;padding:19px 18px 14px;z-index:5}.brand{height:43px;display:flex;align-items:center;gap:11px;margin-bottom:23px}.brand-mark{width:34px;height:34px;border:1px solid #504b8a;background:#292744;border-radius:10px;color:#aaa4ff;font:italic 25px Georgia;cursor:pointer}.brand-mark span{display:block;transform:translateY(-1px)}.brand strong{display:block;font-size:15px;letter-spacing:-.035em}.brand small{display:block;color:#757787;letter-spacing:.12em;font-size:8px;margin-top:3px}.collapse{display:none;margin-left:auto;background:transparent;border:0;color:#999;font-size:23px}.search{height:39px;display:flex;align-items:center;gap:8px;padding:0 10px;background:#1e2029;border:1px solid #2c2e39;border-radius:8px;color:#9294a4}.search>span{font-size:19px}.search input{min-width:0;flex:1;background:none;border:0;outline:0;color:#eee;font:inherit;font-size:11px}.search input::placeholder{color:#777987}.search kbd{font-size:8px;border:1px solid #393b47;padding:3px 5px;border-radius:4px;color:#858797}.sidebar nav{overflow:auto;flex:1;padding-top:19px}.nav-group{margin-bottom:16px}.group-title{width:100%;background:transparent;border:0;display:flex;justify-content:space-between;color:#8f91a0;font-size:10px;font-weight:680;letter-spacing:.08em;text-transform:uppercase;padding:6px 3px 11px;cursor:pointer}.tile-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.tile-grid a{height:74px;background:#1b1d27;border:1px solid transparent;border-radius:9px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-decoration:none;color:#a9abb8;font-size:10px;position:relative;transition:.16s}.tile-grid a:hover{background:#232531;border-color:#333541;color:#eee}.tile-grid a.active{background:#292743;border-color:#464170;color:#c4c0ff}.tile-icon{font-size:18px;line-height:1;color:#aaa5ff}.tile-grid i{position:absolute;right:11px;top:10px;width:6px;height:6px;border-radius:50%;background:#e7897f}.sidebar-bottom{padding-top:12px}.streak{display:flex;align-items:center;gap:10px;padding:11px;background:#1d1e2b;border:1px solid #2e2c43;border-radius:9px;margin-bottom:12px}.streak>span{font-size:18px;color:#e7ba77}.streak>div{flex:1}.streak strong,.streak small{display:block}.streak strong{font-size:10px;font-weight:600}.streak>div small{font-size:9px;color:#858797;margin-top:4px}.streak>b{font-size:11px;color:#e3b96f;text-align:right}.streak>b small{font-size:8px;color:#858797;font-weight:400}.profile{display:flex;align-items:center;gap:10px;width:100%;border:0;border-top:1px solid #292b35;padding:12px 2px 0;background:transparent;text-align:left;color:#ededf2}.avatar,.top-avatar{height:30px;width:30px;border-radius:50%;background:#514b79;color:#e5e2ff;display:grid;place-items:center;font-size:11px}.profile>span:nth-child(2){flex:1}.profile strong,.profile small{display:block}.profile strong{font-size:10px}.profile small{font-size:9px;color:#858797;margin-top:3px}.profile-more{font-size:16px;color:#888}.app-frame main{margin-left:368px;min-height:100vh}.topbar{height:58px;border-bottom:1px solid #252731;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(22px,5vw,72px);position:sticky;top:0;background:#11131aeF;backdrop-filter:blur(14px);z-index:3}.breadcrumbs{display:flex;gap:11px;align-items:center;color:#858796;font-size:11px}.breadcrumbs b{font-weight:400;color:#4c4e5a}.breadcrumbs strong{color:#dedee7;font-weight:550}.top-actions{display:flex;align-items:center;gap:16px}.security-status{font-size:8px;color:#e6c483;border:1px solid #4a3f2d;background:#29251e;border-radius:15px;padding:5px 8px;white-space:nowrap}.icon-button{background:none;border:0;color:#a1a3b0;font-size:20px;width:36px;height:36px;position:relative}.notification i{position:absolute;right:5px;top:6px;width:5px;height:5px;border-radius:50%;background:#e58279}.top-avatar{width:27px;height:27px}.mobile-menu{display:none;background:transparent;border:0;color:#eee;font-size:18px}.scrim{display:none}@media(max-width:1023px){.sidebar{transform:translateX(-100%);transition:transform .23s ease;width:min(368px,88vw);box-shadow:10px 0 30px #0004}.sidebar.drawer-open{transform:translateX(0)}.collapse,.mobile-menu{display:block}.app-frame main{margin-left:0}.scrim{display:block;position:fixed;inset:0;border:0;background:#07080bb5;z-index:4}.topbar{padding:0 22px}.mobile-menu{margin-left:-7px;margin-right:13px}.breadcrumbs{margin-right:auto}}@media(min-width:1024px){.brand-mark{cursor:pointer}}.tile-grid i{min-width:14px;height:14px;padding:0 3px;display:grid;place-items:center;font-style:normal;font-size:8px;color:#fff}.search-overlay{position:fixed;inset:0;z-index:20;background:#07080bc2;display:flex;justify-content:center;align-items:flex-start;padding:14vh 18px 20px}.search-dialog{width:min(100%,620px);max-height:72vh;background:#191b24;border:1px solid #363844;border-radius:14px;box-shadow:0 28px 90px #0008;overflow:hidden}.global-search-box{height:56px;padding:0 16px;display:flex;gap:11px;align-items:center;border-bottom:1px solid #2b2d38;color:#aaa5ff}.global-search-box input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:#f2f2f6;font:inherit;font-size:13px}.global-search-box kbd,.search-foot span{border:1px solid #3a3c48;border-radius:5px;padding:4px 6px;color:#898b99;font-size:8px}.search-state{padding:27px 18px;text-align:center;color:#9496a4;font-size:11px}.search-results{max-height:48vh;overflow:auto;padding:7px}.search-results a{min-height:48px;padding:0 10px;border-radius:7px;display:flex;align-items:center;gap:12px;text-decoration:none;color:#e4e4ec}.search-results a:hover{background:#292a38}.search-results strong{font-size:11px;font-weight:550;flex:1}.result-kind{width:74px;color:#a7a2ff;font-size:9px}.search-results a>span:last-child{color:#777987}.search-foot{border-top:1px solid #2b2d38;padding:10px 15px;display:flex;align-items:center;justify-content:space-between;color:#858796;font-size:9px}.focus-clock{height:32px;margin-left:auto;margin-right:14px;padding:0 8px;display:flex;align-items:center;gap:8px;border:1px solid #4a4576;background:#25233a;border-radius:7px;color:#c7c2ff;font-size:10px}.focus-clock button{border:0;background:transparent;color:#b8b3ff;font-size:9px}.focus-clock .clock-cancel{font-size:17px;color:#9899a8}.quicknote-panel{position:fixed;top:68px;right:22px;z-index:12;width:min(390px,calc(100vw - 28px));background:#1a1c26;border:1px solid #333541;border-radius:12px;box-shadow:0 20px 60px #0008;overflow:hidden}.quicknote-panel header,.quicknote-panel footer{display:flex;align-items:center;justify-content:space-between;padding:13px 15px}.quicknote-panel header{border-bottom:1px solid #2b2d37}.quicknote-panel header strong,.quicknote-panel header small{display:block}.quicknote-panel header strong{font-size:12px}.quicknote-panel header small{font-size:9px;color:#858797;margin-top:4px}.quicknote-panel header button{background:none;border:0;color:#aaa;font-size:22px}.quicknote-panel textarea{display:block;width:100%;height:190px;padding:14px;border:0;resize:vertical;outline:0;background:transparent;color:#eee;font:italic 14px/1.6 Georgia,serif}.quicknote-panel textarea::placeholder{color:#737585}.quicknote-panel footer{border-top:1px solid #2b2d37;color:#898b9a;font-size:9px}.quicknote-panel footer button{border:0;border-radius:6px;padding:8px 11px;background:#8580ee;color:white;font-size:9px}
</style>
