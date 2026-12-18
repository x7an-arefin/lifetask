<script lang="ts">
  import { onMount } from 'svelte';
  import LayoutTemplate from '@lucide/svelte/icons/layout-template';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { JournalService, setJournalService } from '../data_access/journal.service.svelte';

  const service = setJournalService(new JournalService());

  onMount(() => {
    service.loadTemplates();
  });
</script>

<PageHeader
  eyebrow="GUIDED REFLECTION"
  title="Journal Templates"
  description="Define permanent reflection prompts that pre-populate new daily entries."
  serif={true}
/>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
  <div class="lg:col-span-5">
    <Card.Root>
      <Card.Header>
        <Card.Title>{service.editingTemplate ? 'Edit Template' : 'Create Template'}</Card.Title>
      </Card.Header>
      <Card.Content>
        <form onsubmit={(event) => service.createTemplate(event)} class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <Label for="tpl-name">Template Name</Label>
            <Input id="tpl-name" bind:value={service.newTemplateName} placeholder="Evening Shutdown" required />
          </div>
          <div class="flex flex-col gap-2">
            <Label for="tpl-prompt">Reflection Prompts</Label>
            <Textarea
              id="tpl-prompt"
              bind:value={service.newTemplatePrompt}
              placeholder="1. What are you grateful for today?&#10;2. What was the hardest part of your day?"
              required
            />
          </div>
          <Button type="submit" disabled={service.isSubmitting}>
            {#if service.isSubmitting}
              <LoaderCircle class="size-4 animate-spin" />
            {:else}
              <Plus class="size-4" />
            {/if}
            Save Template
          </Button>
          {#if service.editingTemplate}
            <Button type="button" variant="ghost" onclick={() => { service.editingTemplate = null; service.newTemplateName = ''; service.newTemplatePrompt = ''; }}>Cancel</Button>
          {/if}
        </form>
      </Card.Content>
    </Card.Root>
  </div>

  <div class="lg:col-span-7">
    {#if service.loading}
      <SkeletonGrid variant="list" count={4} />
    {:else if service.templates.length === 0}
      <EmptyState
        icon={LayoutTemplate}
        title="No templates yet"
        description="Add a guided reflection template to remove blank-page friction."
      />
    {:else}
      <div class="flex flex-col gap-3">
        {#each service.templates as tpl (tpl.id)}
          <Card.Root>
            <Card.Header class="pb-2">
              <div class="flex items-center justify-between">
                <Card.Title>{tpl.name}</Card.Title>
                <Button size="sm" variant="ghost" aria-label="Edit template" onclick={() => { service.editingTemplate = tpl.id; service.newTemplateName = tpl.name; service.newTemplatePrompt = tpl.content; }}>Edit</Button>
                <Button size="sm" variant="ghost" disabled={service.editingTemplate === tpl.id} onclick={() => service.deleteTemplate(tpl.id)} aria-label="Delete template">
                  <Trash2 class="size-4 text-destructive" />
                </Button>
              </div>
            </Card.Header>
            <Card.Content>
              <p class="whitespace-pre-wrap text-xs text-muted-foreground">{tpl.content}</p>
            </Card.Content>
          </Card.Root>
        {/each}
      </div>
    {/if}
  </div>
</div>
