import type { TramvaiAction, TramvaiActionDefinition } from '@tramvai/types-actions-state-context';
export declare function declareAction<Params extends any[], Result, Deps = {}>(action: TramvaiActionDefinition<Params, Result, Deps>): TramvaiAction<Params, Result, Deps>;
export declare function isTramvaiAction<Params extends any[], Result = any, Deps = any>(action: any): action is TramvaiAction<Params, Result, Deps>;
