import ActorStateComponent from "src/components/ActorStateComponent";
import {
    AbilityData,
    AbilityDescriptor,
    AbilityTrigger,
    EffectFunctionProps,
    EffectVariable,
} from "src/types/AbilityTypes";
import {
    getAbilityEffectCalculationProcessor,
    getAbilityEffectApplicationProcessor,
} from "./ProcessorModule";
import {
    CriticalHitContext,
    DamageContext,
    EffectModifierContext,
    HealingContext,
    StatusEffectContext,
} from "src/types/ContextTypes";
import {
    ActorAttribute,
    ActorAttributeModifier,
} from "src/types/AttributeTypes";
import {
    BASE_CRITCHANCE,
    BASE_GRAZECHANCE,
    BASE_HITCHANCE,
    MAX_ATTACKRESULTCHANCE,
    MIN_ATTACKRESULTCHANCE,
} from "src/constants/CombatConstants";
import { clamp, randomRangeInt } from "./Utils";
import { defeatActor, getCostAttributeName } from "./CombatModule";
import { RandomRange } from "babylonjs";
import { OFFENSE_PER_ATTR_POINT } from "src/constants/EffectConstants";

export function calculateTotalAttributeValue(
    attribute: ActorAttribute,
    descriptors: AbilityDescriptor[],
): number {
    const modifiers = attribute.modifiers.filter((modifier) => {
        for (const descriptor of modifier.descriptors) {
            if (!descriptors.includes(descriptor)) {
                return false;
            }
        }

        return true;
    });

    let attributeCurrentValue = attribute.currentValue;
    for (const modifier of modifiers) {
        attributeCurrentValue += modifier.amount;
    }

    return attributeCurrentValue;
}

export function calculateEffectModifier(
    abilityData: AbilityData,
    props: EffectFunctionProps,
) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];

    let keyOffenseAttribute;
    if (abilityData.keyAttributes) {
        const keyAttributes = abilityData.keyAttributes.map((attributeId) => {
            return {
                id: attributeId,
                attribute: props.source.attributes[attributeId],
            };
        });
        for (const attributeInfo of keyAttributes) {
            if (!keyOffenseAttribute) {
                keyOffenseAttribute = attributeInfo;
            } else if (
                keyOffenseAttribute &&
                keyOffenseAttribute.attribute.currentValue <
                    attributeInfo.attribute.currentValue
            ) {
                keyOffenseAttribute = attributeInfo;
            }
        }
    }

    if (!keyOffenseAttribute) {
        return;
    }

    let effectModifierContext = {
        keyAttribute: keyOffenseAttribute.id,
        totalOffense:
            keyOffenseAttribute.attribute.currentValue * OFFENSE_PER_ATTR_POINT,
        totalEffectModifier: 1,
    } as EffectModifierContext;
    abilityTargetContext.effectModifierContext = effectModifierContext;

    triggerFeatEffects(
        {
            target: props.target,
            source: props.source,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        },
        AbilityTrigger.onEffectModifierCalculation,
    );

    const targetDefense = props.target.attributes.defense.currentValue;
    const sourceOffense = effectModifierContext.totalOffense;
    const effectModifier =
        100 / clamp(100 + targetDefense - sourceOffense, 50, 200);
    effectModifierContext.totalEffectModifier = effectModifier;
}

export function calculateAbilityEffects(props: EffectFunctionProps) {
    const abilityEffects = props.abilityContext.effects;

    const abilityEffectCalculationProcessor =
        getAbilityEffectCalculationProcessor();

    abilityEffects.forEach((effect) => {
        const effectProcessor =
            abilityEffectCalculationProcessor.getProcessorFunction(effect.id);
        effectProcessor(props, effect.variables);
    });
}

export function applyAbilityEffects(props: EffectFunctionProps) {
    const abilityEffects = props.abilityContext.effects;
    const abilityEffectProcessor = getAbilityEffectApplicationProcessor();

    abilityEffects.forEach((effect) => {
        const effectProcessor = abilityEffectProcessor.getProcessorFunction(
            effect.id,
        );
        effectProcessor(props);
    });
}

export function checkCriticalHit(
    abilityData: AbilityData,
    props: EffectFunctionProps,
) {
    if (!abilityData.criticalChance || !abilityData.criticalBonus) {
        return;
    }
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    let criticalHitContext = abilityTargetContext.criticalHitContext;
    if (!criticalHitContext) {
        criticalHitContext = {
            criticalHitRoll: 0,
            isCriticalHit: false,
            criticalBonus: abilityData.criticalBonus,
            criticalChance: abilityData.criticalChance,
        } as CriticalHitContext;
        abilityTargetContext.criticalHitContext = criticalHitContext;
    }

    const criticalHitRoll = Math.round(RandomRange(1, 100));
    if (criticalHitRoll <= criticalHitContext.criticalChance) {
        criticalHitContext.isCriticalHit = true;
    }
}

export function triggerFeatEffects(
    props: EffectFunctionProps,
    trigger: AbilityTrigger,
) {
    const triggeredFeats = props.source.featData.filter(
        (x) => x.trigger === trigger,
    );
    triggeredFeats.forEach((feat) => {
        const abilityContext = { ...props.abilityContext };
        abilityContext.target = `${feat.target}`;
        abilityContext.descriptors = feat.descriptors;
        abilityContext.effects = feat.effectData;
        applyAbilityEffects({
            source: props.source,
            target: props.target,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        });
    });
}

export function endToggles(sourceState: ActorStateComponent) {}

