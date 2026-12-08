import { Nullable, RandomRange, Vector3 } from "@babylonjs/core";
import { container } from "tsyringe";
import { EntityId, query, removeEntity } from "bitecs";
import {
    PAUSE_RENDERQUEUE,
    PAUSE_TACTICALPAUSE,
} from "src/constants/GeneralConstants";
import ActorStateComponent from "src/components/ActorStateComponent";
import { ComponentRegistry } from "src/registries/ComponentRegistry";
import {
    BASE_SPAWN_POSITION,
    COMBAT_ENEMY_SPAWN_Z_OFFSET,
    MINIMUM_RECOVERY,
    SPAWN_OFFSET,
    START_RECOVERY,
    START_RECOVERY_RANGE,
} from "src/constants/CombatConstants";
import {
    AbilityData,
    AbilityDescriptor,
    AbilityTarget,
    AbilityTrigger,
    LoadoutSlotKey,
    EffectFunctionProps,
} from "src/types/AbilityTypes";
import { ActorTactic, TacticCondition } from "src/types/BehaviorTypes";
import { AbilityContext } from "src/types/ContextTypes";
import {
    applyAbilityEffects,
    calculateAbilityEffects,
    calculateEffectModifier,
    calculateTotalAttributeValue,
    checkCriticalHit,
    triggerFeatEffects,
} from "./EffectModule";
import {
    renderAbilityEffects,
    renderHitVFX,
    startRenderQueue,
} from "./RenderModule";
import { disposeEnemyEntities, resetPlayerActorState } from "./CharacterModule";
import { clearCombatHudEntries } from "./UserInterfaceModule";
import { clearAllTargetSlots, releaseTargetSlots } from "./ActorBehaviorModule";
import {
    getControlState,
    getGameplayState,
    getGameScene,
    getUserInterfaceState,
} from "./GameStateModule";
import { getEnemyFactory } from "./FactoryModule";
import {
    getActorStateComponentArray,
    getComponentRegistry,
} from "./ComponentModule";
import {
    getSceneNode,
    setCombatGameMode,
    setExploreGameMode,
} from "./SceneModule";
import {
    clearActionPause,
    resetCombatModeActionManager,
} from "./ControlModule";
import { checkEventByTrigger } from "./EventModule";

export async function startCombat(): Promise<void> {
    const gameScene = getGameScene();
    const gameplayState = getGameplayState();
    const actorStateComponentArray = getActorStateComponentArray();
    await setCombatGameMode();

    gameplayState.combatState = "Active";

    resetCombatModeActionManager();

    for (const entityId of query(gameScene.world, [actorStateComponentArray])) {
        const actorData = actorStateComponentArray[entityId];
        const recoveryTimerAttribute = actorData.attributes.recoveryTimer;
        const initRange = Math.round(Math.random() * START_RECOVERY_RANGE);
        recoveryTimerAttribute.maximumValue = START_RECOVERY + initRange;
        recoveryTimerAttribute.currentValue = 0;
    }

    checkEventByTrigger("OnCombatStart");
    setTacticalPause(true);
}

export function endCombat() {
    clearAllTargetSlots();
    combatActionManager();
    clearCombatHudEntries();
    disposeEnemyEntities();
    resetPlayerActorState();
    clearActionPause();
    setTacticalPause(false);
    setExploreGameMode();
    checkEventByTrigger("OnCombatEnd");
}

export function combatActionManager() {
    const controlState = getControlState();
    if (controlState.actionManager) {
        controlState.actionManager.dispose();
        controlState.actionManager = null;
    }
}

export function setTacticalPause(isActive: boolean) {
    const controlState = getControlState();
    const userInterfaceState = getUserInterfaceState();

    if (isActive) {
        controlState.actionPauseSet.add(PAUSE_TACTICALPAUSE);
        controlState.renderPauseSet.add(PAUSE_TACTICALPAUSE);
    } else {
        controlState.actionPauseSet.delete(PAUSE_TACTICALPAUSE);
        controlState.renderPauseSet.delete(PAUSE_TACTICALPAUSE);
    }

    userInterfaceState.tacticalPauseScreen.showHide(isActive);
}

