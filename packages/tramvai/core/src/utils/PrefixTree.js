"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrefixTree = void 0;
// Дерево использует подход структуры данных trie для прямого доступа к serviceName, но в отличие от
// trie возвращает не все значения соответствующие префиксу, а значение соответствующее самому
// длинному ключу в дереве который является подстрокой входной строки
class PrefixTree {
    constructor(options = {}) {
        this.index = Object.create(null);
        this.delimiter = options.delimiter || '';
    }
    // На случай если value не примитивные значения есть возможность передать функцию и там как угодно
    // модифицировать объект
    set(key, valueOrUpdateFn) {
        let tree = this.index;
        const parts = key.split(this.delimiter);
        do {
            const letter = parts.shift();
            if (letter === '')
                continue;
            if (!tree[letter]) {
                tree[letter] = Object.create(null);
            }
            tree = tree[letter];
        } while (parts.length);
        if (valueOrUpdateFn instanceof Function) {
            tree.value = valueOrUpdateFn(tree.value);
        }
        else {
            tree.value = valueOrUpdateFn;
        }
    }
    get(key) {
        let tree = this.index;
        const parts = key.split(this.delimiter);
        let prevTree;
        do {
            const letter = parts.shift();
            if (letter === '')
                continue;
            prevTree = tree;
            tree = tree[letter];
        } while (parts.length && tree);
        if (tree) {
            return tree.value;
        }
        // @ts-expect-error
        return prevTree.value;
    }
}
exports.PrefixTree = PrefixTree;
