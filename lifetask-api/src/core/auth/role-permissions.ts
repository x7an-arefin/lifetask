import type { PermissionRequest } from '../ports/auth.js'

export type RoleGrants = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>

export function roleAllows(grants: RoleGrants, roles: readonly string[], permission: PermissionRequest): boolean {
  return roles.some((role) => grants[role]?.[permission.resource]?.includes(permission.action) === true)
}

export function parseRoles(value: unknown, fallback: string): string[] {
  if (typeof value !== 'string' || value.trim() === '') return [fallback]
  return value
    .split(',')
    .map((role) => role.trim())
    .filter((role) => role.length > 0)
}
