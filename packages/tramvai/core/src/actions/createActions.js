"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAction = void 0;
const tokens_core_1 = require("@tramvai/tokens-core");
/**
 * @deprecated: use `declareAction`
 */
function createAction(action) {
    const result = Object.assign(action.fn, {
        [tokens_core_1.ACTION_PARAMETERS]: action,
    });
    if (!action.conditions) {
        // eslint-disable-next-line no-param-reassign
        action.conditions = {};
    }
    return result;
}
exports.createAction = createAction;
