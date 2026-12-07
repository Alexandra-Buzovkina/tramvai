"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DoubleLinkedList = void 0;
/**
 * Represents a doubly linked list data structure.
 * @template Value The type of elements held in the list
 */
class DoubleLinkedList {
    /**
     * Creates a new DoubleLinkedList instance
     * @constructor
     * @param {Value[]} [initArray] Optional array of initial values
     * @example
     * const list = new DoubleLinkedList([1, 2, 3]);
     */
    constructor(initArray) {
        this.length = 0;
        this.start = null;
        this.end = null;
        if (initArray) {
            for (const item of initArray) {
                this.push(item);
            }
        }
    }
    /**
     * Adds a value to the end of the list
     * @param {Value} value The value to add
     * @example
     * list.push(42);
     */
    push(value) {
        const newNode = {
            value,
            next: null,
            prev: null,
        };
        this.length++;
        if (this.start === null) {
            this.start = newNode;
            this.end = newNode;
            return newNode;
        }
        const currentEnd = this.end;
        this.end = newNode;
        this.end.prev = currentEnd;
        if (currentEnd !== null) {
            currentEnd.next = this.end;
        }
        return newNode;
    }
    /**
     * Adds a value to the start of the list
     * @param {Value} value The value to add
     * @example
     * list.unshift(42);
     */
    unshift(value) {
        const newNode = {
            value,
            next: null,
            prev: null,
        };
        this.length++;
        if (this.start === null) {
            this.start = newNode;
            this.end = newNode;
            return newNode;
        }
        const currentStart = this.start;
        this.start = newNode;
        this.start.next = currentStart;
        if (currentStart !== null) {
            currentStart.prev = this.start;
        }
        return newNode;
    }
    /**
     * Removes and returns the last value from the list
     * @returns {Value | null} The removed value or null if list is empty
     * @example
     * const last = list.pop();
     */
    pop() {
        if (this.end === null) {
            return null;
        }
        this.length--;
        // if equal we have only 1 node, so we just remove start
        if (this.end === this.start) {
            this.start = null;
        }
        const { value } = this.end;
        this.end = this.end.prev;
        if (this.end) {
            this.end.next = null;
        }
        return value;
    }
    /**
     * Removes and returns the first value from the list
     * @returns {Value | null} The removed value or null if list is empty
     * @example
     * const first = list.shift();
     */
    shift() {
        if (this.start === null) {
            return null;
        }
        this.length--;
        // if equal we have only 1 node, so we just remove end
        if (this.end === this.start) {
            this.end = null;
        }
        const { value } = this.start;
        this.start = this.start.next;
        if (this.start) {
            this.start.prev = null;
        }
        return value;
    }
    /**
     * Returns the current number of elements in the list
     * @returns {number} The list size
     * @example
     * const size = list.size();
     */
    size() {
        return this.length;
    }
    /**
     * Converts the list to an array of values
     * @returns {Value[]} Array containing list values
     * @example
     * const arr = list.toArray();
     */
    toArray() {
        const result = [];
        let current = this.start;
        while (current) {
            result.push(current.value);
            current = current.next;
        }
        return result;
    }
    /**
     * Returns a JSON string representation of the list
     * @returns {string} JSON string of values
     * @example
     * const str = list.toString(); // "[1,2,3]"
     */
    toString() {
        var _a;
        const result = [(_a = this.start) === null || _a === void 0 ? void 0 : _a.value];
        let currentNode = this.start;
        while (currentNode === null || currentNode === void 0 ? void 0 : currentNode.next) {
            result.push(currentNode.next.value);
            currentNode = currentNode.next;
        }
        return JSON.stringify(result);
    }
    /**
     * Iterates through the list values
     * @yields {Value} The next value in the list
     * @example
     * for (const value of list) {
     *   console.log(value);
     * }
     */
    *[Symbol.iterator]() {
        let current = this.start;
        while (current) {
            yield current.value;
            current = current.next;
        }
    }
}
exports.DoubleLinkedList = DoubleLinkedList;
