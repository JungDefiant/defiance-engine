import { Nullable } from "@babylonjs/core";
import {
    Container,
    Control,
    Grid,
    Image,
    Rectangle,
    ScrollBar,
    StackPanel,
    TextBlock,
} from "@babylonjs/gui";
import { Themes } from "../Themes";
import {
    getActorStateComponentArray,
    getPlayerGuiComponentArray,
} from "src/modules/ComponentModule";
import { getGameplayState } from "src/modules/GameStateModule";
import { AbilityData, LoadoutSlotKey } from "src/types/AbilityTypes";
import { EntityId } from "bitecs";

interface SquadSlotRowUI {
    rowContainer: Rectangle;
    labelText: TextBlock;
    buttonUI: Rectangle;
}

export class SquadScreen {
    private rootContainer: Container;
    private partySelectionEntryStack: Nullable<StackPanel> = null;

    private featsEntryStack: Nullable<StackPanel> = null;
    private featsScrollbar: Nullable<ScrollBar> = null;

    private statValueTextBlocks: TextBlock[] = [];
    private attributeValueTextBlocks: TextBlock[] = [];
    private powerLabelTextBlocks: Map<LoadoutSlotKey, TextBlock> = new Map();
    private portraitHighlightUI: Map<EntityId, Rectangle> = new Map();

    private selectedPlayer: EntityId;

    private readonly STAT_LABELS = [
        {
            label: "LIFE POINTS",
            color: Themes.secondary3,
            attribute: "lifePoints",
        },
        {
            label: "WILL POINTS",
            color: Themes.secondary1,
            attribute: "willPoints",
        },
    ];
    private readonly ATTRIBUTE_LABELS = [
        { label: "MIGHT", attribute: "might" },
        { label: "IMPULSE", attribute: "impulse" },
        { label: "GUILE", attribute: "guile" },
        { label: "HEART", attribute: "heart" },
    ];
    private readonly POWER_LABELS = [
        { label: "Accessory", key: LoadoutSlotKey.accessory },
        { label: "Weapon", key: LoadoutSlotKey.weapon1 },
        { label: "", key: LoadoutSlotKey.weapon2 },
        { label: "Equipment", key: LoadoutSlotKey.equipment1 },
        { label: "", key: LoadoutSlotKey.equipment2 },
        { label: "Mutation", key: LoadoutSlotKey.mutation },
    ];
    private readonly MAX_VISIBLE_FEAT_ENTRIES = 5;
    private readonly SCREEN_WIDTH = 600;
    private readonly SCREEN_HEIGHT = 480;
    private readonly COLUMN_CONTENT_WIDTH = 260;
    private readonly COLUMN_SPACING = 12;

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

        const panelUI = this.createPanelUI();
        this.rootContainer.addControl(panelUI);

