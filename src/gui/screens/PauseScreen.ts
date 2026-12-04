import {
    Container,
    Control,
    Rectangle,
    StackPanel,
    Image,
    Button,
} from "@babylonjs/gui";
import { Themes } from "../Themes";
import { SquadScreen } from "./SquadScreen";
import { MapScreen } from "./MapScreen";
import { GameScreen } from "./GameScreen";
import { getPublicRoot } from "src/modules/Utils";
import { Vector3 } from "@babylonjs/core";

enum ScreenPanelId {
    SquadScreen = "SquadScreen",
    MapScreen = "MapScreen",
    LogScreen = "LogScreen",
    SaveLoadScreen = "SaveLoadScreen",
    OptionsScreen = "OptionsScreen",
}

export class PauseScreen implements GameScreen {
    private rootContainer: Container;
    private screenPanelRootContainers: Map<ScreenPanelId, GameScreen> =
        new Map();

    public constructor() {
        this.rootContainer = new Container("ui_squadScreen");
        this.rootContainer.width = 1;
        this.rootContainer.height = 1;
        this.rootContainer.isPointerBlocker = true;

        const backgroundUI = new Rectangle("ui_squadScreenBackground");
        backgroundUI.width = 1;
        backgroundUI.height = 1;
        backgroundUI.thickness = 0;
        backgroundUI.background = Themes.primary3;
        this.rootContainer.addControl(backgroundUI);

        const squadScreen = new SquadScreen();
        this.rootContainer.addControl(squadScreen.getRoot());
        this.screenPanelRootContainers.set(
            ScreenPanelId.SquadScreen,
            squadScreen,
        );
        squadScreen.getRoot().isVisible = false;

        const mapScreen = new MapScreen();
        this.rootContainer.addControl(mapScreen.getRoot());
        this.screenPanelRootContainers.set(ScreenPanelId.MapScreen, mapScreen);
        mapScreen.getRoot().isVisible = false;

        const menuBar = this.createMenuBarUI();
        this.rootContainer.addControl(menuBar);
    }

    getRoot(): Container {
        return this.rootContainer;
    }

    showHide(show: boolean): void {
        this.rootContainer.isVisible = show;
        if (show) {
            this.setCurrentPanel(ScreenPanelId.SquadScreen);
        }
    }

    private createMenuBarUI(): Container {
        const menuBarUI = new StackPanel("ui_menuBar");
        menuBarUI.isVertical = false;
        menuBarUI.spacing = 12;
        menuBarUI.adaptWidthToChildren = true;
        menuBarUI.adaptHeightToChildren = true;
        menuBarUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        menuBarUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        menuBarUI.topInPixels = 48;

        for (let i = 0; i < Object.values(ScreenPanelId).length; i++) {
            menuBarUI.addControl(
                this.createMenuButtonUI(
                    i,
                    Object.values(ScreenPanelId)[i] as ScreenPanelId,
                ),
            );
        }

        return menuBarUI;
    }

    private createMenuButtonUI(
        slotIndex: number,
        screenPanelId: ScreenPanelId,
    ): Container {
        const thisPauseScreen = this;

        const menuButtonUI = new Button(`ui_menuButton_${slotIndex}`);
        menuButtonUI.widthInPixels = 32;
        menuButtonUI.heightInPixels = 32;
        menuButtonUI.background = Themes.primary3;
        menuButtonUI.color = Themes.primary1;
        menuButtonUI.thickness = 1;
        menuButtonUI.onPointerClickObservable.add(() => {
            thisPauseScreen.setCurrentPanel(screenPanelId);
        });

        const menuIcon = new Image(
            `ui_menuButtonIcon_${slotIndex}`,
            `${getPublicRoot()}/sprites/gui/icons/icon_${screenPanelId.toLowerCase()}.png`,
        );
        menuIcon.widthInPixels = 24;
        menuIcon.heightInPixels = 24;
        menuIcon.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        menuIcon.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        menuIcon.isPointerBlocker = false;
        menuButtonUI.addControl(menuIcon);

        return menuButtonUI;
    }

    public setCurrentPanel(screenPanelId: ScreenPanelId) {
        for (const entry of this.screenPanelRootContainers) {
            const screenId = entry[0];
            const panelRoot = entry[1];
            panelRoot.showHide(screenId === screenPanelId);
        }
    }
}
