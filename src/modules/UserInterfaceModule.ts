import {
    Color3,
    MeshBuilder,
    StandardMaterial,
    Texture,
    UniversalCamera,
    Vector3,
} from "@babylonjs/core";
import {
    AdvancedDynamicTexture,
    Button,
    Control,
    Image,
    TextBlock,
} from "@babylonjs/gui";
import DialogueHUD from "src/gui/DialogueHUD";
import ExploreHUD from "src/gui/ExploreHUD";
import PartyInfoHUD from "src/gui/PartyInfoHUD";
import { GameOverScreen } from "src/gui/screens/GameOverScreen";
import { ModalScreen } from "src/gui/screens/ModalScreen";
import { SquadScreen } from "src/gui/screens/SquadScreen";
import { TacticalPauseScreen } from "src/gui/screens/TacticalPauseScreen";
import { UserInterfaceScene } from "src/scenes/UserInterfaceScene";
import UserInterfaceState, {
    UserInterfaceStateProps,
} from "src/states/UserInterfaceState";
import {
    getCampaignState,
    getGameplayState,
    getGameScene,
    getGameStateRegistry,
    getUserInterfaceScene,
    getUserInterfaceState,
} from "./GameStateModule";
import { CreateTypography, Themes } from "src/gui/Themes";
import { GameScene } from "src/scenes/GameScene";
import { getPublicRoot } from "./Utils";
import { GameMode, LoadedModalJson } from "src/types/GameTypes";
import { playSFX } from "./AudioModule";
import {
    getActorStateComponentArray,
    getCharacterSpriteComponentArray,
} from "./ComponentModule";
import { getActorPosition } from "./Collision3DModule";
import { TARGET_HIGHLIGHT_DIAMETER } from "src/constants/CombatConstants";
import {
    ACTOR_GROUND_Y,
    RESOLUTION_HEIGHT,
    RESOLUTION_WIDTH,
} from "src/constants/GeneralConstants";
import { entityExists } from "bitecs";
import ActionBarHUD from "src/gui/ActionBarHUD";
import CombatLog from "src/gui/CombatLog";
import MessageDisplay from "src/gui/MessageDisplay";
import { PauseScreen } from "src/gui/screens/PauseScreen";

export async function loadModalMap(modalIds: string[]): Promise<void> {
    const campaignState = getCampaignState();
    const userInterfaceState = getUserInterfaceState();

    modalIds.forEach(async (ref) => {
        const response = await fetch(
            `${getPublicRoot()}/data/campaigns/${campaignState.campaignId}/modals/${ref}.json`,
        );
        const modalJson = (await response.json()) as LoadedModalJson;

        if (!modalJson) {
            return;
        }

        userInterfaceState.modalMap.set(modalJson.id, modalJson);
    });
}

export async function clearSceneGUI() {
    const userInterfaceState = getUserInterfaceState();
    userInterfaceState.sceneGUI.getChildren().forEach((control) => {
        control.dispose();
    });
}

function createMainUI(uiScene: UserInterfaceScene) {
    const mainUI = AdvancedDynamicTexture.CreateFullscreenUI(
        "ui_main",
        true,
        uiScene,
        Texture.NEAREST_SAMPLINGMODE,
    );
    mainUI.idealWidth = RESOLUTION_WIDTH;
    mainUI.idealHeight = RESOLUTION_HEIGHT;
    return mainUI;
}

function createSceneUI(scene: GameScene) {
    const sceneGUI = AdvancedDynamicTexture.CreateFullscreenUI(
        "ui_scene",
        true,
        scene,
        Texture.NEAREST_SAMPLINGMODE,
    );
    sceneGUI.idealWidth = RESOLUTION_WIDTH;
    sceneGUI.idealHeight = RESOLUTION_HEIGHT;
    sceneGUI.useInvalidateRectOptimization = false;
    return sceneGUI;
}

function createUICamera(uiScene: UserInterfaceScene) {
    const uiCamera = new UniversalCamera("cam_gui", Vector3.Zero(), uiScene);
    uiCamera.attachControl(false);
    return uiCamera;
}

function createGameOverScreen(mainUI: AdvancedDynamicTexture) {
    const gameOverScreen = new GameOverScreen();
    mainUI.addControl(gameOverScreen.getRoot());
    gameOverScreen.showHide(false);
    return gameOverScreen;
}

