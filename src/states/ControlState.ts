import { ActionManager, Nullable, Vector3 } from "@babylonjs/core";
import { Control } from "@babylonjs/gui";
import { EntityId } from "bitecs";
import { AbilityData, LoadoutSlotKey } from "src/types/AbilityTypes";
import { ControlSettings } from "src/types/GameTypes";

export default class ControlState {
    public actionManager: Nullable<ActionManager> = null;
    public exploreGUIControls: Control[] = [];
    public isTargetingAction: boolean = false;
    public isMoveInputHeld: boolean = false;
    public wasTacticalPauseActive: boolean = false;
    public targetingSourceEntityId: EntityId = -1;
    public targetingAction: Nullable<AbilityData> = null;
    public targetingActionSlotKey: Nullable<LoadoutSlotKey> = null;
    public currentCameraTargetEntityId: EntityId = -1;
    public currentCameraTarget: Nullable<Vector3> = null;
    public readonly controlSettings: ControlSettings = new ControlSettings();
    public readonly actionPauseSet: Set<string> = new Set();
    public readonly renderPauseSet: Set<string> = new Set();
    public readonly controlPauseSet: Set<string> = new Set();

    public constructor() {}
}
