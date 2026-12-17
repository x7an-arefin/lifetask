<script lang="ts">
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="goals" title="Goals" eyebrow="A LITTLE AT A TIME" description="Make meaningful progress without losing sight of the bigger picture." icon="goals" fields={[{ key: 'title', label: 'Goal title', type: 'text', required: true }, { key: 'description', label: 'Description', type: 'textarea', required: false }, { key: 'dueDate', label: 'Target date', type: 'date', required: false }, { key: 'status', label: 'Status', type: 'text', required: true }]} />
