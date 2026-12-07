/**
 * Represents a node in the doubly linked list
 * @interface
 * @template Value
 */
export interface ListNode<Value> {
    /** Reference to next node */
    next: ListNode<Value> | null;
    /** Reference to previous node */
    prev: ListNode<Value> | null;
    /** The node's value */
    value: Value;
}
/**
 * Represents a doubly linked list data structure.
 * @template Value The type of elements held in the list
 */
export declare class DoubleLinkedList<Value> {
    /**
     * The number of elements in the list
     * @type {number}
     */
    length: number;
    /**
     * Reference to the first node in the list
     * @type {ListNode<Value> | null}
     */
    start: null | ListNode<Value>;
    /**
     * Reference to the last node in the list
     * @type {ListNode<Value> | null}
     */
    end: null | ListNode<Value>;
    /**
     * Creates a new DoubleLinkedList instance
     * @constructor
     * @param {Value[]} [initArray] Optional array of initial values
     * @example
     * const list = new DoubleLinkedList([1, 2, 3]);
     */
    constructor(initArray?: Value[]);
    /**
     * Adds a value to the end of the list
     * @param {Value} value The value to add
     * @example
     * list.push(42);
     */
    push(value: Value): ListNode<Value>;
    /**
     * Adds a value to the start of the list
     * @param {Value} value The value to add
     * @example
     * list.unshift(42);
     */
    unshift(value: Value): ListNode<Value>;
    /**
     * Removes and returns the last value from the list
     * @returns {Value | null} The removed value or null if list is empty
     * @example
     * const last = list.pop();
     */
    pop(): Value | null;
    /**
     * Removes and returns the first value from the list
     * @returns {Value | null} The removed value or null if list is empty
     * @example
     * const first = list.shift();
     */
    shift(): Value | null;
    /**
     * Returns the current number of elements in the list
     * @returns {number} The list size
     * @example
     * const size = list.size();
     */
    size(): number;
    /**
     * Converts the list to an array of values
     * @returns {Value[]} Array containing list values
     * @example
     * const arr = list.toArray();
     */
    toArray(): Value[];
    /**
     * Returns a JSON string representation of the list
     * @returns {string} JSON string of values
     * @example
     * const str = list.toString(); // "[1,2,3]"
     */
    toString(): string;
    /**
     * Iterates through the list values
     * @yields {Value} The next value in the list
     * @example
     * for (const value of list) {
     *   console.log(value);
     * }
     */
    [Symbol.iterator](): Generator<Value, void, unknown>;
}
