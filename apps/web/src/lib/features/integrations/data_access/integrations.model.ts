import { z } from 'zod';

export const tokenFormSchema = z.object({
  name: z.string().trim().min(1, 'Token name is required').max(120)
});

export interface AccessTokenItem {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: number | null;
  createdAt: number;
}
