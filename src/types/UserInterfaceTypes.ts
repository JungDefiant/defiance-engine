import { Themes } from "src/gui/Themes";
import { EffectFeedbackContext } from "./ContextTypes";
import { Vector3 } from "@babylonjs/core";

export interface MiniMapInfo {
    name: string;
    mapNodes: MapNode[];
    imageSource: string;
}

export interface MapNode {
    name: string;
    mapPosition: Vector3;
    iconSource: string;
}

export type EffectFeedbackType = "criticalHit" | "damage" | "healing" | "surge";

export interface EffectFeedbackStyle {
    floatingTextColor: string;
    floatingText: (context: EffectFeedbackContext) => string;
    combatLogText: (context: EffectFeedbackContext) => string;
}

export const EffectFeedbackStyles = new Map<
    EffectFeedbackType,
    EffectFeedbackStyle
>([
    [
        "criticalHit",
        {
            floatingTextColor: Themes.secondary2,
            floatingText: (context: EffectFeedbackContext) => {
                return "";
            },
            combatLogText: (context: EffectFeedbackContext) => {
                const attackContext =
                    context.abilityContext.abilityTargetContexts[
                        context.targetEntityId
                    ].criticalHitContext;
                if (!attackContext || !attackContext.isCriticalHit) {
                    return "";
                }

                return `inflicts a Critical Hit!`;
            },
        },
    ],
    [
        "damage",
        {
            floatingTextColor: Themes.neutral2,
            floatingText: (context: EffectFeedbackContext) => {
                const damageContext =
                    context.abilityContext.abilityTargetContexts[
                        context.targetEntityId
                    ].damageContext;
                if (!damageContext) {
                    return "";
                }
                return `${damageContext.totalDamage}`;
            },
            combatLogText: (context) => {
                const damageContext =
                    context.abilityContext.abilityTargetContexts[
                        context.targetEntityId
                    ].damageContext;
                if (!damageContext) {
                    return "";
                }
                return `inflicts ${damageContext.totalDamage} damage to ${context.targetName}.`;
            },
        },
    ],
    [
        "healing",
        {
            floatingTextColor: Themes.success,
            floatingText: (context: EffectFeedbackContext) => {
                const healingContext =
                    context.abilityContext.abilityTargetContexts[
                        context.targetEntityId
                    ].healingContext;
                if (!healingContext) {
                    return "";
                }
                return `${healingContext.baseHealing}`;
            },
            combatLogText: (context) => {
                const healingContext =
                    context.abilityContext.abilityTargetContexts[
                        context.targetEntityId
                    ].healingContext;
                if (!healingContext) {
                    return "";
                }
                return `restores ${healingContext.baseHealing} Life Points to ${context.targetName}.`;
            },
        },
    ],
    [
        "surge",
        {
            floatingTextColor: Themes.secondary3,
            floatingText: (context: EffectFeedbackContext) => {
                return `SURGE`;
            },
            combatLogText: (context) => {
                return `gains the Surge status.`;
            },
        },
    ],
]);
