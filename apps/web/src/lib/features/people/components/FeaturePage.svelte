<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import WorkspaceFeature from '@core/components/WorkspaceFeature.svelte';
</script>

<WorkspaceFeature endpoint="contacts" title="People" eyebrow="STAY CLOSE" description="Make space for the people who make life richer." icon="people" fields={[{ key: 'firstName', label: 'First name', type: 'text', required: true }, { key: 'lastName', label: 'Relationship or last name', type: 'text', required: false }, { key: 'reconnectCadence', label: 'Reconnect cadence', type: 'text', required: false }, { key: 'birthday', label: 'Birthday', type: 'date', required: false }]} />
