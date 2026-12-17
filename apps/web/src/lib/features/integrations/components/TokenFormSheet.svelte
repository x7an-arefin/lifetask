<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getIntegrationsService } from '../data_access/integrations.service.svelte';

  const service = getIntegrationsService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title="Create Access Token"
  description="Use personal access tokens for Zapier, Apple Shortcuts, or the LifeTask REST API."
  submitLabel="Create Access Token"
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="flex flex-col gap-2">
    <Label for="token-name">Token Name</Label>
    <Input id="token-name" bind:value={service.formName} placeholder="e.g., Zapier, Apple Shortcuts, CLI" required />
  </div>
</FormSheet>