export function getTargetBasedOnCondition(
    actionData: AbilityData,
    tacticEntry: ActorTactic,
    sourceEntityId: EntityId,
): EntityId {
    if (tacticEntry.condition === TacticCondition.random) {
        return getRandomTarget(actionData, sourceEntityId);
    } else if (tacticEntry.condition === TacticCondition.lowestLife) {
        return getLowestLifeTarget(actionData, sourceEntityId);
    }

    return -1;
}

export function getValidatedPlayerAction(
    eid: EntityId,
    actionSlotKey: LoadoutSlotKey,
): Nullable<AbilityData> {
    const gameplayState = getGameplayState();
    if (
        gameplayState.combatState === "Inactive" ||
        gameplayState.combatState === "Gameover"
    ) {
        return null;
    }

    const actorState =
        getComponentRegistry().getComponentByEntityId<ActorStateComponent>(
            ActorStateComponent.name,
            eid,
        ) as ActorStateComponent;
    if (!actorState) {
        return null;
    }
    const actionData = actorState.actionData.get(actionSlotKey) as AbilityData;
    if (!actionData || actionData.trigger != AbilityTrigger.onActionPerform) {
        return null;
    }

    const abilityCost = (actionData.cost as number) || 0;

    if (abilityCost > 0) {
        const costAttributeName = getCostAttributeName(
            actionData,
            actionSlotKey,
        );
        const costAttribute = actorState.attributes[costAttributeName];
        if (!costAttribute || costAttribute.currentValue < abilityCost) {
            return null;
        }
        actorState.queuedCostAttributeName = costAttributeName;
    }

    return actionData;
}

export function getCostAttributeName(
    actionData: AbilityData,
    slotKey: LoadoutSlotKey,
): string {
    const costAttributeName = (actionData.costAttribute as string) || "";
    if (costAttributeName === "charges") {
        if (
            slotKey === LoadoutSlotKey.weapon1 ||
            slotKey === LoadoutSlotKey.weapon2
        ) {
            return "chargesWeapon";
        } else if (slotKey === LoadoutSlotKey.equipment1) {
            return "chargesEquip1";
        } else if (slotKey === LoadoutSlotKey.equipment2) {
            return "chargesEquip2";
        }
    }

    return costAttributeName;
}

export function queuePlayerAction(
    eid: EntityId,
    actionSlotKey: LoadoutSlotKey,
): void {
    const actorState =
        getComponentRegistry().getComponentByEntityId<ActorStateComponent>(
            ActorStateComponent.name,
            eid,
        ) as ActorStateComponent;
    if (!actorState) {
        return;
    }

    const actionData = getValidatedPlayerAction(eid, actionSlotKey);
    if (!actionData) {
        return;
    }

    actorState.queuedAction = actionData;
}

export function queueNPCAction(
    actionData: AbilityData,
    sourceEntityId: EntityId,
    actionSlotKey: LoadoutSlotKey,
): void {
    const sourceActorState =
        getComponentRegistry().getComponentByEntityId<ActorStateComponent>(
            ActorStateComponent.name,
            sourceEntityId,
        );
    if (!sourceActorState) {
        return;
    }

    const abilityCost = (actionData.cost as number) || 0;

    if (abilityCost > 0) {
        const costAttributeName = getCostAttributeName(
            actionData,
            actionSlotKey,
        );
        const costAttribute = sourceActorState.attributes[costAttributeName];
        if (!costAttribute || costAttribute.currentValue < abilityCost) {
            return;
        }
        sourceActorState.queuedCostAttributeName = costAttributeName;
    }

    sourceActorState.queuedAction = actionData;
}

