import { apiRequest, jsonBody } from '@core/services/api.service';
import type { AccessTokenItem } from './integrations.model';

export const integrationsApiService = {
  /**
  - @author arefin
  - @description Lists personal API and automation access tokens
  */
  async listTokens(): Promise<AccessTokenItem[]> {
    const response = await apiRequest<{ items?: (AccessTokenItem & {isRevoked: boolean})[] }>('/access-tokens?limit=50');
    return (response.items ?? []).filter(token => !token.isRevoked);
  },

  /**
  - @author arefin
  - @description Creates a new personal access token for Zapier, Shortcuts, or REST API
  */
  async createToken(name: string): Promise<{ token: string }> {
    return apiRequest('/integrations/tokens', {
      method: 'POST',
      body: jsonBody({ name })
    });
  },

  /**
  - @author arefin
  - @description Revokes an access token permanently
  */
  async revokeToken(id: string): Promise<void> {
    await apiRequest(`/integrations/tokens/${id}/revoke`, { method: 'POST' });
  },

  /**
  - @author arefin
  - @description Exports the user's full workspace data for local backup
  */
  async exportWorkspace(): Promise<unknown> {
    return apiRequest('/workspace-sync/export');
  }
};
