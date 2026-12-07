"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Deferred = void 0;
class Deferred {
    constructor() {
        this.status = 'pending';
        this.resolve = () => { };
        this.reject = () => { };
        this.isResolved = () => {
            return this.status === 'resolved';
        };
        this.isRejected = () => {
            return this.status === 'rejected';
        };
        this.reset = () => {
            this.status = 'pending';
            this.resolveData = undefined;
            this.rejectReason = undefined;
            this.promise = this.initPromise();
        };
        this.initPromise = () => {
            return new Promise((resolve, reject) => {
                this.resolve = (value) => {
                    if (this.status === 'pending') {
                        this.resolveData = value;
                        this.status = 'resolved';
                        resolve(value);
                    }
                };
                this.reject = (reason) => {
                    if (this.status === 'pending') {
                        this.rejectReason = reason;
                        this.status = 'rejected';
                        reject(reason);
                    }
                };
            });
        };
        this.promise = this.initPromise();
    }
}
exports.Deferred = Deferred;
