import { disposeEnemyEntities, loadStartingPlayerParty, resetPlayerActorState, setSelectedCharacter } from "../modules/CharacterModule";
import { beforeEach, describe, expect, it, vi } from "vitest";

//mocks
const mocks = vi.hoisted(() => ({
  removeEntity: vi.fn(),
  getActorStateComponentArray: vi.fn(),
  getPlayerGuiComponentArray: vi.fn(),
  getPlayerFactory: vi.fn(),
  getCampaignState: vi.fn(),
  getControlState: vi.fn(),
  getGameplayState: vi.fn(),
  getGameScene: vi.fn(),
  getUserInterfaceState: vi.fn(),
  resetCombatModeActionManager: vi.fn(),
  resetCombatModeControls: vi.fn(),
}));

vi.mock("bitecs", () => ({
  removeEntity: mocks.removeEntity,
}));

vi.mock("../modules/ComponentModule", () => ({
  getActorStateComponentArray: mocks.getActorStateComponentArray,
  getPlayerGuiComponentArray: mocks.getPlayerGuiComponentArray,
}));

vi.mock("../modules/FactoryModule", () => ({
  getPlayerFactory: mocks.getPlayerFactory,
}));

vi.mock("../modules/GameStateModule", () => ({
  getCampaignState: mocks.getCampaignState,
  getControlState: mocks.getControlState,
  getGameplayState: mocks.getGameplayState,
  getGameScene: mocks.getGameScene,
  getUserInterfaceState: mocks.getUserInterfaceState,
}));

vi.mock("../modules/ControlModule", () => ({
  resetCombatModeActionManager: mocks.resetCombatModeActionManager,
  resetCombatModeControls: mocks.resetCombatModeControls,
}));

//shared state
let campaignState: any;
let gameplayState: any;
let userInterfaceState: any;
let controlState: any;
let actorStateComponentArray: any[];
let playerGuiComponentArray: any[];
let world: any;
let playerFactory: any;

beforeEach(() => {
  vi.clearAllMocks();

  campaignState = {
    startingPartyIds: [] as string[],
  };

  gameplayState = {
    playerEntityIds: [] as number[],
    enemyEntityIds: [] as number[],
    selectedPlayerEntityId: undefined as number | undefined,
  };

  userInterfaceState = {
    partyInfoHud: {
      setPartyInfoEntryStack: vi.fn(),
    },
  };

  controlState = {
    currentCameraTargetEntityId: undefined as number | undefined,
  };

  actorStateComponentArray = [];
  playerGuiComponentArray = [];
  world = {};
  playerFactory = {
    createEntityFromFile: vi.fn(),
  };

  mocks.getCampaignState.mockReturnValue(campaignState);
  mocks.getGameplayState.mockReturnValue(gameplayState);
  mocks.getUserInterfaceState.mockReturnValue(userInterfaceState);
  mocks.getControlState.mockReturnValue(controlState);
  mocks.getActorStateComponentArray.mockReturnValue(actorStateComponentArray);
  mocks.getPlayerGuiComponentArray.mockReturnValue(playerGuiComponentArray);
  mocks.getGameScene.mockReturnValue({ world });
  mocks.getPlayerFactory.mockReturnValue(playerFactory);
});

//loadStartingPlayerParty
//cover 3 branches: 
//1. 0 loop runs for empty startingPartyIds
//2. on each loop, run for an ID in `startingPartyIds` (loop through IDs)
//3. setSelectedCharacter called with first ID

describe("the function `loadStartingPlayerParty`", () => {
    it("loads each party member, assigns player ids, selects the first, and updates the HUD", async () => {
        campaignState.startingPartyIds = ["playerA", "playerB"];
        
        playerFactory.createEntityFromFile.mockResolvedValueOnce(10).mockResolvedValueOnce(20);

        //GUI array indexed by entity ID in setSelectedCharacter
        const gui10 = { setSelected: vi.fn() };
        const gui20 = { setSelected: vi.fn() };
        playerGuiComponentArray[10] = gui10;
        playerGuiComponentArray[20] = gui20;
        
        await loadStartingPlayerParty();

        expect(playerFactory.createEntityFromFile).toHaveBeenNthCalledWith(1, "playerA");
        expect(playerFactory.createEntityFromFile).toHaveBeenNthCalledWith(2, "playerB");

        expect(gameplayState.playerEntityIds).toEqual([10, 20]);
        expect(gameplayState.selectedPlayerEntityId).toBe(10);
        expect(controlState.currentCameraTargetEntityId).toBe(10);

        expect(gui10.setSelected).toHaveBeenCalledWith(true);
        expect(gui20.setSelected).toHaveBeenCalledWith(false);

        expect(userInterfaceState.partyInfoHud.setPartyInfoEntryStack).toHaveBeenCalledOnce();
    })

    it("loads nothing when the starting party is empty", async () => {
      campaignState.startingPartyIds = [];
      await loadStartingPlayerParty();
      expect(playerFactory.createEntityFromFile).not.toHaveBeenCalled();
      expect(gameplayState.playerEntityIds).toEqual([]);
    });
});

