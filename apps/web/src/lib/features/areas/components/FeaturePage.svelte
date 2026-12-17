<script lang="ts">
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="areas" title="Areas of life" eyebrow="YOUR LIFE, IN CONTEXT" description="Give the different parts of your life room to grow." icon="areas" fields={[{ key: 'name', label: 'Area name', type: 'text', required: true }, { key: 'description', label: 'Description', type: 'textarea', required: false }, { key: 'workflow', label: 'Workflow: now-later, kanban, priority-list, must-should-want, eisenhower', type: 'text', required: true }, { key: 'wipLimit', label: 'Work-in-progress limit', type: 'number', required: false }]} />
