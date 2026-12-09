import {
    AbstractMesh,
    ActionEvent,
    ActionManager,
    ExecuteCodeAction,
    UniversalCamera,
    Vector3,
} from "@babylonjs/core";
import { PAUSE_TACTICALPAUSE } from "src/constants/GeneralConstants";
import { getGameCanvas } from "./SceneModule";
import { setTacticalPause } from "./CombatModule";
import {
    beginActionTargeting,
    cancelActionTargeting,
    resetTargetingInControlState,
} from "./ActionTargetingModule";
import {
    getControlState,
    getGameScene,
    getGameplayState,
    getUserInterfaceState,
} from "./GameStateModule";
import { setSelectedCharacter } from "./CharacterModule";
import { getActorStateComponentArray } from "./ComponentModule";
import ControlState from "src/states/ControlState";
import {
    AbilityData,
    AbilityTarget,
    LoadoutSlotKey,
} from "src/types/AbilityTypes";
import { getActorPosition } from "./Collision3DModule";
import { EntityId } from "bitecs";
import {
    BASE_SPAWN_POSITION,
    COMBAT_ENEMY_SPAWN_Z_OFFSET,
    SPAWN_OFFSET,
} from "src/constants/CombatConstants";
import { getEnemyFactory } from "./FactoryModule";
import { startDialogue } from "./DialogueModule";

export function clearActionPause() {
    const controlState = getControlState();
    resetTargetingInControlState();
    if (controlState.actionPauseSet.size > 0) {
        controlState.actionPauseSet.clear();
    }
}

export function clearControlPause() {
    const controlState = getControlState();
    if (controlState.controlPauseSet.size > 0) {
        controlState.controlPauseSet.clear();
    }
}

export function attachCameraControl(): boolean {
    const gameCanvas = getGameCanvas();
    const gameScene = getGameScene();
    const camera = gameScene.activeCamera as UniversalCamera;
    if (camera && gameCanvas) {
        camera.attachControl(gameCanvas);
        return true;
    } else {
        return false;
    }
}

export function detachCameraControl(): boolean {
    const gameScene = getGameScene();
    const camera = gameScene.activeCamera as UniversalCamera;
    if (camera) {
        camera.detachControl();
        return true;
    } else {
        return false;
    }
}

function startPlayerAction(actionSlotKey: LoadoutSlotKey) {
    const controlState = getControlState();
    const gameplayState = getGameplayState();
    if (controlState.controlPauseSet.size > 0) {
        return;
    }
    beginActionTargeting(gameplayState.selectedPlayerEntityId, actionSlotKey);
}

function registerPowerKeyBindings(
    actionManager: ActionManager,
    controlState: ControlState,
) {
    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.weaponAbilityKey,
            },
            () => {
                startPlayerAction(LoadoutSlotKey.weapon2);
            },
        ),
    );

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.equipment1Key,
            },
            () => {
                startPlayerAction(LoadoutSlotKey.equipment1);
            },
        ),
    );

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.equipment2Key,
            },
            () => {
                startPlayerAction(LoadoutSlotKey.equipment2);
            },
        ),
    );

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.mutationKey,
            },
            () => {
                startPlayerAction(LoadoutSlotKey.mutation);
            },
        ),
    );
}

function getSwitchPlayerFunction(
    selectionDirection: number,
    isCombatMode?: boolean,
): (evt: ActionEvent) => void {
    return () => {
        const gameplayState = getGameplayState();
        const controlState = getControlState();
        if (controlState.controlPauseSet.size > 0) {
            return;
        }
        const currentSelectedPlayerEntityIdIndex =
            gameplayState.playerEntityIds.findIndex(
                (x) => x === gameplayState.selectedPlayerEntityId,
            );
        const newSelectedPlayerEntityIdIndex =
            (currentSelectedPlayerEntityIdIndex +
                selectionDirection +
                gameplayState.playerEntityIds.length) %
            gameplayState.playerEntityIds.length;
        setSelectedCharacter(
            gameplayState.playerEntityIds[newSelectedPlayerEntityIdIndex],
            isCombatMode,
        );
    };
}

