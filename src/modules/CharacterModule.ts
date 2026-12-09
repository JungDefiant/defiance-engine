import { EntityId, removeEntity } from "bitecs";
import { getActorStateComponentArray } from "./ComponentModule";
import { getPlayerFactory } from "./FactoryModule";
import {
    getCampaignState,
    getControlState,
    getGameplayState,
    getGameScene,
    getUserInterfaceState,
} from "./GameStateModule";
import { getPlayerGuiComponentArray } from "./ComponentModule";
import {
    resetCombatModeActionManager,
    resetCombatModeControls,
} from "./ControlModule";

export async function loadStartingPlayerParty() {
    const campaignState = getCampaignState();
    const gameplayState = getGameplayState();
    const userInterfaceState = getUserInterfaceState();

    const partyCharacterIds = campaignState.startingPartyIds;

    const playerEntityIds: number[] = [];
    for (let i = 0; i < partyCharacterIds.length; i++) {
        const newPlayerCharacter = await loadPlayerCharacter(
            partyCharacterIds[i],
        );
        playerEntityIds.push(newPlayerCharacter);
    }

    gameplayState.playerEntityIds = playerEntityIds;
    setSelectedCharacter(playerEntityIds[0]);
    userInterfaceState.partyInfoHud.setPartyInfoEntryStack();
}

async function loadPlayerCharacter(charId: string): Promise<number> {
    const playerFactory = getPlayerFactory();
    const playerEntityId = await playerFactory.createEntityFromFile(charId);

    return playerEntityId;
}

export function resetPlayerActorState() {
    const gameplayState = getGameplayState();
    const actorStateComponentArray = getActorStateComponentArray();
    gameplayState.playerEntityIds.forEach((eid) => {
        const playerData = actorStateComponentArray[eid];
        const recoveryTimerAttribute = playerData.attributes.recoveryTimer;
        recoveryTimerAttribute.currentValue =
            recoveryTimerAttribute.maximumValue = 0;
        playerData.queuedAction = null;
    });
}

export function disposeEnemyEntities() {
    const gameplayState = getGameplayState();
    const world = getGameScene().world;
    gameplayState.enemyEntityIds.forEach((eid) => {
        removeEntity(world, eid);
    });
}

export function setSelectedCharacter(
    entityId: EntityId,
    isCombatMode?: boolean,
) {
    const gameplayState = getGameplayState();
    const controlState = getControlState();

    if (!gameplayState.playerEntityIds.includes(entityId)) {
        return;
    }

    const playerGuiComponentArray = getPlayerGuiComponentArray();

    gameplayState.selectedPlayerEntityId = entityId;
    controlState.currentCameraTargetEntityId = entityId;
    playerGuiComponentArray.forEach((gui, entityId) => {
        if (entityId === gameplayState.selectedPlayerEntityId) {
            gui.setSelected(true);
        } else {
            gui.setSelected(false);
        }
    });

    if (isCombatMode) {
        resetCombatModeControls();
        resetCombatModeActionManager();
    }
}