export function createNewAbilityContext(
    actionToPerform: AbilityData,
): AbilityContext {
    const abilityContext = {
        abilityName: actionToPerform.name,
        target: `${actionToPerform.target}`,
        descriptors: actionToPerform.descriptors,
        effects: actionToPerform.effectData,
        abilityTargetContexts: [],
        actionContext: {
            cost: actionToPerform.cost || 0,
            costAttribute: actionToPerform.costAttribute || "",
            recovery: actionToPerform.recovery || 0,
        },
    };

    return abilityContext;
}

export function applyActionEffects(
    actionData: AbilityData,
    sourceEntityId: EntityId,
    targetEntityId: EntityId,
): void {
    const actorStateComponentArray = getActorStateComponentArray();
    const sourceActorState = actorStateComponentArray[sourceEntityId];
    if (!sourceActorState) {
        return;
    }

    const abilityContext = createNewAbilityContext(actionData);

    const targetActorState = actorStateComponentArray[targetEntityId];
    if (!targetActorState || targetActorState.isDefeated) {
        return;
    }

    abilityContext.abilityTargetContexts[targetEntityId] = {};
    const effectProps = {
        source: sourceActorState,
        target: targetActorState,
        abilityContext,
        abilityTargetIndex: targetEntityId,
    };

    triggerFeatEffects(
        {
            target: effectProps.target,
            source: effectProps.source,
            abilityContext: effectProps.abilityContext,
            abilityTargetIndex: effectProps.abilityTargetIndex,
        },
        AbilityTrigger.onActorAttackHit,
    );

    if (canScoreCriticalHit(actionData.descriptors)) {
        checkCriticalHit(actionData, effectProps);
    }
    calculateEffectModifier(actionData, effectProps);
    calculateAbilityEffects(effectProps);
    applyAbilityEffects(effectProps);
    renderAbilityEffects(effectProps);
    renderHitVFX(actionData, [targetEntityId]);

    startRenderQueue();
}

export function startActionRecovery(
    sourceActorState: ActorStateComponent,
    actionData: AbilityData,
): void {
    if (getGameplayState().combatState !== "Active") {
        return;
    }

    const totalHasteValue = calculateTotalAttributeValue(
        sourceActorState.attributes.haste,
        actionData.descriptors,
    );
    const totalRecovery = Math.max(
        (actionData.recovery || MINIMUM_RECOVERY) - totalHasteValue,
        MINIMUM_RECOVERY,
    );
    const recoveryTimerAttribute = sourceActorState.attributes.recoveryTimer;
    recoveryTimerAttribute.maximumValue = totalRecovery;
    recoveryTimerAttribute.currentValue = 0;
}

function canScoreCriticalHit(actionDescriptors: AbilityDescriptor[]): boolean {
    return (
        (actionDescriptors.includes(AbilityDescriptor.attack) &&
            actionDescriptors.includes(AbilityDescriptor.ranged)) ||
        (actionDescriptors.includes(AbilityDescriptor.attack) &&
            actionDescriptors.includes(AbilityDescriptor.melee))
    );
}

export function defeatActor(actor: ActorStateComponent) {
    const gameplayState = getGameplayState();
    const componentRegistry = container.resolve(ComponentRegistry);

    actor.isDefeated = true;
    releaseTargetSlots(actor);

    if (gameplayState.playerEntityIds.includes(actor.entityId)) {
        for (let i = 0; i < gameplayState.playerEntityIds.length; i++) {
            const eid = gameplayState.playerEntityIds[i];
            const playerData =
                componentRegistry.getComponentByEntityId<ActorStateComponent>(
                    ActorStateComponent.name,
                    eid,
                );
            if (!playerData.isDefeated) {
                return;
            }
        }

        gameplayState.combatState = "Gameover";
    } else {
        const enemyIndex = gameplayState.enemyEntityIds.indexOf(actor.entityId);
        if (enemyIndex >= 0) {
            gameplayState.enemyEntityIds.splice(enemyIndex, 1);
            removeEntity(getGameScene().world, actor.entityId);
        }

        for (let i = 0; i < gameplayState.enemyEntityIds.length; i++) {
            const eid = gameplayState.enemyEntityIds[i];
            const enemyData =
                componentRegistry.getComponentByEntityId<ActorStateComponent>(
                    ActorStateComponent.name,
                    eid,
                );
            if (!enemyData.isDefeated) {
                return;
            }
        }

        gameplayState.combatState = "Inactive";
    }
}

