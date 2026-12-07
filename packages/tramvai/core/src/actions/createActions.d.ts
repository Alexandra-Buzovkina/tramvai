import type { ActionParameters, Action } from '@tramvai/tokens-core';
/**
 * @deprecated: use `declareAction`
 */
export declare function createAction<Result = any, Payload = any, Deps = any>(action: ActionParameters<Payload, Result, Deps>): Action<Payload, Result, Deps>;
