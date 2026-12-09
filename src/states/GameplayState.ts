import { CombatState } from "src/types/CombatTypes";

export default class GameplayState {
    public selectedPlayerEntityId: number = -1;
    public playerEntityIds: number[] = [];
    public enemyEntityIds: number[] = [];
    public combatState: CombatState = "Inactive";

    public constructor() {}
}
