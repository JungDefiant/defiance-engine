import {
    Container,
    Rectangle,
    Control,
    TextBlock,
    StackPanel,
    ScrollBar,
} from "@babylonjs/gui";
import type IHUD from "src/gui/IHUD";
import { Themes } from "src/gui/Themes";
import { type Nullable } from "@babylonjs/core";
import StackPanelImage from "./abstract/StackPanelImage";
import { getPublicRoot } from "src/modules/Utils";
import { DialogueLine, DialogueOptionLine } from "src/types/GameTypes";
import {
    endDialogue,
    runLine,
    startDialogueNode,
} from "src/modules/DialogueModule";
import { getGameplayState } from "src/modules/GameStateModule";
import { getActorStateComponentArray } from "src/modules/ComponentModule";
import { createButton } from "src/modules/UserInterfaceModule";

export default class DialogueHUD implements IHUD {
    public rootContainer: Nullable<Container> = null;

    private dialogueFeedUI: Nullable<Container> = null;
    private textEntryStack: Nullable<StackPanel> = null;
    private textEntryScrollbar: Nullable<ScrollBar> = null;
    private optionsEntryStack: Nullable<StackPanel> = null;

    private readonly OPTION_ENTRY_STACK_NAME = "ui_optionsEntryStack";
    private readonly EMPTY_INPUT = "_";

    public showHideHud(show: boolean): void {
        this.rootContainer!.isVisible = show;
    }

    public createHudRoot(): Container {
        this.rootContainer = new Container("ui_dialogueHUD");

        const backgroundUI = new Rectangle("ui_exploreBgUI");
        backgroundUI.width = 1;
        backgroundUI.heightInPixels = 52;
        backgroundUI.background = Themes.primary3;
        backgroundUI.thickness = 0;
        backgroundUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
        this.rootContainer.addControl(backgroundUI);

        this.dialogueFeedUI = this.createDialogueFeed();
        this.rootContainer.addControl(this.dialogueFeedUI);

        return this.rootContainer;
    }

    public clearEntryStacks(): void {
        this.textEntryStack?.clearControls();
        this.optionsEntryStack?.clearControls();
    }

    public showHideScrollbar(show: boolean): void {
        this.textEntryScrollbar!.alpha = show ? 1 : 0;
        this.textEntryScrollbar!.isEnabled = show ? true : false;
    }

    public addTextDialogueEntry(dlgData: DialogueLine): void {
        if (!dlgData || !this.textEntryStack) {
            return;
        }

        const rootContainer = new Rectangle("ui_dialogueNode");
        rootContainer.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        rootContainer.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
        rootContainer.width = "100%";
        rootContainer.adaptHeightToChildren = true;

        const stackPanel = new StackPanelImage("ui_dialogueStackPanel", "");
        stackPanel.isVertical = true;
        stackPanel.width = "100%";
        stackPanel.adaptHeightToChildren = true;
        stackPanel.spacing = 4;
        rootContainer.addControl(stackPanel);

        const hasSpeaker =
            dlgData.character && dlgData.character !== this.EMPTY_INPUT;
        if (dlgData.character && hasSpeaker) {
            stackPanel.source = `${getPublicRoot()}/sprites/dialogue/gui_textbox.png`;

            const speakerLabel = new TextBlock(
                "ui_speaker_" + dlgData.character.trim().toLowerCase(),
                dlgData.character,
            );
            speakerLabel.horizontalAlignment =
                Control.HORIZONTAL_ALIGNMENT_LEFT;
            speakerLabel.style = Themes.typography.header4;
            speakerLabel.color = Themes.primary3;
            speakerLabel.paddingLeftInPixels = 16;
            speakerLabel.paddingTopInPixels = 4;
            speakerLabel.resizeToFit = true;
            stackPanel.addControl(speakerLabel);

            rootContainer.background = "";
            rootContainer.color = "";
            rootContainer.thickness = 0;
        } else {
            rootContainer.background = Themes.warning;
            rootContainer.color = Themes.primary3;
            rootContainer.thickness = 1;
        }

        const lineUI = new TextBlock("ui_line", dlgData.text);
        lineUI.textVerticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        lineUI.textHorizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        lineUI.color = Themes.primary3;
        lineUI.style = Themes.typography.bodyText;
        lineUI.resizeToFit = true;
        lineUI.textWrapping = 1;
        if (hasSpeaker) {
            lineUI.paddingLeftInPixels = lineUI.paddingRightInPixels = 16;
            lineUI.paddingBottomInPixels = 4;
        } else {
            lineUI.paddingBottomInPixels =
                lineUI.paddingTopInPixels =
                lineUI.paddingLeftInPixels =
                lineUI.paddingRightInPixels =
                    8;
        }
        stackPanel.addControl(lineUI);

        this.textEntryStack.addControl(rootContainer);
    }

