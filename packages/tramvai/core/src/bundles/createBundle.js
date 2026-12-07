"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBundle = void 0;
const concat_1 = __importDefault(require("@tinkoff/utils/array/concat"));
const mergeWith_1 = __importDefault(require("@tinkoff/utils/object/mergeWith"));
const omit_1 = __importDefault(require("@tinkoff/utils/object/omit"));
const mergePlan = (x, y) => {
    if (Array.isArray(x) && Array.isArray(y)) {
        return (0, concat_1.default)(x, y);
    }
    if (typeof x === 'object' && typeof y === 'object') {
        return (0, mergeWith_1.default)(mergePlan, x, y);
    }
    return y;
};
const mergeOptions = /* #__PURE__*/ (0, mergeWith_1.default)(mergePlan);
const mergePresets = (presets) => {
    if (!presets || !presets.length) {
        return {};
    }
    const result = presets.map((preset) => mergeOptions(mergePresets(preset.presets), (0, omit_1.default)(['presets'], preset)));
    if (result.length === 1) {
        return result[0];
    }
    return mergeOptions(...result);
};
function createBundle(options) {
    let presets = {};
    if (options.presets) {
        presets = mergePresets(options.presets);
    }
    return mergeOptions(presets, options);
}
exports.createBundle = createBundle;
