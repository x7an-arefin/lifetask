import { noFailureAction, postOk, type PostHandlers } from '../../core/lifecycle/index.js'

export function integrationsPost<TInput, TValue>(status = 200): PostHandlers<TInput, TValue, TValue> {
  return {
    async onSuccess(context) {
      return postOk(status, context.value)
    },
    onFailure: noFailureAction
  }
}
