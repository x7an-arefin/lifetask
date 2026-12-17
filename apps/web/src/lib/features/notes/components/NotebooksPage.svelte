<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="notebooks" title="Notebooks" eyebrow="A HOME FOR YOUR NOTES" description="Keep your notes organized into calm, easy-to-find spaces." icon="notes" fields={[{ key: 'name', label: 'Notebook name', required: true }]} />