export function getRandomTarget(
    actionData: AbilityData,
    sourceEid: EntityId,
): EntityId {
    const targetEntityId = getTargetEntityIdsByActionTargetType(
        actionData.target,
        sourceEid,
    );
    const rand = RandomRange(0, targetEntityId.length - 1);
    const targetEid = targetEntityId[Math.round(rand)];
    return targetEid;
}

export function getLowestLifeTarget(
    actionData: AbilityData,
    sourceEid: EntityId,
): EntityId {
    const targetEntityId = getTargetEntityIdsByActionTargetType(
        actionData.target,
        sourceEid,
    );
    let lowestLifeEntityId = -1;
    let lowestLifeValue = Infinity;

    const componentRegistry = container.resolve(ComponentRegistry);
    const actorStateComponentArray =
        componentRegistry.getComponentArrayByComponentId<ActorStateComponent>(
            ActorStateComponent.name,
        );

    targetEntityId.forEach((eid: EntityId) => {
        const currLife =
            actorStateComponentArray[eid].attributes.life.currentValue;
        if (currLife < lowestLifeValue) {
            lowestLifeEntityId = eid;
            lowestLifeValue = currLife;
        }
    });
    return lowestLifeEntityId;
}

export function getTargetEntityIdsByActionTargetType(
    abilityTarget: AbilityTarget,
    sourceEntityId: EntityId,
): EntityId[] {
    const gameplayState = getGameplayState();

    // Create different classes for different kinds of ability targets
    switch (abilityTarget) {
        case AbilityTarget.self:
            return [sourceEntityId];
        case AbilityTarget.ally:
            if (abilityTarget === AbilityTarget.ally) {
                return [];
            } else {
                if (gameplayState.playerEntityIds.includes(sourceEntityId)) {
                    return gameplayState.playerEntityIds;
                } else if (
                    gameplayState.enemyEntityIds.includes(sourceEntityId)
                ) {
                    return gameplayState.enemyEntityIds;
                }
            }
        case AbilityTarget.enemy:
            if (abilityTarget === AbilityTarget.enemy) {
                return [];
            } else {
                if (gameplayState.playerEntityIds.includes(sourceEntityId)) {
                    return gameplayState.enemyEntityIds;
                } else if (
                    gameplayState.enemyEntityIds.includes(sourceEntityId)
                ) {
                    return gameplayState.playerEntityIds;
                }
            }
        default:
            return [];
    }
}

export async function spawnEncounterAtNode(
    encounterId: string,
    nodeId: string,
) {
    const gameScene = getGameScene();
    const actorStateComponentArray = getActorStateComponentArray();
    const encounter = gameScene.encounters[encounterId];
    const sceneNode = await getSceneNode(nodeId);

    if (!sceneNode) {
        return;
    }

    for (let i = 0; i < encounter.length; i++) {
        const enemyId = encounter[i];
        const offsetVector = new Vector3(
            0,
            0,
            COMBAT_ENEMY_SPAWN_Z_OFFSET +
                (encounter.length - 1) * -SPAWN_OFFSET +
                i * SPAWN_OFFSET * 2,
        );
        const spawnPosition = sceneNode.position
            .add(BASE_SPAWN_POSITION)
            .add(offsetVector);
        const newEnemy = await getEnemyFactory().createEntityFromFileAtPosition(
            enemyId,
            spawnPosition,
        );
        const enActorData = actorStateComponentArray[newEnemy];
        enActorData.name = enActorData.name.concat(
            ` ${String.fromCharCode(65 + i)}`,
        );
    }
}
