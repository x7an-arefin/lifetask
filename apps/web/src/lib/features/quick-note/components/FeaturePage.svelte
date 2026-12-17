<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="quick-notes" title="Quick Note" eyebrow="CATCH THE THOUGHT" description="A low-friction place to put it down and come back later." icon="quicknote" fields={[{ key: 'content', label: 'What is on your mind?', type: 'textarea', required: true }]} />
