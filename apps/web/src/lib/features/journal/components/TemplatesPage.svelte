<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="journal-templates" title="Journal templates" eyebrow="GUIDED REFLECTION" description="Save prompts that make it easier to begin writing." icon="journal" fields={[{ key: 'name', label: 'Template name', required: true }, { key: 'content', label: 'Prompt and reflection structure', type: 'textarea' }]} />
