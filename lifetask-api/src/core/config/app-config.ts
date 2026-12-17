import type { Env } from './env.js'

export class AppConfig {
  constructor(readonly env: Env) {}
}
