// src/smoke.di.test.ts
import { describe, it, expect } from 'vitest';
import { container, injectable } from 'tsyringe';

@injectable()
class Dep {
    value = 42;
}

@injectable()
class Consumer {
    constructor(public dep: Dep) {}
}

describe('tsyringe decorators', () => {
    it('resolves constructor-injected dependencies', () => {
        const c = container.resolve(Consumer);
        expect(c.dep).toBeInstanceOf(Dep);
        expect(c.dep.value).toBe(42);
    });
});

