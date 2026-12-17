<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="tasks" title="Tasks" eyebrow="FOCUS & EXECUTION" description="Turn good intentions into gentle momentum." icon="check" fields={[{ key: 'title', label: 'Task name', type: 'text', required: true }, { key: 'description', label: 'Notes', type: 'textarea', required: false }, { key: 'estimateMinutes', label: 'Time estimate in minutes', type: 'number', required: false }, { key: 'priority', label: 'Priority from -100 to 100', type: 'number', required: false }]} />