    public addContinueEntry(currDlgId: number, nextDlgId: number): void {
        if (!this.optionsEntryStack) {
            return;
        }

        this.optionsEntryStack.clearControls();

        const buttonUIName = `ui_line_${currDlgId}`;
        const buttonUI = createButton(buttonUIName, {
            isCentered: false,
            text: "Continue",
            sfxId: "sfx_confirm.wav",
        });
        buttonUI.width = 1;
        buttonUI.heightInPixels = 40;
        buttonUI.color = Themes.primary1;
        buttonUI.background = Themes.primary3;
        buttonUI.thickness = 1;

        const buttonUIText = buttonUI.getChildByName(buttonUIName) as TextBlock;
        if (buttonUIText) {
            buttonUIText.textHorizontalAlignment =
                Control.HORIZONTAL_ALIGNMENT_LEFT;
            buttonUIText.paddingLeftInPixels = 8;
            buttonUIText.color = Themes.neutral2;
            buttonUIText.style = Themes.typography.header4;
        }

        buttonUI.onPointerEnterObservable.add(() => {
            buttonUI.background =
                Themes.primary3 + Themes.textButtonHighlightOpacity;
        });
        buttonUI.onPointerOutObservable.add(() => {
            buttonUI.background =
                Themes.primary3 + Themes.textButtonDefaultOpacity;
        });
        buttonUI.onPointerClickObservable.addOnce(() => {
            runLine(nextDlgId);
        });

        this.optionsEntryStack.addControl(buttonUI);
    }

    public addExitEntry(): void {
        if (!this.optionsEntryStack) {
            return;
        }

        this.optionsEntryStack.clearControls();

        const buttonUIName = "ui_line_exit";
        const buttonUI = createButton(buttonUIName, {
            isCentered: false,
            text: "End Dialogue",
            sfxId: "sfx_cancel.wav",
        });
        buttonUI.width = 1;
        buttonUI.heightInPixels = 40;
        buttonUI.color = Themes.primary1;
        buttonUI.background = Themes.primary3;
        buttonUI.thickness = 1;

        const buttonUIText = buttonUI.getChildByName(buttonUIName) as TextBlock;
        if (buttonUIText) {
            buttonUIText.textHorizontalAlignment =
                Control.HORIZONTAL_ALIGNMENT_LEFT;
            buttonUIText.paddingLeftInPixels = 8;
            buttonUIText.color = Themes.neutral2;
            buttonUIText.style = Themes.typography.header4;
        }

        buttonUI.onPointerEnterObservable.add(() => {
            buttonUI.background =
                Themes.primary3 + Themes.textButtonHighlightOpacity;
        });
        buttonUI.onPointerOutObservable.add(() => {
            buttonUI.background =
                Themes.primary3 + Themes.textButtonDefaultOpacity;
        });
        buttonUI.onPointerClickObservable.addOnce(() => {
            endDialogue(true);
        });

        this.optionsEntryStack.addControl(buttonUI);
    }

    public addChoiceEntries(choices: DialogueOptionLine[]): void {
        if (!this.optionsEntryStack) {
            return;
        }

        this.optionsEntryStack.clearControls();

        choices.forEach((choiceData, index) => {
            if (!this.optionsEntryStack) {
                return;
            }

            if (!choiceData.condition()) {
                return;
            }

            const numChoice = index + 1;

            const buttonUIName = `ui_choice_${numChoice}`;
            const buttonUI = createButton(buttonUIName, {
                isCentered: false,
                text: numChoice + ". " + choiceData.text,
                sfxId: "sfx_confirm.wav",
            });
            buttonUI.width = 1;
            buttonUI.heightInPixels = 40;
            buttonUI.color = Themes.primary1;
            buttonUI.background = Themes.primary3;
            buttonUI.thickness = 1;

            const buttonUIText = buttonUI.getChildByName(
                buttonUIName,
            ) as TextBlock;
            if (buttonUIText) {
                buttonUIText.textHorizontalAlignment =
                    Control.HORIZONTAL_ALIGNMENT_LEFT;
                buttonUIText.paddingLeftInPixels = 8;
                buttonUIText.color = Themes.neutral2;
                buttonUIText.style = Themes.typography.header4;
            }

            buttonUI.onPointerEnterObservable.add(() => {
                buttonUI.background =
                    Themes.primary3 + Themes.textButtonHighlightOpacity;
            });
            buttonUI.onPointerOutObservable.add(() => {
                buttonUI.background =
                    Themes.primary3 + Themes.textButtonDefaultOpacity;
            });
            buttonUI.onPointerClickObservable.addOnce(() => {
                const gameplayState = getGameplayState();
                const actorStateComponentArray = getActorStateComponentArray();
                const pcName =
                    actorStateComponentArray[gameplayState.playerEntityIds[0]]
                        .name;

                if (
                    !choiceData.destinationNode ||
                    choiceData.destinationNode === this.EMPTY_INPUT
                ) {
                    this.addTextDialogueEntry({
                        type: "Line",
                        character: pcName,
                        id: index,
                        text: choiceData.text,
                        condition: () => true,
                    } as DialogueLine);
                    this.addExitEntry();
                    return;
                }

                this.addTextDialogueEntry({
                    type: "Line",
                    character: pcName,
                    id: index,
                    text: choiceData.text,
                    condition: () => true,
                } as DialogueLine);
                startDialogueNode(choiceData.destinationNode);
            });

            this.optionsEntryStack.addControl(buttonUI);
        });
    }