export function calculateDamageEffect(
    props: EffectFunctionProps,
    effectVariables: { [index: string]: EffectVariable },
) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    let damageContext = abilityTargetContext.damageContext;
    if (!damageContext) {
        damageContext = {
            minimumDamage: effectVariables.minDamage || 0,
            maximumDamage: effectVariables.maxDamage || 0,
            extraDamage: 0,
            totalDamage: 0,
            damageMultiplier: 1,
        } as DamageContext;
        abilityTargetContext.damageContext = damageContext;
    }

    triggerFeatEffects(
        {
            target: props.target,
            source: props.source,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        },
        AbilityTrigger.onActorInflictDamage,
    );

    triggerFeatEffects(
        {
            target: props.target,
            source: props.source,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        },
        AbilityTrigger.onActorSufferDamage,
    );

    const damageRoll = Math.max(
        randomRangeInt(
            damageContext.minimumDamage,
            damageContext.maximumDamage,
        ),
        1,
    );

    damageContext.totalDamage += damageRoll + damageContext.extraDamage;

    const criticalHitContext = abilityTargetContext.criticalHitContext;
    if (criticalHitContext && criticalHitContext.isCriticalHit) {
        damageContext.totalDamage += criticalHitContext.criticalBonus;
    }

    if (abilityTargetContext.effectModifierContext) {
        damageContext.damageMultiplier =
            abilityTargetContext.effectModifierContext?.totalEffectModifier;
    }
}

export function applyDamageEffect(props: EffectFunctionProps) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    const damageContext = abilityTargetContext.damageContext;
    if (!damageContext) {
        return;
    }

    const targetLifeAttribute = props.target.attributes.lifePoints;
    const finalDamage = Math.max(
        Math.round(damageContext.totalDamage * damageContext.damageMultiplier),
        1,
    );

    targetLifeAttribute.currentValue = clamp(
        targetLifeAttribute.currentValue - finalDamage,
        0,
        targetLifeAttribute.maximumValue,
    );

    triggerFeatEffects(
        {
            target: props.target,
            source: props.source,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        },
        AbilityTrigger.onActorLifeModify,
    );

    if (targetLifeAttribute.currentValue === 0) {
        defeatActor(props.target);
    }
}

export function calculateHealEffect(
    props: EffectFunctionProps,
    effectVariables: { [index: string]: EffectVariable },
) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    let healingContext = abilityTargetContext.healingContext;
    if (!healingContext) {
        const baseHealing = effectVariables.baseHealing || 0;
        healingContext = {
            baseHealing,
        } as HealingContext;
        abilityTargetContext.healingContext = healingContext;
    }

    triggerFeatEffects(
        {
            target: props.target,
            source: props.source,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        },
        AbilityTrigger.onActorGrantHealing,
    );
}

export function applyHealEffect(props: EffectFunctionProps) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    const healingContext = abilityTargetContext.healingContext;
    if (!healingContext) {
        return;
    }

    const targetLifeAttribute = props.target.attributes.lifePoints;

    targetLifeAttribute.currentValue = clamp(
        targetLifeAttribute.currentValue + healingContext.baseHealing,
        0,
        targetLifeAttribute.maximumValue,
    );

    triggerFeatEffects(
        {
            target: props.target,
            source: props.source,
            abilityContext: props.abilityContext,
            abilityTargetIndex: props.abilityTargetIndex,
        },
        AbilityTrigger.onActorLifeModify,
    );
}

export function calculateStatusEffect(
    props: EffectFunctionProps,
    effectVariables: { [index: string]: EffectVariable },
) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    let statusEffectContexts = abilityTargetContext.statusEffectContexts;
    if (!statusEffectContexts) {
        statusEffectContexts = new Map<string, StatusEffectContext>();
        abilityTargetContext.statusEffectContexts = statusEffectContexts;
    }

    const newStatusEffectContext = {
        statusId: effectVariables.statusId,
        duration: effectVariables.duration,
    } as StatusEffectContext;
    statusEffectContexts.set(
        newStatusEffectContext.statusId,
        newStatusEffectContext,
    );
}

export function applyStatusEffect(props: EffectFunctionProps) {
    const abilityTargetContext =
        props.abilityContext.abilityTargetContexts[props.abilityTargetIndex];
    const statusEffectContexts = abilityTargetContext.statusEffectContexts;
    if (!statusEffectContexts) {
        return;
    }
}

export function calculateAttributeModifier(
    props: EffectFunctionProps,
    effectVariables: { [index: string]: EffectVariable },
) {
    const descriptors =
        (effectVariables.descriptors as AbilityDescriptor[]) || [];
    const attributeName = (effectVariables.attributeName as string) || "";
    const amount = (effectVariables.amount as number) || 0;
    const duration = (effectVariables.duration as number) || 0;

    props.target.attributes[attributeName].modifiers.push({
        descriptors,
        amount,
    } as ActorAttributeModifier);
}

export function calculateContextVariableModifier(
    props: EffectFunctionProps,
    effectVariables: { [index: string]: EffectVariable },
) {
    const abilityContext = props.abilityContext;
    const requiredDescriptors =
        (effectVariables.requiredDescriptors as AbilityDescriptor[]) || [];
    const contextObjectName =
        (effectVariables.contextObjectName as string) || "";
    const contextVariableName =
        (effectVariables.contextVariableName as string) || "";
    const variableModifier = (effectVariables.variableModifier as number) || 0;

    for (const requiredDescriptor of requiredDescriptors) {
        if (!abilityContext.descriptors.includes(requiredDescriptor)) {
            return;
        }
    }

    const contextObject = (Object.entries(abilityContext).find(
        (x) => x[0] === contextObjectName,
    ) || ["", null])[1];
    if (!contextObject || !contextObject[contextVariableName]) {
        return;
    }

    contextObject[contextVariableName] += variableModifier;
}
