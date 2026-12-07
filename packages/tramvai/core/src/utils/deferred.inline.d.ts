export declare class Deferred<T> {
    promise: Promise<T>;
    status: 'pending' | 'resolved' | 'rejected';
    resolve: (value: T) => void;
    reject: (reason: Error) => void;
    resolveData: unknown;
    rejectReason: Error | undefined;
    isResolved: () => boolean;
    isRejected: () => boolean;
    reset: () => void;
    private initPromise;
    constructor();
}
