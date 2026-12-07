"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrefixTree = exports.DoubleLinkedList = exports.Deferred = exports.declareModule = exports.ExtendedModule = exports.ModuleType = exports.isExtendedModule = exports.walkOfModules = exports.getModuleParameters = exports.MODULE_PARAMETERS = exports.Module = exports.ExtractDependencyType = exports.ExtractTokenType = exports.optional = exports.provide = exports.createToken = exports.Provider = exports.Scope = exports.IS_DI_CHILD_CONTAINER_TOKEN = exports.DI_TOKEN = exports.createAction = exports.createBundle = exports.App = exports.createApp = void 0;
var createApp_1 = require("./createApp");
Object.defineProperty(exports, "createApp", { enumerable: true, get: function () { return createApp_1.createApp; } });
Object.defineProperty(exports, "App", { enumerable: true, get: function () { return createApp_1.App; } });
var createBundle_1 = require("./bundles/createBundle");
Object.defineProperty(exports, "createBundle", { enumerable: true, get: function () { return createBundle_1.createBundle; } });
var createActions_1 = require("./actions/createActions");
Object.defineProperty(exports, "createAction", { enumerable: true, get: function () { return createActions_1.createAction; } });
__exportStar(require("./actions/declareAction"), exports);
__exportStar(require("@tramvai/tokens-core"), exports);
__exportStar(require("./const"), exports);
var dippy_1 = require("@tinkoff/dippy");
Object.defineProperty(exports, "DI_TOKEN", { enumerable: true, get: function () { return dippy_1.DI_TOKEN; } });
Object.defineProperty(exports, "IS_DI_CHILD_CONTAINER_TOKEN", { enumerable: true, get: function () { return dippy_1.IS_DI_CHILD_CONTAINER_TOKEN; } });
Object.defineProperty(exports, "Scope", { enumerable: true, get: function () { return dippy_1.Scope; } });
Object.defineProperty(exports, "Provider", { enumerable: true, get: function () { return dippy_1.Provider; } });
Object.defineProperty(exports, "createToken", { enumerable: true, get: function () { return dippy_1.createToken; } });
Object.defineProperty(exports, "provide", { enumerable: true, get: function () { return dippy_1.provide; } });
Object.defineProperty(exports, "optional", { enumerable: true, get: function () { return dippy_1.optional; } });
Object.defineProperty(exports, "ExtractTokenType", { enumerable: true, get: function () { return dippy_1.ExtractTokenType; } });
Object.defineProperty(exports, "ExtractDependencyType", { enumerable: true, get: function () { return dippy_1.ExtractDependencyType; } });
Object.defineProperty(exports, "Module", { enumerable: true, get: function () { return dippy_1.Module; } });
Object.defineProperty(exports, "MODULE_PARAMETERS", { enumerable: true, get: function () { return dippy_1.MODULE_PARAMETERS; } });
Object.defineProperty(exports, "getModuleParameters", { enumerable: true, get: function () { return dippy_1.getModuleParameters; } });
Object.defineProperty(exports, "walkOfModules", { enumerable: true, get: function () { return dippy_1.walkOfModules; } });
Object.defineProperty(exports, "isExtendedModule", { enumerable: true, get: function () { return dippy_1.isExtendedModule; } });
Object.defineProperty(exports, "ModuleType", { enumerable: true, get: function () { return dippy_1.ModuleType; } });
Object.defineProperty(exports, "ExtendedModule", { enumerable: true, get: function () { return dippy_1.ExtendedModule; } });
Object.defineProperty(exports, "declareModule", { enumerable: true, get: function () { return dippy_1.declareModule; } });
var deferred_inline_1 = require("./utils/deferred.inline");
Object.defineProperty(exports, "Deferred", { enumerable: true, get: function () { return deferred_inline_1.Deferred; } });
var doubleLinkedList_1 = require("./utils/doubleLinkedList");
Object.defineProperty(exports, "DoubleLinkedList", { enumerable: true, get: function () { return doubleLinkedList_1.DoubleLinkedList; } });
var PrefixTree_1 = require("./utils/PrefixTree");
Object.defineProperty(exports, "PrefixTree", { enumerable: true, get: function () { return PrefixTree_1.PrefixTree; } });