function registerSwitchPlayerBindings(
    actionManager: ActionManager,
    controlState: ControlState,
    isCombatMode?: boolean,
) {
    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.switchPlayerLeft,
            },
            getSwitchPlayerFunction(-1, isCombatMode),
        ),
    );
    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.switchPlayerRight,
            },
            getSwitchPlayerFunction(1, isCombatMode),
        ),
    );
}

export function resetExploreModeControls() {
    const userInterfaceState = getUserInterfaceState();
    const controlState = getControlState();

    if (attachCameraControl()) {
        userInterfaceState.sceneGUI.rootContainer.isVisible = true;
        controlState.exploreGUIControls.forEach((child) => {
            child.isVisible = true;
        });
    }
}

export function resetExploreModeActionManager() {
    const gameScene = getGameScene();
    const controlState = getControlState();

    const userInterfaceState = getUserInterfaceState();
    const gameplayState = getGameplayState();
    const actorStateComponentArray = getActorStateComponentArray();
    const actorState =
        actorStateComponentArray[gameplayState.selectedPlayerEntityId];
    if (actorState) {
        userInterfaceState.actionBarHUD.setActionBar(actorState);
    }

    if (controlState.actionManager) {
        controlState.actionManager.dispose();
        controlState.actionManager = null;
    }

    const actionManager = new ActionManager(gameScene);

    registerPowerKeyBindings(actionManager, controlState);
    registerSwitchPlayerBindings(actionManager, controlState, false);

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.debugStartCombat,
            },
            () => {
                if (
                    controlState.controlPauseSet.size > 0 ||
                    controlState.actionPauseSet.size > 0
                ) {
                    return;
                }
                const gameScene = getGameScene();
                const firstEncounterId = Object.keys(gameScene.encounters)[0];
                const encounter = gameScene.encounters[firstEncounterId];

                for (let i = 0; i < encounter.length; i++) {
                    const enId = encounter[i];
                    const offsetVector = new Vector3(
                        0,
                        0,
                        COMBAT_ENEMY_SPAWN_Z_OFFSET +
                            (encounter.length - 1) * -SPAWN_OFFSET +
                            i * SPAWN_OFFSET * 2,
                    );
                    const spawnPosition = BASE_SPAWN_POSITION.add(offsetVector);
                    Promise.resolve(
                        getEnemyFactory().createEntityFromFileAtPosition(
                            enId,
                            spawnPosition,
                        ),
                    )
                        .then((newEnemy) => {
                            gameplayState.enemyEntityIds.push(newEnemy);
                            const enActorData =
                                actorStateComponentArray[newEnemy];
                            enActorData.name = enActorData.name.concat(
                                ` ${String.fromCharCode(65 + i)}`,
                            );
                        })
                        .catch((error) => console.error(error));
                }
            },
        ),
    );

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.debugStartDialogue,
            },
            () => {
                startDialogue("ch0_start");
            },
        ),
    );

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.openPauseScreen,
            },
            () => {
                const pauseScreen = getUserInterfaceState().pauseScreen;
                pauseScreen.showHide(!pauseScreen.getRoot().isVisible);
            },
        ),
    );

    controlState.actionManager = actionManager;
    gameScene.actionManager = actionManager;
}

export function resetCombatModeControls() {
    const userInterfaceState = getUserInterfaceState();
    const controlState = getControlState();

    if (detachCameraControl()) {
        userInterfaceState.sceneGUI.rootContainer.isVisible = true;

        controlState.exploreGUIControls.forEach((child) => {
            child.isVisible = true;
        });
    }
}

