import { EffectFunctionProps, StatusEffectType } from "src/types/AbilityTypes";
import { Processor } from "./Processor";

export type StatusEffectFunction = (props: EffectFunctionProps) => void;

export class AbilityEffectApplicationProcessor implements Processor {
    private processorFunctions: Record<StatusEffectType, StatusEffectFunction>;

    public constructor() {
        this.processorFunctions = {
            surge: () => {},
            haste: () => {},
            guard: () => {},
            feeble: () => {},
            slow: () => {},
            daze: () => {},
            stun: () => {},
        };
    }

    public setProcessorFunction(
        key: string,
        value: StatusEffectFunction,
    ): void {
        const parsedKey = key as StatusEffectType;
        this.processorFunctions[parsedKey] = value;
    }

    public removeProcessorFunction(key: string): void {
        const parsedKey = key as StatusEffectType;
        this.processorFunctions[parsedKey] = (props: EffectFunctionProps) => {};
    }

    public getProcessorFunction(key: string): StatusEffectFunction {
        const parsedKey = key as StatusEffectType;
        return this.processorFunctions[parsedKey];
    }
}