function createModalScreen(mainUI: AdvancedDynamicTexture) {
    const modalScreen = new ModalScreen();
    mainUI.addControl(modalScreen.getRoot());
    return modalScreen;
}

function createTacticalPauseScreen(mainUI: AdvancedDynamicTexture) {
    const tacticalPauseScreen = new TacticalPauseScreen();
    mainUI.addControl(tacticalPauseScreen.getRoot());
    tacticalPauseScreen.showHide(false);
    return tacticalPauseScreen;
}

function createPauseScreen(mainUI: AdvancedDynamicTexture) {
    const pauseScreen = new PauseScreen();
    mainUI.addControl(pauseScreen.getRoot());
    pauseScreen.showHide(false);
    return pauseScreen;
}

function createDialogueHUD(mainUI: AdvancedDynamicTexture) {
    const dialogueHud = new DialogueHUD();
    mainUI.addControl(dialogueHud.createHudRoot());
    dialogueHud.showHideHud(false);
    return dialogueHud;
}

function createExploreHUD(mainUI: AdvancedDynamicTexture) {
    const exploreHud = new ExploreHUD();
    mainUI.addControl(exploreHud.createHudRoot());
    exploreHud.showHideHud(false);
    return exploreHud;
}

function createPartyInfoHUD(mainUI: AdvancedDynamicTexture) {
    const partyInfoHud = new PartyInfoHUD();
    mainUI.addControl(partyInfoHud.createHudRoot());
    return partyInfoHud;
}

function createActionBarHUD(mainUI: AdvancedDynamicTexture) {
    const actionBarHUD = new ActionBarHUD();
    mainUI.addControl(actionBarHUD.createHudRoot());
    actionBarHUD.showHideHud(true);
    return actionBarHUD;
}

function createCombatLogUI(mainUI: AdvancedDynamicTexture) {
    const combatLogUI = new CombatLog();
    mainUI.addControl(combatLogUI.createHudRoot());
    combatLogUI.showHideHud(false);
    return combatLogUI;
}

function createMessageDisplayUI(mainUI: AdvancedDynamicTexture) {
    const messageDisplayUI = new MessageDisplay();
    mainUI.addControl(messageDisplayUI.createHudRoot());
    messageDisplayUI.showHideHud(false);
    return messageDisplayUI;
}

interface ButtonProps {
    isCentered: boolean;
    text?: string;
    imageUrl?: string;
    sfxId?: string;
    sfxBaseUrl?: string;
}

export function createButton(name: string, props: ButtonProps): Button {
    const newButton = new Button(name);

    if (props.sfxId && props.sfxBaseUrl) {
        const sfxId = props.sfxId;
        const sfxBaseUrl = props.sfxBaseUrl;
        newButton.onPointerClickObservable.add(() => {
            playSFX(sfxId, sfxBaseUrl);
        });
    }

    if (props.imageUrl) {
        const iconImage = new Image(name + "_icon", props.imageUrl);
        if (props.text) {
            iconImage.width = 0.2;
            iconImage.stretch = Image.STRETCH_UNIFORM;
        } else {
            iconImage.stretch = Image.STRETCH_FILL;
        }
        iconImage.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        newButton.addControl(iconImage);
    }

    if (props.text) {
        const textBlock = new TextBlock(name + "_text", props.text);
        textBlock.textWrapping = true;
        textBlock.textHorizontalAlignment = props.isCentered
            ? Control.HORIZONTAL_ALIGNMENT_CENTER
            : Control.HORIZONTAL_ALIGNMENT_LEFT;
        newButton.addControl(textBlock);
    }

    return newButton;
}

