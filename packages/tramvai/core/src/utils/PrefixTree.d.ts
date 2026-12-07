interface IndexObject<T> {
    [key: string]: IndexObject<T> | T;
    value: T;
}
type UpdateFn<T> = (oldValue: T | void) => T;
export declare class PrefixTree<T> {
    index: IndexObject<T>;
    delimiter: string;
    constructor(options?: {
        delimiter?: string;
    });
    set(key: string, valueOrUpdateFn: UpdateFn<T> | T): void;
    get(key: string): void | T;
}
export {};
