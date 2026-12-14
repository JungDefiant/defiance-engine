import { EntityId } from "bitecs";
import {
    AbilityDescriptor,
    EffectData,
    StatusEffectType,
} from "./AbilityTypes";

export interface AbilityContext {
    abilityName: string;
    target: string;
    descriptors: AbilityDescriptor[];
    effects: EffectData[];
    abilityTargetContexts: AbilityTargetContext[];
    actionContext?: ActionContext;
    keyAttribute?: string;
}

export interface AbilityTargetContext {
    effectModifierContext?: EffectModifierContext;
    damageContext?: DamageContext;
    healingContext?: HealingContext;
    statusEffectContexts?: Map<string, StatusEffectContext>;
    criticalHitContext?: CriticalHitContext;
}

export interface EffectFeedbackContext {
    abilityName: string;
    sourceName: string;
    targetName: string;
    targetEntityId: EntityId;
    abilityContext: AbilityContext;
}

export interface ActionContext {
    cost: number;
    costAttribute: string;
    recovery: number;
}

export interface CriticalHitContext {
    criticalHitRoll: number;
    isCriticalHit: boolean;
    criticalChance: number;
    criticalBonus: number;
}

export interface EffectModifierContext {
    keyAttribute: string;
    totalOffense: number;
    totalEffectModifier: number;
}

export interface DamageContext {
    minimumDamage: number;
    maximumDamage: number;
    extraDamage: number;
    totalDamage: number;
    damageMultiplier: number;
}

export interface HealingContext {
    baseHealing: number;
}

export interface StatusEffectContext {
    statusEffectType: StatusEffectType;
    duration: number;
}