        this.selectedPlayer = -1;
    }

    public getRoot(): Container {
        return this.rootContainer;
    }

    public showHide(show: boolean): void {
        this.rootContainer.isVisible = show;
        if (show) {
            this.setPartySelection();
            this.setSelectedPlayer(getGameplayState().playerEntityIds[0]);
        }
    }

    public setPartySelection() {
        if (!this.partySelectionEntryStack) {
            return;
        }

        if (
            this.partySelectionEntryStack.children &&
            this.partySelectionEntryStack.children.length > 0
        ) {
            this.partySelectionEntryStack.clearControls();
        }

        const gameplayState = getGameplayState();
        const actorStateComponentArray = getActorStateComponentArray();

        for (const entityId of gameplayState.playerEntityIds) {
            if (entityId < 0) {
                continue;
            }
            const actorState = actorStateComponentArray[entityId];
            const portraitUI = this.createPortraitUI(
                entityId,
                `sprites/characters/${actorState.spriteUrl}`,
            );
            this.portraitHighlightUI.set(entityId, portraitUI.highlight);
            this.partySelectionEntryStack.addControl(portraitUI.root);
            if (this.selectedPlayer === entityId) {
                portraitUI.highlight.thickness = 8;
            } else {
                portraitUI.highlight.thickness = 0;
            }
        }
    }

    public setSelectedPlayer(entityId: EntityId) {
        const selectedPlayerActorState =
            getActorStateComponentArray()[entityId];
        for (let i = 0; i < this.STAT_LABELS.length; i++) {
            const attribute =
                selectedPlayerActorState.attributes[
                    this.STAT_LABELS[i].attribute
                ];
            this.setStatValue(
                i,
                attribute.currentValue,
                attribute.maximumValue,
            );
        }

        for (let i = 0; i < this.STAT_LABELS.length; i++) {
            const attribute =
                selectedPlayerActorState.attributes[
                    this.STAT_LABELS[i].attribute
                ];
            this.setStatValue(
                i,
                attribute.currentValue,
                attribute.maximumValue,
            );
        }

        for (let entry of this.powerLabelTextBlocks) {
            const loadoutKey = entry[0];
            const actionData =
                selectedPlayerActorState.actionData.get(loadoutKey);
            if (actionData) {
                this.setPowerEntry(loadoutKey, actionData?.name || "");
            } else {
                this.setPowerEntry(loadoutKey, "-");
            }
        }

        const featEntries = [];
        for (let featData of selectedPlayerActorState.featData) {
            featEntries.push({
                name: featData.name,
                iconSource: featData.iconURL || "",
            });
        }

        this.setFeatEntries(featEntries);

        const previousPortraitHighlight = this.portraitHighlightUI.get(
            this.selectedPlayer,
        );
        if (previousPortraitHighlight) {
            previousPortraitHighlight.thickness = 0;
        }

        const newPortraitHighlight = this.portraitHighlightUI.get(entityId);
        if (newPortraitHighlight) {
            newPortraitHighlight.thickness = 8;
        }

        this.selectedPlayer = entityId;
    }

    public setStatValue(
        statIndex: number,
        currentValue: number,
        maximumValue: number,
    ): void {
        const statValueText = this.statValueTextBlocks[statIndex];
        if (!statValueText) {
            return;
        }

        statValueText.text = `${Math.round(currentValue)} / ${Math.round(maximumValue)}`;
    }

    public setAttributeValue(attributeIndex: number, value: number): void {
        const attributeValueText =
            this.attributeValueTextBlocks[attributeIndex];
        if (!attributeValueText) {
            return;
        }

        attributeValueText.text = `${Math.round(value)}`;
    }

    public setPowerEntry(
        loadoutSlotKey: LoadoutSlotKey,
        entryName: string,
    ): void {
        const powerEntry = this.powerLabelTextBlocks.get(loadoutSlotKey);
        if (powerEntry) {
            this.setLabelText(powerEntry, entryName);
        }
    }

    public setFeatEntries(
        entries: { name: string; iconSource: string }[],
    ): void {
        const featsEntryStack = this.featsEntryStack;
        if (!featsEntryStack) {
            return;
        }

        featsEntryStack.clearControls();

        entries.forEach((entry, index) => {
            featsEntryStack.addControl(
                this.createFeatEntryRowUI(index, entry.name, entry.iconSource),
            );
        });

        const featsScrollbar = this.featsScrollbar;
        if (!featsScrollbar) {
            return;
        }

        if (entries.length > this.MAX_VISIBLE_FEAT_ENTRIES) {
            featsScrollbar.alpha = 1;
            featsScrollbar.thumbWidth =
                (100 * this.MAX_VISIBLE_FEAT_ENTRIES) / entries.length;
        } else {
            featsScrollbar.alpha = 0;
            featsScrollbar.thumbWidth = 100;
        }
    }

    private setLabelText(labelText: TextBlock, entryName: string): void {
        if (!labelText) {
            return;
        }

        labelText.text = entryName;
    }

    private createPanelUI(): Container {
        const panelUI = new Rectangle("ui_squadPanel");
        panelUI.widthInPixels = this.SCREEN_WIDTH;
        panelUI.heightInPixels = this.SCREEN_HEIGHT;
        panelUI.background = Themes.primary3;
        panelUI.color = Themes.primary1;
        panelUI.thickness = 1;
        panelUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        panelUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        panelUI.clipContent = false;

        const columnStackPanel = new StackPanel("ui_columnStackPanel");
        columnStackPanel.width = 1;
        columnStackPanel.height = 1;
        columnStackPanel.isVertical = false;
        panelUI.addControl(columnStackPanel);

        const leftColumnStack = this.buildLeftColumnUI();
        columnStackPanel.addControl(leftColumnStack);

        const rightColumnStack = this.buildRightColumnUI();
        columnStackPanel.addControl(rightColumnStack);

        const partySelectionStack = this.buildPartySelectionUI();
        panelUI.addControl(partySelectionStack);
        this.partySelectionEntryStack = partySelectionStack;

        const menuBar = this.createMenuBarUI();
        panelUI.addControl(menuBar);

        return panelUI;
    }

    private buildLeftColumnUI(): StackPanel {
        const leftColumnStack = new StackPanel("");
        leftColumnStack.widthInPixels = this.SCREEN_WIDTH / 2;
        leftColumnStack.heightInPixels = this.SCREEN_HEIGHT;
        leftColumnStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        leftColumnStack.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        leftColumnStack.spacing = this.COLUMN_SPACING;
        leftColumnStack.topInPixels = 32;

        const squadAttributesStackPanel = new StackPanel(
            "ui_squadAttributesStackPanel",
        );
        squadAttributesStackPanel.adaptHeightToChildren = true;
        leftColumnStack.addControl(squadAttributesStackPanel);

        const squadAttributesHeaderUI = this.createSectionHeaderUI(
            "ui_squadAttributesHeader",
            "ATTRIBUTES",
        );
        squadAttributesStackPanel.addControl(squadAttributesHeaderUI);

        const GRID_WIDTH = 2;
        const GRID_HEIGHT_PER_ROW = 24;
        const squadAttributesGrid = new Grid("ui_squadAttributesGrid");
        squadAttributesGrid.widthInPixels = this.COLUMN_CONTENT_WIDTH;
        squadAttributesGrid.heightInPixels =
            GRID_HEIGHT_PER_ROW *
            Math.ceil(this.ATTRIBUTE_LABELS.length / GRID_WIDTH);
        squadAttributesGrid.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        squadAttributesGrid.addColumnDefinition(
            this.COLUMN_CONTENT_WIDTH / 2 - 1,
            true,
        );
        squadAttributesGrid.addColumnDefinition(
            this.COLUMN_CONTENT_WIDTH / 2 - 1,
            true,
        );
        squadAttributesGrid.addRowDefinition(GRID_HEIGHT_PER_ROW, true);
        squadAttributesGrid.addRowDefinition(GRID_HEIGHT_PER_ROW, true);
        squadAttributesStackPanel.addControl(squadAttributesGrid);

        for (let i = 0; i < this.ATTRIBUTE_LABELS.length; i++) {
            const attributeRowUI = this.createAttributeRowUI(i);
            squadAttributesGrid.addControl(
                attributeRowUI,
                Math.floor(i / GRID_WIDTH),
                i % GRID_WIDTH,
            );
        }

        const statRowStackPanel = new StackPanel("ui_statRowStackPanel");
        leftColumnStack.addControl(statRowStackPanel);

        for (let i = 0; i < this.STAT_LABELS.length; i++) {
            const statRowUI = this.createStatRowUI(i);
            statRowStackPanel.addControl(statRowUI);
        }

        const squadPowersStackPanel = new StackPanel(
            "ui_squadPowersStackPanel",
        );
        leftColumnStack.addControl(squadPowersStackPanel);

        const squadPowersHeaderUI = this.createSectionHeaderUI(
            "ui_squadPowersHeader",
            "LOADOUT",
        );
        squadPowersStackPanel.addControl(squadPowersHeaderUI);

        for (let i = 0; i < this.POWER_LABELS.length; i++) {
            const labelInfo = this.POWER_LABELS[i];
            const powerRowUI = this.createPowerSlotRowUI(
                labelInfo.key,
                labelInfo.label,
            );
            squadPowersStackPanel.addControl(powerRowUI.rowContainer);
            this.powerLabelTextBlocks.set(labelInfo.key, powerRowUI.labelText);
        }

        return leftColumnStack;
    }

    private buildRightColumnUI(): StackPanel {
        const rightColumnStack = new StackPanel("");
        rightColumnStack.widthInPixels = this.SCREEN_WIDTH / 2;
        rightColumnStack.heightInPixels = this.SCREEN_HEIGHT;
        rightColumnStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        rightColumnStack.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        rightColumnStack.spacing = this.COLUMN_SPACING;
        rightColumnStack.topInPixels = 32;

        const featsSectionStackPanel = new StackPanel(
            "ui_featsSectionStackPanel",
        );
        rightColumnStack.addControl(featsSectionStackPanel);

        const featsSectionHeaderUI = this.createSectionHeaderUI(
            "ui_squadFeatsHeader",
            "FEATS",
        );
        featsSectionStackPanel.addControl(featsSectionHeaderUI);

        const featsListUI = this.createFeatsListUI();
        featsSectionStackPanel.addControl(featsListUI);

        return rightColumnStack;
    }

    private buildPartySelectionUI(): StackPanel {
        const partySelectionEntryStack = new StackPanel(
            "ui_partyInfoEntryStack",
        );
        partySelectionEntryStack.heightInPixels = 88;
        partySelectionEntryStack.adaptWidthToChildren = true;
        partySelectionEntryStack.isVertical = false;
        partySelectionEntryStack.clipContent = false;
        partySelectionEntryStack.spacing = 8;
        partySelectionEntryStack.topInPixels = -32;
        partySelectionEntryStack.verticalAlignment =
            Control.VERTICAL_ALIGNMENT_BOTTOM;

        return partySelectionEntryStack;
    }

    private createPortraitUI(
        entityId: number,
        spriteSrc: string,
    ): { root: Container; portrait: Image; highlight: Rectangle } {
        const rootContainer = new Container();
        rootContainer.widthInPixels = 80;
        rootContainer.heightInPixels = 80;
        rootContainer.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
        rootContainer.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        rootContainer.clipContent = false;

        const highlightUI = new Rectangle("ui_portraitHighlightUI_" + entityId);
        highlightUI.widthInPixels = 88;
        highlightUI.heightInPixels = 88;
        highlightUI.thickness = 0;
        highlightUI.color = Themes.primary2;
        highlightUI.background = "";
        highlightUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        highlightUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        rootContainer.addControl(highlightUI);

        const portraitUI = new Image("ui_portraitUI_" + entityId, spriteSrc);
        portraitUI.widthInPixels = 80;
        portraitUI.heightInPixels = 80;
        portraitUI.highlightColor = "";
        portraitUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        portraitUI.detectPointerOnOpaqueOnly = true;
        portraitUI.onPointerClickObservable.add(() => {
            this.setSelectedPlayer(entityId);
        });
        rootContainer.addControl(portraitUI);

        return {
            root: rootContainer,
            portrait: portraitUI,
            highlight: highlightUI,
        };
    }

    private createStatRowUI(statIndex: number): StackPanel {
        const statRowUI = new StackPanel(`ui_squadStatRow_${statIndex}`);
        statRowUI.widthInPixels = this.COLUMN_CONTENT_WIDTH;
        statRowUI.heightInPixels = 24;
        statRowUI.isVertical = false;
        statRowUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        statRowUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        statRowUI.topInPixels = statIndex * 24;

        const statLabelUI = new Rectangle(`ui_squadStatLabel_${statIndex}`);
        statLabelUI.widthInPixels = 160;
        statLabelUI.heightInPixels = 24;
        statLabelUI.background = Themes.primary3;
        statLabelUI.color = Themes.primary1;
        statLabelUI.thickness = 1;
        statLabelUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        statLabelUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        statRowUI.addControl(statLabelUI);

        const statLabelText = new TextBlock(
            `ui_squadStatLabelText_${statIndex}`,
            this.STAT_LABELS[statIndex].label,
        );
        statLabelText.width = 1;
        statLabelText.height = 1;
        statLabelText.color = this.STAT_LABELS[statIndex].color;
        statLabelText.style = Themes.typography.header4;
        statLabelText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        statLabelText.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        statLabelUI.addControl(statLabelText);

        const statValueUI = new Rectangle(`ui_squadStatValue_${statIndex}`);
        statValueUI.widthInPixels = 100;
        statValueUI.heightInPixels = 24;
        statValueUI.background = Themes.primary3;
        statValueUI.color = Themes.primary1;
        statValueUI.thickness = 1;
        statValueUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        statValueUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        statRowUI.addControl(statValueUI);

        const statValueText = new TextBlock(
            `ui_squadStatValueText_${statIndex}`,
            `0 / 0`,
        );
        statValueText.width = 1;
        statValueText.height = 1;
        statValueText.color = Themes.neutral2;
        statValueText.style = Themes.typography.header4;
        statValueText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        statValueText.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        statValueUI.addControl(statValueText);
        this.statValueTextBlocks.push(statValueText);

        return statRowUI;
    }

    private createSectionHeaderUI(
        name: string,
        labelText: string,
        height?: number,
    ): Container {
        const headerUI = new Rectangle(name);
        headerUI.widthInPixels = this.COLUMN_CONTENT_WIDTH;
        headerUI.heightInPixels = 24;
        headerUI.background = Themes.primary3;
        headerUI.color = Themes.primary1;
        headerUI.thickness = 1;
        headerUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        headerUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;

        const headerText = new TextBlock(`${name}Text`, labelText);
        headerText.width = 1;
        headerText.height = 1;
        headerText.color = Themes.neutral2;
        headerText.style = Themes.typography.header4;
        headerText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        headerText.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        headerUI.addControl(headerText);

        return headerUI;
    }

    private createAttributeRowUI(attributeIndex: number): Container {
        const attributeRowUI = new StackPanel(
            `ui_squadAttributeRow_${attributeIndex}`,
        );
        attributeRowUI.widthInPixels = this.COLUMN_CONTENT_WIDTH / 2;
        attributeRowUI.heightInPixels = 24;
        attributeRowUI.isVertical = false;

        const attributeLabelUI = new Rectangle(
            `ui_squadAttributeLabel_${attributeIndex}`,
        );
        attributeLabelUI.widthInPixels = 80;
        attributeLabelUI.heightInPixels = 24;
        attributeLabelUI.background = Themes.primary3;
        attributeLabelUI.color = Themes.primary1;
        attributeLabelUI.thickness = 1;
        attributeLabelUI.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        attributeLabelUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        attributeRowUI.addControl(attributeLabelUI);

        const attributeLabelText = new TextBlock(
            `ui_squadAttributeLabelText_${this.ATTRIBUTE_LABELS[attributeIndex].attribute}`,
            this.ATTRIBUTE_LABELS[attributeIndex].label,
        );
        attributeLabelText.width = 1;
        attributeLabelText.height = 1;
        attributeLabelText.color = Themes.neutral2;
        attributeLabelText.style = Themes.typography.header4;
        attributeLabelText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        attributeLabelText.textVerticalAlignment =
            Control.VERTICAL_ALIGNMENT_CENTER;
        attributeLabelUI.addControl(attributeLabelText);

        const attributeValueUI = new Rectangle(
            `ui_squadAttributeValue_${attributeIndex}`,
        );
        attributeValueUI.widthInPixels = 50;
        attributeValueUI.heightInPixels = 24;
        attributeValueUI.background = Themes.primary3;
        attributeValueUI.color = Themes.primary1;
        attributeValueUI.thickness = 1;
        attributeValueUI.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        attributeValueUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        attributeRowUI.addControl(attributeValueUI);

        const attributeValueText = new TextBlock(
            `ui_squadAttributeValueText_${attributeIndex}`,
            "4",
        );
        attributeValueText.width = 1;
        attributeValueText.height = 1;
        attributeValueText.color = Themes.neutral2;
        attributeValueText.style = Themes.typography.header4;
        attributeValueText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        attributeValueText.textVerticalAlignment =
            Control.VERTICAL_ALIGNMENT_CENTER;
        attributeValueUI.addControl(attributeValueText);
        this.attributeValueTextBlocks.push(attributeValueText);

        return attributeRowUI;
    }

    private createPowerSlotRowUI(
        name: string,
        label: string,
        topInPixels: number = 0,
        hasButton: boolean = false,
    ): SquadSlotRowUI {
        const rowBackground = new Rectangle(name);
        rowBackground.widthInPixels = this.COLUMN_CONTENT_WIDTH;
        rowBackground.heightInPixels = 24;
        rowBackground.background = Themes.primary3;
        rowBackground.color = Themes.primary1;
        rowBackground.thickness = 1;
        rowBackground.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        rowBackground.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        rowBackground.topInPixels = topInPixels;

        const rowStack = new StackPanel(`${name}StackPanel`);
        rowStack.isVertical = false;
        rowBackground.addControl(rowStack);

        const rowLabel = new TextBlock(`${name}Label`, label);
        rowLabel.widthInPixels = 100;
        rowLabel.height = 1;
        rowLabel.color = Themes.neutral2;
        rowLabel.style = Themes.typography.header4;
        rowLabel.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        rowLabel.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        rowStack.addControl(rowLabel);

        const rowLabelText = new TextBlock(`${name}Text`, "");
        rowLabelText.widthInPixels = 140;
        rowLabelText.height = 1;
        rowLabelText.color = Themes.neutral2;
        rowLabelText.style = Themes.typography.bodyText;
        rowLabelText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_LEFT;
        rowLabelText.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        rowStack.addControl(rowLabelText);

        const iconUI = new Rectangle(`${name}IconUI`);
        iconUI.widthInPixels = 24;
        iconUI.heightInPixels = 24;
        iconUI.background = Themes.primary3;
        iconUI.color = Themes.primary1;
        iconUI.thickness = 1;
        iconUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
        iconUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        iconUI.isVisible = hasButton;

        const icon = new TextBlock(`${name}Icon`, "★");
        icon.width = 1;
        icon.height = 1;
        icon.color = Themes.primary2;
        icon.fontSize = 16;
        iconUI.addControl(icon);

        rowBackground.addControl(iconUI);

        return {
            rowContainer: rowBackground,
            labelText: rowLabelText,
            buttonUI: iconUI,
        };
    }

    private createFeatsListUI(): Container {
        const featsListHeight = 292;
        const featsListUI = new Rectangle("ui_squadFeatsList");
        featsListUI.widthInPixels = this.COLUMN_CONTENT_WIDTH;
        featsListUI.heightInPixels = featsListHeight;
        featsListUI.background = Themes.primary3;
        featsListUI.color = Themes.primary1;
        featsListUI.thickness = 1;
        featsListUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        featsListUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;

        this.featsEntryStack = new StackPanel("ui_squadFeatEntryStack");
        this.featsEntryStack.isVertical = true;
        this.featsEntryStack.spacing = 4;
        this.featsEntryStack.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_LEFT;
        this.featsEntryStack.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        this.featsEntryStack.widthInPixels = this.COLUMN_CONTENT_WIDTH - 20;
        featsListUI.addControl(this.featsEntryStack);

        this.featsScrollbar = new ScrollBar("ui_squadFeatScrollbar");
        this.featsScrollbar.isVertical = true;
        this.featsScrollbar.isThumbClamped = true;
        this.featsScrollbar.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_RIGHT;
        this.featsScrollbar.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        this.featsScrollbar.widthInPixels = 8;
        this.featsScrollbar.heightInPixels = featsListHeight - 20;
        this.featsScrollbar.background = Themes.neutral1;
        this.featsScrollbar.color = Themes.primary2;
        this.featsScrollbar.value = 0;
        featsListUI.addControl(this.featsScrollbar);

        this.setFeatEntries([]);

        return featsListUI;
    }

    private createFeatEntryRowUI(
        entryIndex: number,
        entryText: string,
        entryIconSource: string,
    ): Container {
        const entryRowUI = new Rectangle(`ui_squadFeatEntry_${entryIndex}`);
        entryRowUI.widthInPixels = this.COLUMN_CONTENT_WIDTH - 40;
        entryRowUI.heightInPixels = 24;
        entryRowUI.background = Themes.primary3;
        entryRowUI.color = Themes.primary1;
        entryRowUI.thickness = 1;

        const entryRowStack = new StackPanel(
            `ui_squadFeatEntryStack_${entryIndex}`,
        );
        entryRowStack.widthInPixels = this.COLUMN_CONTENT_WIDTH - 64;
        entryRowStack.isVertical = false;
        entryRowUI.addControl(entryRowStack);

        const entryLabelText = new TextBlock(
            `ui_squadFeatEntryText_${entryIndex}`,
            entryText,
        );
        entryLabelText.width = 1;
        entryLabelText.height = 1;
        entryLabelText.color = Themes.neutral2;
        entryLabelText.style = Themes.typography.header4;
        entryLabelText.textHorizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_LEFT;
        entryLabelText.textVerticalAlignment =
            Control.VERTICAL_ALIGNMENT_CENTER;
        entryRowStack.addControl(entryLabelText);

        const entryRowIcon = new Image(
            `ui_squadFeatEntryIcon_${entryIndex}`,
            `sprites/gui/icons/abilities/${entryIconSource}`,
        );
        entryRowIcon.widthInPixels = 24;
        entryRowIcon.heightInPixels = 24;
        entryRowStack.addControl(entryRowIcon);

        return entryRowUI;
    }

    private createMenuBarUI(): Container {
        const menuBarUI = new StackPanel("ui_squadStarSlotStack");
        menuBarUI.isVertical = false;
        menuBarUI.spacing = 12;
        menuBarUI.adaptWidthToChildren = true;
        menuBarUI.adaptHeightToChildren = true;
        menuBarUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        menuBarUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        menuBarUI.topInPixels = -16;

        for (let i = 0; i < 5; i++) {
            menuBarUI.addControl(this.createMenuButtonUI(i));
        }

        return menuBarUI;
    }

    private createMenuButtonUI(slotIndex: number): Container {
        const menuButtonUI = new Rectangle(`ui_menuButton_${slotIndex}`);
        menuButtonUI.widthInPixels = 32;
        menuButtonUI.heightInPixels = 32;
        menuButtonUI.background = Themes.primary3;
        menuButtonUI.color = Themes.primary1;
        menuButtonUI.thickness = 1;

        const menuIcon = new TextBlock(`ui_menuButtonIcon_${slotIndex}`, "★");
        menuIcon.width = 1;
        menuIcon.height = 1;
        menuIcon.color = Themes.primary2;
        menuIcon.fontSize = 20;
        menuButtonUI.addControl(menuIcon);

        return menuButtonUI;
    }
}
