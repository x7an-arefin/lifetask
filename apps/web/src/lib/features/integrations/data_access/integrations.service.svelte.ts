import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { integrationsApiService } from './integrations-api.service';
import { tokenFormSchema, type AccessTokenItem } from './integrations.model';

export class IntegrationsService {
  tokens = $state<AccessTokenItem[]>([]);
  revealedToken = $state('');
  loading = $state(true);
  isSubmitting = $state(false);
  exporting = $state(false);
  sheetOpen = $state(false);
  formName = $state('');

  /**
  - @author arefin
  - @description Loads personal access tokens for automation and API integrations
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      this.tokens = await integrationsApiService.listTokens();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load access tokens');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new access token
  */
  openCreate(): void {
    this.formName = '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and creates a new access token
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = tokenFormSchema.safeParse({ name: this.formName });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Token name is required');
      return;
    }

    this.isSubmitting = true;
    try {
      const result = await integrationsApiService.createToken(parsed.data.name);
      this.revealedToken = result.plainTextToken ?? '';
      if (this.revealedToken) {
        await navigator.clipboard?.writeText(this.revealedToken).catch(() => undefined);
      }
      this.sheetOpen = false;
      toast.success('Access token created');
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to create token');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Revokes an access token
  */
  async revoke(id: string): Promise<void> {
    try {
      await integrationsApiService.revokeToken(id);
      this.tokens = this.tokens.filter((item) => item.id !== id);
      toast.success('Access token revoked');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to revoke token');
    }
  }

  /**
  - @author arefin
  - @description Downloads a local JSON backup of the workspace
  */
  async downloadExport(): Promise<void> {
    this.exporting = true;
    try {
      const data = await integrationsApiService.exportWorkspace();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `lifetask-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success('Workspace exported');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Export failed');
    } finally {
      this.exporting = false;
    }
  }
}

export const [getIntegrationsService, setIntegrationsService] = createContext<IntegrationsService>();
