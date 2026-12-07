"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = exports.App = void 0;
const dippy_1 = require("@tinkoff/dippy");
const tokens_core_1 = require("@tramvai/tokens-core");
const tokens_common_1 = require("@tramvai/tokens-common");
function appProviders(name, bundles, actions, modules) {
    return [
        {
            // Информация о приложении
            provide: tokens_core_1.APP_INFO_TOKEN,
            scope: dippy_1.Scope.SINGLETON,
            useValue: {
                appName: name,
            },
        },
        {
            // Список бандлов
            provide: tokens_core_1.BUNDLE_LIST_TOKEN,
            scope: dippy_1.Scope.SINGLETON,
            useValue: bundles,
        },
        {
            // Список переданных экшенов
            provide: tokens_core_1.ACTIONS_LIST_TOKEN,
            scope: dippy_1.Scope.SINGLETON,
            useValue: actions,
            multi: true,
        },
        {
            // Спислок переданных модулей
            provide: tokens_core_1.MODULES_LIST_TOKEN,
            scope: dippy_1.Scope.SINGLETON,
            useValue: modules,
        },
        (0, dippy_1.provide)({
            provide: tokens_core_1.TRAMVAI_HOOKS_TOKEN,
            useFactory: ({ tapableHookFactory }) => {
                return {
                    'app:initialize-started': tapableHookFactory.createSync('app:initialize-started'),
                    'app:initialized': tapableHookFactory.createSync('app:initialized'),
                    'app:initialize-failed': tapableHookFactory.createSync('app:initialize-failed'),
                    'app:render-started': tapableHookFactory.createSync('app:render-started'),
                    'app:rendered': tapableHookFactory.createSync('app:rendered'),
                    'app:render-failed': tapableHookFactory.createSync('app:render-failed'),
                    'react:render-started': tapableHookFactory.createSync('react:render-started'),
                    'react:render': tapableHookFactory.createSync('react:render'),
                    'react:error': tapableHookFactory.createSync('react:error'),
                };
            },
            deps: {
                tapableHookFactory: tokens_core_1.TAPABLE_HOOK_FACTORY_TOKEN,
            },
        }),
    ];
}
class App {
    constructor({ name, modules = [], bundles = {}, actions = [], providers }) {
        this.di = (0, dippy_1.createContainer)();
        this.di.register({ provide: tokens_core_1.ROOT_DI_TOKEN, useValue: this.di });
        this.modulesToResolve = new Set();
        this.walkOfProviders(appProviders(name, bundles, actions, modules));
        (0, dippy_1.walkOfModules)(modules).forEach((mod) => {
            const moduleParameters = (0, dippy_1.getModuleParameters)(mod);
            this.modulesToResolve.add((0, dippy_1.isExtendedModule)(mod) ? mod.mainModule : mod);
            this.walkOfProviders(moduleParameters.providers);
        });
        if (providers) {
            this.walkOfProviders(providers);
        }
    }
    async initialization(env, type = 'init') {
        if (typeof window !== 'undefined' &&
            !window.__TRAMVAI_HTML_READY__ &&
            window.__TRAMVAI_HTML_READY_PROMISE__) {
            await Promise.race([
                window.__TRAMVAI_HTML_READY_PROMISE__,
                new Promise((resolve) => {
                    if (document.readyState === 'complete') {
                        resolve();
                    }
                    else {
                        document.addEventListener('readystatechange', () => {
                            if (document.readyState === 'complete') {
                                resolve();
                            }
                        });
                    }
                }),
            ]);
        }
        const logger = this.di.get({ token: tokens_common_1.LOGGER_TOKEN, optional: true });
        const log = logger === null || logger === void 0 ? void 0 : logger('tramvai-core');
        const commandLineRunner = this.di.get({ token: tokens_core_1.COMMAND_LINE_RUNNER_TOKEN, optional: true });
        if (!commandLineRunner) {
            const error = new Error('`COMMAND_LINE_RUNNER_TOKEN` is not defined, have you added `@tramvai/module-common` to your dependency list?');
            if (process.env.NODE_ENV !== 'production') {
                try {
                    this.di.get(tokens_core_1.COMMAND_LINE_RUNNER_TOKEN);
                }
                catch (e) {
                    if (e === null || e === void 0 ? void 0 : e.message) {
                        error.message += `\n\nProvider resolve error:\n${e.message}`;
                    }
                }
            }
            throw error;
        }
        log === null || log === void 0 ? void 0 : log.warn({
            event: 'tramvai-app-init',
            message: 'Initializing. Run CommandLineRunner.',
        });
        const di = await commandLineRunner.run(env, type);
        log === null || log === void 0 ? void 0 : log.warn({
            event: 'tramvai-app-init',
            message: 'CommandLineRunner executed successfully. Resolving modules.',
        });
        this.resolveModules();
        log === null || log === void 0 ? void 0 : log.warn({
            event: 'tramvai-app-init',
            message: 'Modules resolved successfully. Tramvai App initialized',
        });
        return di;
    }
    walkOfProviders(providers) {
        providers.forEach((provide) => {
            this.di.register(provide);
        });
    }
    resolveModules() {
        this.modulesToResolve.forEach((ModuleToResolve) => {
            // eslint-disable-next-line no-new
            new ModuleToResolve(this.resolveModuleDeps(ModuleToResolve));
        });
    }
    resolveModuleDeps(module) {
        const { deps } = module[dippy_1.MODULE_PARAMETERS];
        if (deps) {
            return this.di.getOfDeps(deps);
        }
    }
}
exports.App = App;
// About error handling:
// - can't use LOGGER_TOKEN - circular dependency.
// - can't use window.logger - remote reporter will be not ready at this moment.
// - but we still can log app creation errors in inline scripts with global error interceptors.
function createApp(options) {
    let app;
    try {
        app = new App(options);
    }
    catch (error) {
        error.appCreationError = true;
        throw error;
    }
    const hooks = app.di.get(tokens_core_1.TRAMVAI_HOOKS_TOKEN);
    const start = Date.now();
    hooks['app:initialize-started'].call({});
    return app
        .initialization(typeof window === 'undefined' ? 'server' : 'client')
        .then(() => {
        hooks['app:initialized'].call({
            duration: Date.now() - start,
        });
        return app;
    })
        .catch((error) => {
        if (error instanceof Error) {
            hooks['app:initialize-failed'].call({ error });
        }
        throw error;
    });
}
exports.createApp = createApp;