    private createDialogueFeed(): Container {
        const dialogueFeedUI = new Rectangle("ui_dialogueFeed");
        dialogueFeedUI.isPointerBlocker = true;
        dialogueFeedUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
        dialogueFeedUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        dialogueFeedUI.background =
            Themes.primary3 + Themes.dialogueBackgroundOpacity;
        dialogueFeedUI.color = Themes.primary1;
        dialogueFeedUI.thickness = 1;
        dialogueFeedUI.widthInPixels = 320;
        dialogueFeedUI.heightInPixels = 552;

        const dialogueFeedStack = new StackPanel("ui_dialogueFeedStack");
        dialogueFeedStack.width = 1;
        dialogueFeedStack.height = 1;
        dialogueFeedUI.addControl(dialogueFeedStack);

        const textEntryArea = new Container("ui_textEntryScroll");
        textEntryArea.isPointerBlocker = true;
        textEntryArea.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        textEntryArea.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        textEntryArea.widthInPixels = 288;
        textEntryArea.heightInPixels = 328;
        textEntryArea.alpha = 1;
        dialogueFeedStack.addControl(textEntryArea);

        const sizePerEntry = 80;

        this.textEntryStack = new StackPanel("ui_textEntryStack");
        this.textEntryStack.isPointerBlocker = true;
        this.textEntryStack.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_LEFT;
        this.textEntryStack.verticalAlignment =
            Control.VERTICAL_ALIGNMENT_BOTTOM;
        this.textEntryStack.width = 1;
        this.textEntryStack.spacing = 8;
        this.textEntryStack.paddingLeft = 8;
        this.textEntryStack.paddingRight = 8;
        this.textEntryStack.paddingBottom = 8;
        this.textEntryStack.adaptHeightToChildren = true;
        this.textEntryStack.onControlAddedObservable.add(() => {
            if (!this.textEntryStack || !this.textEntryScrollbar) {
                return;
            }
            const textEntryStackSize =
                this.textEntryStack.children.length * sizePerEntry;
            if (textEntryStackSize < textEntryArea.heightInPixels) {
                this.showHideScrollbar(false);
            } else {
                this.showHideScrollbar(true);
                this.textEntryScrollbar.thumbWidth =
                    100 * (textEntryArea.heightInPixels / textEntryStackSize);
            }
        });
        textEntryArea.addControl(this.textEntryStack);

        this.textEntryScrollbar = new ScrollBar("ui_textEntryScrollbar");
        this.textEntryScrollbar.isPointerBlocker = true;
        this.textEntryScrollbar.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_RIGHT;
        this.textEntryScrollbar.verticalAlignment =
            Control.VERTICAL_ALIGNMENT_TOP;
        this.textEntryScrollbar.isVertical = true;
        this.textEntryScrollbar.isThumbClamped = true;
        this.textEntryScrollbar.widthInPixels = 8;
        this.textEntryScrollbar.paddingTopInPixels = 8;
        this.textEntryScrollbar.paddingBottomInPixels = 8;
        this.textEntryScrollbar.onValueChangedObservable.add((value) => {
            if (!this.textEntryStack) {
                return;
            }

            const textEntryStackSize =
                (this.textEntryStack.children.length - 4) * sizePerEntry;
            this.textEntryStack.topInPixels =
                (value / 100) * textEntryStackSize;
        });
        this.textEntryScrollbar.value = 0;
        this.textEntryScrollbar.background = Themes.primary3;
        this.textEntryScrollbar.color = Themes.neutral1;
        this.showHideScrollbar(false);
        textEntryArea.addControl(this.textEntryScrollbar);

        this.optionsEntryStack = new StackPanel(this.OPTION_ENTRY_STACK_NAME);
        this.optionsEntryStack.horizontalAlignment =
            Control.HORIZONTAL_ALIGNMENT_CENTER;
        this.optionsEntryStack.verticalAlignment =
            Control.VERTICAL_ALIGNMENT_TOP;
        this.optionsEntryStack.widthInPixels = 288;
        this.optionsEntryStack.adaptHeightToChildren = true;
        dialogueFeedStack.addControl(this.optionsEntryStack);

        return dialogueFeedUI;
    }
}
