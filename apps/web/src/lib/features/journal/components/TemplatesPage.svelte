<script lang="ts">
  import { onMount } from 'svelte';
  import LayoutTemplate from '@lucide/svelte/icons/layout-template';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { JournalService, setJournalService } from '../data_access/journal.service.svelte';
  import TemplateFormSheet from './TemplateFormSheet.svelte';

  const service = setJournalService(new JournalService());

  onMount(() => {
    service.loadTemplates();
  });
</script>

<PageHeader
  eyebrow="GUIDED REFLECTION"
  title="Journal Templates"
  description="Define reusable Markdown reflection prompts that pre-populate new daily entries."
  serif={true}
>
  {#snippet actions()}
    <Button onclick={() => service.openCreateTemplate()}>
      <Plus class="size-4" />
      New Template
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.templates.length === 0}
  <EmptyState
    icon={LayoutTemplate}
    title="No templates yet"
    description="Add a guided reflection template to remove blank-page friction."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreateTemplate()}>
        <Plus class="size-4" />
        Create First Template
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
    {#each service.templates as tpl (tpl.id)}
      <Card.Root class="flex flex-col justify-between transition-colors hover:border-primary/40">
        <Card.Header class="pb-2">
          <div class="flex items-start justify-between gap-2">
            <Card.Title class="font-reflection text-xl">{tpl.name}</Card.Title>
            <div class="flex shrink-0 items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                aria-label="Edit template"
                onclick={() => service.openEditTemplate(tpl)}
              >
                <Pencil class="size-3.5" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onclick={() => service.deleteTemplate(tpl.id)}
                aria-label="Delete template"
              >
                <Trash2 class="size-4 text-destructive" />
              </Button>
            </div>
          </div>
        </Card.Header>
        <Card.Content>
          <RichTextPreview content={tpl.content} serif={true} class="text-sm" />
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<TemplateFormSheet />
