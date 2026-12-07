import type { Container, Provider, ModuleType, ExtendedModule } from '@tinkoff/dippy';
import type { Bundle } from '@tramvai/tokens-core';
interface AppOptions {
    name: string;
    modules?: (ModuleType | ExtendedModule)[];
    bundles?: Record<string, () => Promise<{
        default: Bundle;
    }>>;
    actions?: any;
    providers?: Provider[];
}
export declare class App {
    di: Container;
    private modulesToResolve;
    constructor({ name, modules, bundles, actions, providers }: AppOptions);
    initialization(env: 'server' | 'client', type?: "init"): Promise<any>;
    private walkOfProviders;
    private resolveModules;
    private resolveModuleDeps;
}
export declare function createApp(options: AppOptions): Promise<App>;
export {};
