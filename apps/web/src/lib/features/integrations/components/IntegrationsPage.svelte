<script lang="ts">
  import { onMount } from 'svelte';
  import Download from '@lucide/svelte/icons/download';
  import KeyRound from '@lucide/svelte/icons/key-round';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import Mail from '@lucide/svelte/icons/mail';
  import Plus from '@lucide/svelte/icons/plus';
  import Smartphone from '@lucide/svelte/icons/smartphone';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Webhook from '@lucide/svelte/icons/webhook';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { formatDaysAgo } from '@shared/formatters/date';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { IntegrationsService, setIntegrationsService } from '../data_access/integrations.service.svelte';
  import TokenFormSheet from './TokenFormSheet.svelte';

  const service = setIntegrationsService(new IntegrationsService());
  let revokingId = $state<string | null>(null);

  /**
  - @author arefin
  - @description Confirms revocation of a personal access token and resets dialog state
  */
  async function confirmRevoke(): Promise<void> {
    if (!revokingId) return;
    const id = revokingId;
    revokingId = null;
    await service.revoke(id);
  }

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="OPEN PLATFORM"
  title="Integrations & Portability"
  description="One-way encrypted ingest via Access Tokens, Email, Zapier, Apple Shortcuts, and local JSON export."
>
  {#snippet actions()}
    <Button variant="outline" disabled={service.exporting} onclick={() => service.downloadExport()}>
      {#if service.exporting}
        <LoaderCircle class="size-4 animate-spin" />
      {:else}
        <Download class="size-4" />
      {/if}
      Export Backup
    </Button>
    <Button onclick={() => service.openCreate()}>
      <Plus class="size-4" />
      Create Access Token
    </Button>
  {/snippet}
</PageHeader>

{#if service.revealedToken}
  <div class="mb-6 rounded-xl border border-success/40 bg-success/10 p-4 text-sm">
    <p class="font-semibold text-success">New access token — copy it now. It will not be shown again:</p>
    <code class="mt-1 block break-all font-mono text-xs text-foreground">{service.revealedToken}</code>
  </div>
{/if}

<div class="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
  <Card.Root>
    <Card.Header>
      <Card.Title class="flex items-center gap-2 text-sm">
        <Mail class="size-4 text-primary" />
        Email-to-Task
      </Card.Title>
    </Card.Header>
    <Card.Content class="text-xs text-muted-foreground">
      Forward emails to your encrypted ingest webhook to turn inbox action items into tasks.
    </Card.Content>
  </Card.Root>

  <Card.Root>
    <Card.Header>
      <Card.Title class="flex items-center gap-2 text-sm">
        <Webhook class="size-4 text-primary" />
        Zapier & REST API
      </Card.Title>
    </Card.Header>
    <Card.Content class="text-xs text-muted-foreground">
      Push tasks, notes, and contacts from 5,000+ apps using your Access Token and Area ID.
    </Card.Content>
  </Card.Root>

  <Card.Root>
    <Card.Header>
      <Card.Title class="flex items-center gap-2 text-sm">
        <Smartphone class="size-4 text-primary" />
        Apple Shortcuts & Siri
      </Card.Title>
    </Card.Header>
    <Card.Content class="text-xs text-muted-foreground">
      Trigger quick capture from Mac Spotlight, iOS Home Screen, or Apple Watch via Siri.
    </Card.Content>
  </Card.Root>
</div>

{#if service.loading}
  <SkeletonGrid variant="list" count={4} />
{:else if service.tokens.length === 0}
  <EmptyState
    icon={KeyRound}
    title="No access tokens yet"
    description="Generate an Access Token to connect Zapier, Apple Shortcuts, or custom scripts."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreate()}>
        <Plus class="size-4" />
        Create Access Token
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <Card.Root>
    <Card.Header class="border-b border-border/70 pb-3">
      <Card.Title class="text-sm">Personal Access Tokens</Card.Title>
    </Card.Header>
    <Card.Content class="divide-y divide-border/60 p-0">
      {#each service.tokens as token (token.id)}
        <div class="flex items-center justify-between gap-4 px-5 py-3.5">
          <div>
            <p class="text-sm font-medium text-foreground">{token.name}</p>
            <p class="text-xs text-muted-foreground">
              Prefix: <span class="font-mono">{token.tokenPrefix}</span> · Last used: {formatDaysAgo(token.lastUsedAt)}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <Badge variant="secondary">Active</Badge>
            <Button
              size="sm"
              variant="ghost"
              onclick={() => (revokingId = token.id)}
              aria-label="Revoke token"
            >
              <Trash2 class="size-4 text-destructive" />
            </Button>
          </div>
        </div>
      {/each}
    </Card.Content>
  </Card.Root>
{/if}

<AlertDialog.Root open={revokingId !== null} onOpenChange={(open) => { if (!open) revokingId = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Revoke Access Token?</AlertDialog.Title>
    <AlertDialog.Description>
      Any integrations or scripts using this token will lose write access immediately.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmRevoke}>Revoke Token</AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<TokenFormSheet />