export function createUserInterfaceState() {
    const userInterfaceScene = getUserInterfaceScene();
    const uiCamera = createUICamera(userInterfaceScene);
    userInterfaceScene.activeCamera = uiCamera;
    const mainUI = createMainUI(userInterfaceScene);
    const sceneUI = createSceneUI(getGameScene());
    CreateTypography(mainUI);
    document.fonts.ready.then(() => {
        mainUI.markAsDirty();
    });
    document.fonts.ready.then(() => {
        sceneUI.markAsDirty();
    });
    const exploreHud = createExploreHUD(mainUI);
    const actionBarHud = createActionBarHUD(mainUI);
    const combatLogUI = createCombatLogUI(mainUI);
    const messageDisplayUI = createMessageDisplayUI(mainUI);
    const tacticalPauseScreen = createTacticalPauseScreen(mainUI);
    const partyInfoHud = createPartyInfoHUD(mainUI);
    const dialogueHud = createDialogueHUD(mainUI);
    const modalScreen = createModalScreen(mainUI);
    const gameOverScreen = createGameOverScreen(mainUI);
    const pauseScreen = createPauseScreen(mainUI);
    const newUserInterfaceState = new UserInterfaceState({
        mainUI,
        sceneUI,
        exploreHud,
        tacticalPauseScreen,
        partyInfoHud,
        dialogueHud,
        actionBarHud,
        combatLogUI,
        messageDisplayUI,
        modalScreen,
        gameOverScreen,
        pauseScreen,
    } as UserInterfaceStateProps);
    getGameStateRegistry().registerNewGameState(
        UserInterfaceState.name,
        newUserInterfaceState,
    );
    return newUserInterfaceState;
}

export function clearCombatHudEntries() {
    const userInterfaceState = getUserInterfaceState();
    userInterfaceState.combatLogUI.clearCombatEntries();
}

export function setUserInterfaceGameMode(newMode: GameMode) {
    const userInterfaceState = getUserInterfaceState();
    userInterfaceState.combatLogUI.showHideHud(newMode === "Combat");
    userInterfaceState.dialogueHud.showHideHud(newMode === "Dialogue");
    userInterfaceState.partyInfoHud.showHideHud(newMode !== "Dialogue");
    userInterfaceState.actionBarHUD.showHideHud(newMode !== "Dialogue");
}

export function showModal(modalId: string) {
    const userInterfaceState = getUserInterfaceState();
    const modalData = userInterfaceState.modalMap.get(modalId);
    if (!modalData) {
        return;
    }
    userInterfaceState.modalScreen.setNewPages(modalData.pages);
    userInterfaceState.modalScreen.showHide(true);
}

export function updateTargetHighlight(): void {
    const gameScene = getGameScene();
    const gameplayState = getGameplayState();
    const userInterfaceState = getUserInterfaceState();
    const actorStateComponentArray = getActorStateComponentArray();

    const targetEid =
        actorStateComponentArray[gameplayState.selectedPlayerEntityId]
            .currentTargetEntityId;
    let targetHighlightMesh = userInterfaceState.targetHighlightMesh;

    if (
        targetEid === undefined ||
        targetEid < 0 ||
        !entityExists(gameScene.world, targetEid)
    ) {
        if (targetHighlightMesh) {
            targetHighlightMesh.setEnabled(false);
        }
        return;
    }

    const targetActorState = actorStateComponentArray[targetEid];
    const targetPosition = getActorPosition(targetEid);

    if (!targetActorState || targetActorState.isDefeated || !targetPosition) {
        if (targetHighlightMesh) {
            targetHighlightMesh.setEnabled(false);
        }
        return;
    }

    const targetSprite = getCharacterSpriteComponentArray()[targetEid];
    const targetSpriteMesh = targetSprite?.getValue();
    if (
        !targetSpriteMesh ||
        !targetSpriteMesh.isVisible ||
        !targetSpriteMesh.isPickable
    ) {
        if (targetHighlightMesh) {
            targetHighlightMesh.setEnabled(false);
        }
        return;
    }

    if (!targetHighlightMesh) {
        targetHighlightMesh = MeshBuilder.CreateTorus(
            "targetHighlight",
            {
                diameter: TARGET_HIGHLIGHT_DIAMETER,
                thickness: 0.04,
                tessellation: 24,
            },
            gameScene,
        );
        targetHighlightMesh.isPickable = false;

        const highlightMaterial = new StandardMaterial(
            "mat_targetHighlight",
            gameScene,
        );
        highlightMaterial.diffuseColor = Color3.FromHexString(
            Themes.secondary3,
        );
        highlightMaterial.emissiveColor = Color3.FromHexString(
            Themes.secondary3,
        );
        highlightMaterial.disableLighting = true;
        targetHighlightMesh.material = highlightMaterial;

        userInterfaceState.targetHighlightMesh = targetHighlightMesh;
    }

    targetHighlightMesh.setEnabled(true);
    targetHighlightMesh.position.copyFrom(targetPosition);
    targetHighlightMesh.position.y = ACTOR_GROUND_Y + 0.02;
}
