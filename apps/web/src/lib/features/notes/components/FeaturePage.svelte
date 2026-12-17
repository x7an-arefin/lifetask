<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="notes" title="Notes" eyebrow="YOUR SECOND BRAIN" description="Keep the ideas, references, and details you want to find again." icon="notes" fields={[{ key: 'title', label: 'Note title', type: 'text', required: true }, { key: 'content', label: 'Content', type: 'textarea', required: false }]} />