export function resetCombatModeActionManager() {
    const gameScene = getGameScene();
    const controlState = getControlState();
    const userInterfaceState = getUserInterfaceState();
    const gameplayState = getGameplayState();
    const actorStateComponentArray = getActorStateComponentArray();
    const actorState =
        actorStateComponentArray[gameplayState.selectedPlayerEntityId];
    if (actorState) {
        userInterfaceState.actionBarHUD.setActionBar(actorState);
    }

    if (controlState.actionManager) {
        controlState.actionManager.dispose();
        controlState.actionManager = null;
    }

    const actionManager = new ActionManager(gameScene);

    registerPowerKeyBindings(actionManager, controlState);
    registerSwitchPlayerBindings(actionManager, controlState, true);

    actionManager.registerAction(
        new ExecuteCodeAction(
            {
                trigger: ActionManager.OnKeyDownTrigger,
                parameter: controlState.controlSettings.tacticalPause,
            },
            () => {
                if (controlState.controlPauseSet.size > 0) {
                    return;
                }
                if (controlState.isTargetingAction) {
                    cancelActionTargeting();
                    return;
                }
                setTacticalPause(
                    !controlState.actionPauseSet.has(PAUSE_TACTICALPAUSE),
                );
            },
        ),
    );

    controlState.actionManager = actionManager;
    gameScene.actionManager = actionManager;
}

export function resetDialogueModeControls() {
    const userInterfaceState = getUserInterfaceState();
    const controlState = getControlState();
    const camera = getGameScene().activeCamera as UniversalCamera;

    if (camera) {
        camera.detachControl();
        userInterfaceState.sceneGUI.rootContainer.isVisible = false;
        controlState.exploreGUIControls.forEach((child) => {
            child.isVisible = false;
        });
    }
}

export function getAimDirectionFromPointer(sourcePosition: Vector3): Vector3 {
    const gameScene = getGameScene();
    const aimDirection = new Vector3(0, 0, -1);

    if (gameScene.activeCamera) {
        const pickResult = gameScene.pick(
            gameScene.pointerX,
            gameScene.pointerY,
            (mesh) => !isExcludedFromAimPicking(mesh),
        );
        if (pickResult?.hit && pickResult.pickedPoint) {
            const pointerDirection =
                pickResult.pickedPoint.subtract(sourcePosition);
            pointerDirection.y = 0;
            if (pointerDirection.lengthSquared() > 0.0001) {
                return pointerDirection.normalize();
            }
        }

        const cameraForward = gameScene.activeCamera.getForwardRay().direction;
        cameraForward.y = 0;
        if (cameraForward.lengthSquared() > 0.0001) {
            return cameraForward.normalize();
        }
    }

    return aimDirection;
}

function isExcludedFromAimPicking(mesh: AbstractMesh): boolean {
    if (!mesh.isVisible || !mesh.isPickable) {
        return true;
    }

    return (
        mesh.name === "skybox" ||
        mesh.name === "targetHighlight" ||
        mesh.name.startsWith("pcSprite_") ||
        mesh.name.startsWith("enBattlerSprite_") ||
        mesh.name.startsWith("abilityProjectile_")
    );
}

export function getTargetableActors(
    sourceEntityId: EntityId,
    actionData: AbilityData,
): EntityId[] {
    const gameplayState = getGameplayState();
    const actorStateComponentArray = getActorStateComponentArray();
    const isPlayer = gameplayState.playerEntityIds.includes(sourceEntityId);

    const wantsEnemies = actionData.target === AbilityTarget.enemy;
    const wantsAllies = actionData.target === AbilityTarget.ally;

    let candidateEids: EntityId[] = [];
    if (wantsEnemies) {
        candidateEids = isPlayer
            ? gameplayState.enemyEntityIds
            : gameplayState.playerEntityIds;
    } else if (wantsAllies) {
        candidateEids = isPlayer
            ? gameplayState.playerEntityIds
            : gameplayState.enemyEntityIds;
    }

    return candidateEids.filter((entityId) => {
        if (
            (entityId === sourceEntityId && !wantsAllies) ||
            !getActorPosition(entityId)
        ) {
            return false;
        }
        const actorState = actorStateComponentArray[entityId];
        return actorState && !actorState.isDefeated;
    });
}