//resetPlayerActionState
//cover 2 branches:
//1. 0 loop runs for no player entities
//2. on each loop, mutate over player entities (loop through player entities)

describe("the function resetPlayerActionState", () => {
    it("resets recovery timers and queued actions for every player", () => {
        gameplayState.playerEntityIds = [1, 2];
        
        const timer1 = { currentValue: 5, maximumValue: 10 };
        const timer2 = { currentValue: 3, maximumValue: 7 };

        actorStateComponentArray[1] = {
            attributes: { recoveryTimer: timer1 },
            queuedAction: { name: "attack" }
        };

        actorStateComponentArray[2] = {
            attributes: { recoveryTimer: timer2 },
            queuedAction: { name: "defend" }
        };

        resetPlayerActorState();

        expect(timer1.currentValue).toBe(0);
        expect(timer1.maximumValue).toBe(0);
        expect(actorStateComponentArray[1].queuedAction).toBeNull();

        expect(timer2.currentValue).toBe(0);
        expect(timer2.maximumValue).toBe(0);
        expect(actorStateComponentArray[2].queuedAction).toBeNull();
    });

    it("does nothing when there are no player entities", () => {
        gameplayState.playerEntityIds = [];

        expect(() => resetPlayerActorState()).not.toThrow();
        expect(mocks.getActorStateComponentArray).toHaveBeenCalledOnce();
    })
});

//disposeEnemyEntities
//cover 2 branches:
//1. 0 loop runs for no enemies
//2. on each loop, call removeEntity for an enemy (loop through enemies)
describe("the function disposeEnemyEntites", () => {
    it("removes every enemy entity from the world", () => {
        gameplayState.enemyEntityIds = [7, 8];

        disposeEnemyEntities();

        expect(mocks.removeEntity).toHaveBeenNthCalledWith(1, world, 7);
        expect(mocks.removeEntity).toHaveBeenNthCalledWith(2, world, 8);
    });

    it("does nothing when there are no enemy entities", () => {
        gameplayState.enemyEntityIds = [];

        disposeEnemyEntities();

        expect(mocks.removeEntity).not.toHaveBeenCalled();
    })
});

//setSelectedCharacter
//cover 4 branches:
//1. no ID, early return
//2. entity is valid (4 pieces here)
//3. isCombatMode is false/undefined: no reset calls
//4. or, isCombatMode is true, do resets

describe("the function setSelectedCharater", () => {
    it("returns early when the entity is not a player", () => {
        gameplayState.playerEntityIds = [1, 2];
        gameplayState.selectedPlayerEntityId = 1;
        controlState.currentCameraTargetEntityId = 1;

        const gui1 = { setSelected: vi.fn() };
        playerGuiComponentArray[1] = gui1;

        setSelectedCharacter(99, true);

        expect(gameplayState.selectedPlayerEntityId).toBe(1);
        expect(controlState.currentCameraTargetEntityId).toBe(1);
        expect(gui1.setSelected).not.toHaveBeenCalled();

        expect(mocks.getPlayerGuiComponentArray).not.toHaveBeenCalled();
        expect(mocks.resetCombatModeControls).not.toHaveBeenCalled();
        expect(mocks.resetCombatModeActionManager).not.toHaveBeenCalled();
    });

    it("selects a valid player and updates GUI flags without combat resets", () => {
        gameplayState.playerEntityIds = [1, 2];

        const gui1 = { setSelected: vi.fn() };
        const gui2 = { setSelected: vi.fn() };

        playerGuiComponentArray.length = 0;
        playerGuiComponentArray[1] = gui1;
        playerGuiComponentArray[2] = gui2;
        setSelectedCharacter(2);

        expect(gameplayState.selectedPlayerEntityId).toBe(2);
        expect(controlState.currentCameraTargetEntityId).toBe(2);

        expect(gui1.setSelected).toHaveBeenCalledWith(false);
        expect(gui2.setSelected).toHaveBeenCalledWith(true);

        expect(mocks.resetCombatModeControls).not.toHaveBeenCalled();
        expect(mocks.resetCombatModeActionManager).not.toHaveBeenCalled();
    });

    it("resets combat controls and action manager when isCombatMode is true", () => {
        gameplayState.playerEntityIds = [1];

        const gui1 = { setSelected: vi.fn() };
        playerGuiComponentArray[1] = gui1;

        setSelectedCharacter(1, true);

        expect(gameplayState.selectedPlayerEntityId).toBe(1);
        expect(controlState.currentCameraTargetEntityId).toBe(1);
        expect(gui1.setSelected).toHaveBeenCalledWith(true);
        expect(mocks.resetCombatModeControls).toHaveBeenCalled();
        expect(mocks.resetCombatModeActionManager).toHaveBeenCalled();
    })
})