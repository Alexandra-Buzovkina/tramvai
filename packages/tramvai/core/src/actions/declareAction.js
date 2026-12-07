"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isTramvaiAction = exports.declareAction = void 0;
const types_actions_state_context_1 = require("@tramvai/types-actions-state-context");
function declareAction(action) {
    var _a;
    if (process.env.NODE_ENV !== 'production') {
        if (!action.name) {
            throw new Error('"name" attribute must be provided. Provide name manually or use babel plugin for autogeneration (enable "experiments.enableFillDeclareActionNamePlugin" option in tramvai.json configuration file).');
        }
    }
    // fallback to support compatibility with createAction
    const fn = (context, payload, deps) => {
        const abortController = new AbortController();
        return action.fn.apply({
            executeAction: context.executeAction,
            dispatch: context.dispatch,
            getState: context.getState,
            actionType: 'standalone',
            abortController,
            abortSignal: abortController.signal,
            deps,
        }, payload);
    };
    Object.defineProperty(fn, 'name', {
        value: action.name,
        writable: true,
        enumerable: true,
        configurable: true,
    });
    // without backward compatibility we need just
    // { ...action, tramvaiActionVersion: 2 }
    return Object.assign(fn, {
        ...action,
        name: action.name,
        tramvaiActionVersion: 2,
        // fallback to support compatibility with createAction
        // @ts-ignore
        [types_actions_state_context_1.ACTION_PARAMETERS]: {
            ...action,
            conditions: (_a = action.conditions) !== null && _a !== void 0 ? _a : {},
        },
    });
}
exports.declareAction = declareAction;
function isTramvaiAction(action) {
    return 'tramvaiActionVersion' in action && action.tramvaiActionVersion === 2;
}
exports.isTramvaiAction = isTramvaiAction;
