export class WorkerEntrypoint<TEnv = unknown> {
  protected ctx: ExecutionContext
  protected env: TEnv

  constructor(ctx: ExecutionContext, env: TEnv) {
    this.ctx = ctx
    this.env = env
  }
}

export class DurableObject {}

export class RpcTarget {}
