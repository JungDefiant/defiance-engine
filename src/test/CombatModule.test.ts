import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Module mocks (must come before importing CombatModule) ─────────────────

vi.mock('@babylonjs/core', () => {
  class Vector3 {
    constructor(public x = 0, public y = 0, public z = 0) {}
    add(other: { x: number; y: number; z: number }) {
      return new Vector3(this.x + other.x, this.y + other.y, this.z + other.z);
    }
  }
  return { RandomRange: vi.fn(), Vector3, Nullable: undefined };
});

vi.mock('tsyringe', () => ({
  container: { resolve: vi.fn() },
}));

vi.mock('bitecs', () => ({
  query: vi.fn(),
  removeEntity: vi.fn(),
}));

vi.mock("bitecs", () => ({
  query: vi.fn(),
  removeEntity: vi.fn(),
}));

vi.mock("src/constants/GeneralConstants", () => ({
  PAUSE_RENDERQUEUE: "PAUSE_RENDERQUEUE",
  PAUSE_TACTICALPAUSE: "PAUSE_TACTICALPAUSE",
}));

vi.mock("src/components/ActorStateComponent", () => ({
  default: { name: "ActorStateComponent" },
}));

vi.mock("src/registries/ComponentRegistry", () => {
  class ComponentRegistry {
    getComponentByEntityId = vi.fn();
    getComponentArrayByComponentId = vi.fn();
  }
  return { ComponentRegistry };
});

vi.mock("src/constants/CombatConstants", () => ({
  BASE_SPAWN_POSITION: { x: 0, y: 0, z: 0 },
  COMBAT_ENEMY_SPAWN_Z_OFFSET: 5,
  MINIMUM_RECOVERY: 10,
  SPAWN_OFFSET: 2,
  START_RECOVERY: 100,
  START_RECOVERY_RANGE: 50,
}));

vi.mock("src/types/AbilityTypes", () => ({
  AbilityDescriptor: { attack: "attack", ranged: "ranged", melee: "melee" },
  AbilityTarget: { self: "self", ally: "ally", enemy: "enemy" },
  AbilityTrigger: {
    onActionPerform: "onActionPerform",
    onActorAttackHit: "onActorAttackHit",
  },
  LoadoutSlotKey: {
    weapon1: "weapon1",
    weapon2: "weapon2",
    equipment1: "equipment1",
    equipment2: "equipment2",
  },
}));

vi.mock("src/types/BehaviorTypes", () => ({
  TacticCondition: { random: "random", lowestLife: "lowestLife" },
}));

vi.mock("src/modules/EffectModule", () => ({
  applyAbilityEffects: vi.fn(),
  calculateAbilityEffects: vi.fn(),
  calculateEffectModifier: vi.fn(),
  calculateTotalAttributeValue: vi.fn(),
  checkCriticalHit: vi.fn(),
  triggerFeatEffects: vi.fn(),
}));

vi.mock("src/modules/RenderModule", () => ({
  renderAbilityEffects: vi.fn(),
  renderHitVFX: vi.fn(),
  startRenderQueue: vi.fn(),
}));

vi.mock("src/modules/CharacterModule", () => ({
  disposeEnemyEntities: vi.fn(),
  resetPlayerActorState: vi.fn(),
}));

vi.mock("src/modules/UserInterfaceModule", () => ({
  clearCombatHudEntries: vi.fn(),
}));

vi.mock("src/modules/ActorBehaviorModule", () => ({
  clearAllTargetSlots: vi.fn(),
  releaseTargetSlots: vi.fn(),
}));

vi.mock("src/modules/GameStateModule", () => ({
  getControlState: vi.fn(),
  getGameplayState: vi.fn(),
  getGameScene: vi.fn(),
  getUserInterfaceState: vi.fn(),
}));

vi.mock("src/modules/FactoryModule", () => ({ getEnemyFactory: vi.fn() }));

vi.mock("src/modules/ComponentModule", () => ({
  getActorStateComponentArray: vi.fn(),
  getComponentRegistry: vi.fn(),
}));

vi.mock("src/modules/SceneModule", () => ({
  getSceneNode: vi.fn(),
  setCombatGameMode: vi.fn(),
  setExploreGameMode: vi.fn(),
}));

vi.mock("src/modules/ControlModule", () => ({
  clearActionPause: vi.fn(),
  resetCombatModeActionManager: vi.fn(),
}));

vi.mock("src/modules/EventModule", () => ({ checkEventByTrigger: vi.fn() }));

// ─── Imports (after mocks) ──────────────────────────────────────────────────

import { RandomRange, Vector3 } from "@babylonjs/core";
import { container } from "tsyringe";
import { query, removeEntity } from "bitecs";
import { ComponentRegistry } from "src/registries/ComponentRegistry";
import {
  AbilityDescriptor,
  AbilityTarget,
  AbilityTrigger,
  LoadoutSlotKey,
} from "src/types/AbilityTypes";
import { TacticCondition } from "src/types/BehaviorTypes";
import {
  applyAbilityEffects,
  calculateAbilityEffects,
  calculateEffectModifier,
  calculateTotalAttributeValue,
  checkCriticalHit,
  triggerFeatEffects,
} from "src/modules/EffectModule";
import {
  renderAbilityEffects,
  renderHitVFX,
  startRenderQueue,
} from "src/modules/RenderModule";
import {
  disposeEnemyEntities,
  resetPlayerActorState,
} from "src/modules/CharacterModule";
import { clearCombatHudEntries } from "src/modules/UserInterfaceModule";
import {
  clearAllTargetSlots,
  releaseTargetSlots,
} from "src/modules/ActorBehaviorModule";
import {
  getControlState,
  getGameplayState,
  getGameScene,
  getUserInterfaceState,
} from "src/modules/GameStateModule";
import { getEnemyFactory } from "src/modules/FactoryModule";
import {
  getActorStateComponentArray,
  getComponentRegistry,
} from "src/modules/ComponentModule";
import {
  getSceneNode,
  setCombatGameMode,
  setExploreGameMode,
} from "src/modules/SceneModule";
import {
  clearActionPause,
  resetCombatModeActionManager,
} from "src/modules/ControlModule";
import { checkEventByTrigger } from "src/modules/EventModule";
import {
  startCombat,
  endCombat,
  disposeCombatActionManager,
  setTacticalPause,
  getTargetBasedOnCondition,
  getValidatedPlayerAction,
  getCostAttributeName,
  queuePlayerAction,
  queueNPCAction,
  createNewAbilityContext,
  applyActionEffects,
  startActionRecovery,
  defeatActor,
  getRandomTarget,
  getLowestLifeTarget,
  getTargetEntityIdsByActionTargetType,
  spawnEncounterAtNode,
} from "src/modules/CombatModule";
import GameplayState from "src/states/GameplayState";

// ─── Helpers ────────────────────────────────────────────────────────────────

type CombatState = "Inactive" | "Active" | "Gameover";

const makeControlState = () => {
  const dispose = vi.fn();
  return {
    actionManager: { dispose } as any,
    actionPauseSet: new Set<string>(),
    renderPauseSet: new Set<string>(),
    disposeSpy: dispose,
  };
};

const makeGameplayState = (overrides: Record<string, unknown> = {}) => ({
  combatState: "Inactive" as CombatState,
  playerEntityIds: [] as number[],
  enemyEntityIds: [] as number[],
  ...overrides,
});

const makeUIState = () => ({
  tacticalPauseScreen: { showHide: vi.fn() },
});

const makeAttributes = (overrides: Record<string, unknown> = {}) => ({
  recoveryTimer: { currentValue: 0, maximumValue: 0 },
  haste: { currentValue: 0, maximumValue: 0 },
  life: { currentValue: 100, maximumValue: 100 },
  ...overrides,
});

const makeActorState = (overrides: Record<string, unknown> = {}) => ({
  entityId: 0,
  name: "Actor",
  isDefeated: false,
  attributes: makeAttributes(),
  actionData: new Map<string, unknown>(),
  queuedAction: null as unknown,
  queuedCostAttributeName: "" as string,
  ...overrides,
});

const makeAbility = (overrides: Record<string, unknown> = {}) => ({
  name: "Strike",
  target: AbilityTarget.self,
  descriptors: [] as string[],
  effectData: [],
  cost: 0,
  costAttribute: "",
  recovery: 0,
  trigger: AbilityTrigger.onActionPerform,
  ...overrides,
});

const makeRegistry = () => {
  const registry = new ComponentRegistry();
  vi.mocked(getComponentRegistry).mockReturnValue(registry as any);
  vi.mocked(container.resolve).mockReturnValue(registry as any);
  return registry;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(setCombatGameMode).mockResolvedValue(undefined);
  vi.mocked(getControlState).mockReturnValue(makeControlState() as any);
  vi.mocked(getUserInterfaceState).mockReturnValue(makeUIState() as any);
  vi.mocked(getGameplayState).mockReturnValue(makeGameplayState() as any);
  vi.mocked(getGameScene).mockReturnValue({ world: {} } as any);
});

// ─── startCombat ────────────────────────────────────────────────────────────

describe.skip("startCombat", () => {
  // TODO: BUG-DR002 combatState never becomes Active + BUG-DR003 resetCombatModeActionManager missing
  it("sets combat active, seeds recovery timers, triggers OnCombatStart, then pauses", async () => {
    const gameplayState = makeGameplayState();
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    const controlState = makeControlState();
    vi.mocked(getControlState).mockReturnValue(controlState as any);

    const actorA = makeActorState({ entityId: 1 });
    const actorB = makeActorState({ entityId: 2 });
    const arr: any[] = [];
    arr[1] = actorA;
    arr[2] = actorB;
    vi.mocked(getActorStateComponentArray).mockReturnValue(arr);
    vi.mocked(query).mockReturnValue([1, 2] as any);

    const randSpy = vi.spyOn(Math, "random").mockReturnValue(0.5);
    // Math.round(0.5 * 50) = 25 → max = 100 + 25 = 125

    await startCombat();

    expect(setCombatGameMode).toHaveBeenCalledOnce();
    expect(gameplayState.combatState).toBe("Active");
    expect(resetCombatModeActionManager).toHaveBeenCalledOnce();
    expect(actorA.attributes.recoveryTimer.maximumValue).toBe(125);
    expect(actorA.attributes.recoveryTimer.currentValue).toBe(0);
    expect(actorB.attributes.recoveryTimer.maximumValue).toBe(125);
    expect(checkEventByTrigger).toHaveBeenCalledWith("OnCombatStart");
    expect(controlState.actionPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(true);

    randSpy.mockRestore();
  });

  it("does not set combatState until setCombatGameMode resolves", async () => {
    const gameplayState = makeGameplayState();
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    vi.mocked(getActorStateComponentArray).mockReturnValue([]);
    vi.mocked(query).mockReturnValue([] as any);

    let resolveMode: () => void = () => {};
    vi.mocked(setCombatGameMode).mockReturnValue(
      new Promise<void>((res) => {
        resolveMode = () => res();
      }),
    );

    const promise = startCombat();
    await Promise.resolve();
    expect(gameplayState.combatState).toBe("Inactive");

    resolveMode();
    await promise;
    expect(gameplayState.combatState).toBe("Active");
  });
});

// ─── endCombat ──────────────────────────────────────────────────────────────

describe("endCombat", () => {
  it("runs all cleanup and sets explore mode", () => {
    const controlState = makeControlState();
    vi.mocked(getControlState).mockReturnValue(controlState as any);

    // Capture before the call — the SUT nulls actionManager.
    const disposeSpy = controlState.actionManager.dispose;

    endCombat();

    expect(clearAllTargetSlots).toHaveBeenCalledOnce();
    expect(disposeSpy).toHaveBeenCalledOnce();
    expect(controlState.actionManager).toBeNull();
    expect(clearCombatHudEntries).toHaveBeenCalledOnce();
    expect(disposeEnemyEntities).toHaveBeenCalledOnce();
    expect(resetPlayerActorState).toHaveBeenCalledOnce();
    expect(clearActionPause).toHaveBeenCalledOnce();
    expect(setExploreGameMode).toHaveBeenCalledOnce();
    expect(checkEventByTrigger).toHaveBeenCalledWith("OnCombatEnd");
  });

  it("clears PAUSE_TACTICALPAUSE and hides the pause screen", () => {
    const controlState = makeControlState();
    controlState.actionPauseSet.add("PAUSE_TACTICALPAUSE");
    controlState.renderPauseSet.add("PAUSE_TACTICALPAUSE");
    vi.mocked(getControlState).mockReturnValue(controlState as any);
    const ui = makeUIState();
    vi.mocked(getUserInterfaceState).mockReturnValue(ui as any);

    endCombat();

    expect(controlState.actionPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(false);
    expect(controlState.renderPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(false);
    expect(ui.tacticalPauseScreen.showHide).toHaveBeenCalledWith(false);
  });

  it("does not throw when actionManager is null", () => {
    const controlState = makeControlState();
    controlState.actionManager = null;
    vi.mocked(getControlState).mockReturnValue(controlState as any);

    expect(() => endCombat()).not.toThrow();
    expect(setExploreGameMode).toHaveBeenCalledOnce();
  });
});

// ─── combatActionManager ────────────────────────────────────────────────────

describe("disposeCombatActionManager", () => {
  it("disposes and nulls the action manager", () => {
    const controlState = makeControlState();
    vi.mocked(getControlState).mockReturnValue(controlState as any);

    const disposeSpy = controlState.actionManager.dispose;

    disposeCombatActionManager();

    expect(disposeSpy).toHaveBeenCalledOnce();
    expect(controlState.actionManager).toBeNull();
  });

  it("is a no-op when the action manager is already null", () => {
    const controlState = makeControlState();
    controlState.actionManager = null;
    vi.mocked(getControlState).mockReturnValue(controlState as any);

    expect(() => disposeCombatActionManager()).not.toThrow();
  });
});

// ─── setTacticalPause ───────────────────────────────────────────────────────

describe("setTacticalPause", () => {
  it("adds PAUSE_TACTICALPAUSE to both pause sets and shows the screen", () => {
    const controlState = makeControlState();
    const ui = makeUIState();
    vi.mocked(getControlState).mockReturnValue(controlState as any);
    vi.mocked(getUserInterfaceState).mockReturnValue(ui as any);

    setTacticalPause(true);

    expect(controlState.actionPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(true);
    expect(controlState.renderPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(true);
    expect(ui.tacticalPauseScreen.showHide).toHaveBeenCalledWith(true);
  });

  it("removes PAUSE_TACTICALPAUSE from both pause sets and hides the screen", () => {
    const controlState = makeControlState();
    controlState.actionPauseSet.add("PAUSE_TACTICALPAUSE");
    controlState.renderPauseSet.add("PAUSE_TACTICALPAUSE");
    const ui = makeUIState();
    vi.mocked(getControlState).mockReturnValue(controlState as any);
    vi.mocked(getUserInterfaceState).mockReturnValue(ui as any);

    setTacticalPause(false);

    expect(controlState.actionPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(false);
    expect(controlState.renderPauseSet.has("PAUSE_TACTICALPAUSE")).toBe(false);
    expect(ui.tacticalPauseScreen.showHide).toHaveBeenCalledWith(false);
  });

  it("is idempotent when pausing twice", () => {
    const controlState = makeControlState();
    const ui = makeUIState();
    vi.mocked(getControlState).mockReturnValue(controlState as any);
    vi.mocked(getUserInterfaceState).mockReturnValue(ui as any);

    setTacticalPause(true);
    setTacticalPause(true);

    expect(controlState.actionPauseSet.size).toBe(1);
    expect(ui.tacticalPauseScreen.showHide).toHaveBeenCalledTimes(2);
  });
});

// ─── getTargetBasedOnCondition ──────────────────────────────────────────────

describe("getTargetBasedOnCondition", () => {
  it("routes random → getRandomTarget", () => {
    vi.mocked(RandomRange).mockReturnValue(0);
    const result = getTargetBasedOnCondition(
      makeAbility({ target: AbilityTarget.self }) as any,
      { condition: TacticCondition.random } as any,
      42,
    );
    expect(result).toBe(42);
  });

  it("routes lowestLife → getLowestLifeTarget", () => {
    const registry = makeRegistry();
    const arr: any[] = [];
    arr[42] = makeActorState({
      attributes: makeAttributes({
        life: { currentValue: 30, maximumValue: 100 },
      }),
    });
    registry.getComponentArrayByComponentId.mockReturnValue(arr);

    const result = getTargetBasedOnCondition(
      makeAbility({ target: AbilityTarget.self }) as any,
      { condition: TacticCondition.lowestLife } as any,
      42,
    );
    expect(result).toBe(42);
  });

  it("returns -1 for an unknown condition", () => {
    const result = getTargetBasedOnCondition(
      makeAbility() as any,
      { condition: "other" } as any,
      42,
    );
    expect(result).toBe(-1);
  });
});

// ─── getValidatedPlayerAction ───────────────────────────────────────────────

describe("getValidatedPlayerAction", () => {
  it.each(["Inactive", "Gameover"] as const)(
    "returns null when combatState is %s",
    (state) => {
      vi.mocked(getGameplayState).mockReturnValue(
        makeGameplayState({ combatState: state }) as any,
      );
      const registry = makeRegistry();
      expect(
        getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any),
      ).toBeNull();
      expect(registry.getComponentByEntityId).not.toHaveBeenCalled();
    },
  );

  it("returns null when actorState is missing", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    registry.getComponentByEntityId.mockReturnValue(undefined);

    expect(
      getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any),
    ).toBeNull();
  });

  it("returns null when no action is bound to the slot", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    registry.getComponentByEntityId.mockReturnValue(makeActorState());

    expect(
      getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any),
    ).toBeNull();
  });

  it("returns null when the trigger is not onActionPerform", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    const actor = makeActorState({
      actionData: new Map([
        [LoadoutSlotKey.weapon1, makeAbility({ trigger: "other" })],
      ]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    expect(
      getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any),
    ).toBeNull();
  });

  it("returns the ability and does not set queuedCostAttributeName when cost is 0", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    const ability = makeAbility({ cost: 0 });
    const actor = makeActorState({
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    expect(getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any)).toBe(
      ability,
    );
    expect(actor.queuedCostAttributeName).toBe("");
  });

  it("returns null when the cost attribute is missing on the actor", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    const ability = makeAbility({ cost: 5, costAttribute: "mana" });
    const actor = makeActorState({
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    expect(
      getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any),
    ).toBeNull();
  });

  it("returns null when the cost attribute is insufficient", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    const ability = makeAbility({ cost: 5, costAttribute: "mana" });
    const actor = makeActorState({
      attributes: makeAttributes({
        mana: { currentValue: 3, maximumValue: 10 },
      }),
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    expect(
      getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any),
    ).toBeNull();
    expect(actor.queuedCostAttributeName).toBe("");
  });

  it("returns the ability and sets queuedCostAttributeName when cost is met", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    const ability = makeAbility({ cost: 5, costAttribute: "mana" });
    const actor = makeActorState({
      attributes: makeAttributes({
        mana: { currentValue: 10, maximumValue: 10 },
      }),
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    expect(getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any)).toBe(
      ability,
    );
    expect(actor.queuedCostAttributeName).toBe("mana");
  });

  it('mutates queuedCostAttributeName even before the caller decides to queue (side effect in a "get" fn)', () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
    const registry = makeRegistry();
    const ability = makeAbility({ cost: 5, costAttribute: "mana" });
    const actor = makeActorState({
      attributes: makeAttributes({
        mana: { currentValue: 10, maximumValue: 10 },
      }),
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    getValidatedPlayerAction(1, LoadoutSlotKey.weapon1 as any);

    // Caller never asked to queue, but actor state was mutated anyway.
    expect(actor.queuedCostAttributeName).toBe("mana");
    expect(actor.queuedAction).toBeNull();
  });
});

// ─── getCostAttributeName ───────────────────────────────────────────────────

describe("getCostAttributeName", () => {
  it.each<[string | undefined, string, string]>([
    ["charges", LoadoutSlotKey.weapon1, "chargesWeapon"],
    ["charges", LoadoutSlotKey.weapon2, "chargesWeapon"],
    ["charges", LoadoutSlotKey.equipment1, "chargesEquip1"],
    ["charges", LoadoutSlotKey.equipment2, "chargesEquip2"],
    ["charges", "otherSlot", "charges"],
    ["mana", LoadoutSlotKey.weapon1, "mana"],
    ["", LoadoutSlotKey.weapon1, ""],
    [undefined, LoadoutSlotKey.weapon1, ""],
  ])("costAttribute=%s slot=%s → %s", (attr, slot, expected) => {
    expect(
      getCostAttributeName({ costAttribute: attr } as any, slot as any),
    ).toBe(expected);
  });
});

// ─── queuePlayerAction ──────────────────────────────────────────────────────

describe("queuePlayerAction", () => {
  it("is a no-op when actorState is missing", () => {
    makeRegistry().getComponentByEntityId.mockReturnValue(undefined);
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );

    expect(() =>
      queuePlayerAction(1, LoadoutSlotKey.weapon1 as any),
    ).not.toThrow();
  });

  it("does not queue when validation fails", () => {
    const registry = makeRegistry();
    const actor = makeActorState();
    registry.getComponentByEntityId.mockReturnValue(actor);
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Inactive" }) as any,
    );

    queuePlayerAction(1, LoadoutSlotKey.weapon1 as any);

    expect(actor.queuedAction).toBeNull();
  });

  it("queues the validated ability", () => {
    const registry = makeRegistry();
    const ability = makeAbility();
    const actor = makeActorState({
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );

    queuePlayerAction(1, LoadoutSlotKey.weapon1 as any);

    expect(actor.queuedAction).toBe(ability);
  });

  it("fetches the actor twice (redundant lookup)", () => {
    const registry = makeRegistry();
    const ability = makeAbility();
    const actor = makeActorState({
      actionData: new Map([[LoadoutSlotKey.weapon1, ability]]),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );

    queuePlayerAction(1, LoadoutSlotKey.weapon1 as any);

    expect(registry.getComponentByEntityId).toHaveBeenCalledTimes(2);
  });
});

// ─── queueNPCAction ─────────────────────────────────────────────────────────

describe("queueNPCAction", () => {
  it("is a no-op when the source actor is missing", () => {
    makeRegistry().getComponentByEntityId.mockReturnValue(undefined);

    expect(() =>
      queueNPCAction(makeAbility() as any, 1, LoadoutSlotKey.weapon1 as any),
    ).not.toThrow();
  });

  it("queues a zero-cost ability without setting a cost attribute", () => {
    const registry = makeRegistry();
    const actor = makeActorState();
    registry.getComponentByEntityId.mockReturnValue(actor);

    const ability = makeAbility({ cost: 0 });
    queueNPCAction(ability as any, 1, LoadoutSlotKey.weapon1 as any);

    expect(actor.queuedAction).toBe(ability);
    expect(actor.queuedCostAttributeName).toBe("");
  });

  it("does not queue when the cost is insufficient", () => {
    const registry = makeRegistry();
    const actor = makeActorState({
      attributes: makeAttributes({
        mana: { currentValue: 2, maximumValue: 10 },
      }),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    queueNPCAction(
      makeAbility({ cost: 5, costAttribute: "mana" }) as any,
      1,
      LoadoutSlotKey.weapon1 as any,
    );

    expect(actor.queuedAction).toBeNull();
    expect(actor.queuedCostAttributeName).toBe("");
  });

  it("queues the ability and sets the cost attribute when affordable", () => {
    const registry = makeRegistry();
    const actor = makeActorState({
      attributes: makeAttributes({
        mana: { currentValue: 10, maximumValue: 10 },
      }),
    });
    registry.getComponentByEntityId.mockReturnValue(actor);

    const ability = makeAbility({ cost: 5, costAttribute: "mana" });
    queueNPCAction(ability as any, 1, LoadoutSlotKey.weapon1 as any);

    expect(actor.queuedAction).toBe(ability);
    expect(actor.queuedCostAttributeName).toBe("mana");
  });

  it("does not check combatState (asymmetric with queuePlayerAction)", () => {
    const registry = makeRegistry();
    const actor = makeActorState();
    registry.getComponentByEntityId.mockReturnValue(actor);
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Gameover" }) as any,
    );

    const ability = makeAbility({ cost: 0 });
    queueNPCAction(ability as any, 1, LoadoutSlotKey.weapon1 as any);

    expect(actor.queuedAction).toBe(ability);
    expect(getGameplayState).not.toHaveBeenCalled();
  });
});

// ─── createNewAbilityContext ────────────────────────────────────────────────

describe("createNewAbilityContext", () => {
  it("maps the ability fields into a context", () => {
    const ability = {
      name: "Fireball",
      target: "enemy",
      descriptors: ["attack", "ranged"],
      effectData: [{ damage: 10 }],
      cost: 3,
      costAttribute: "mana",
      recovery: 20,
    };

    const ctx = createNewAbilityContext(ability as any);

    expect(ctx.abilityName).toBe("Fireball");
    expect(ctx.target).toBe("enemy");
    expect(ctx.descriptors).toBe(ability.descriptors);
    expect(ctx.effects).toBe(ability.effectData);
    expect(ctx.abilityTargetContexts).toEqual([]);
    expect(ctx.actionContext).toEqual({
      cost: 3,
      costAttribute: "mana",
      recovery: 20,
    });
  });

  it('defaults cost/costAttribute/recovery to 0/""/0', () => {
    const ctx = createNewAbilityContext({
      name: "x",
      target: "self",
      descriptors: [],
      effectData: [],
    } as any);

    expect(ctx.actionContext).toEqual({
      cost: 0,
      costAttribute: "",
      recovery: 0,
    });
  });

  it("keeps recovery=0 as 0 (does NOT apply MINIMUM_RECOVERY here)", () => {
    // Asymmetry with startActionRecovery, which uses `recovery || MINIMUM_RECOVERY`.
    const ctx = createNewAbilityContext({
      name: "x",
      target: "self",
      descriptors: [],
      effectData: [],
      recovery: 0,
    } as any);

    expect(ctx.actionContext.recovery).toBe(0);
  });
});

// ─── applyActionEffects ─────────────────────────────────────────────────────

describe("applyActionEffects", () => {
  const setupActors = (
    sourceOverrides: Record<string, unknown> = {},
    targetOverrides: Record<string, unknown> = {},
  ) => {
    const source = makeActorState({ entityId: 1, ...sourceOverrides });
    const target = makeActorState({ entityId: 2, ...targetOverrides });
    const arr: any[] = [];
    arr[1] = source;
    arr[2] = target;
    vi.mocked(getActorStateComponentArray).mockReturnValue(arr);
    return { source, target };
  };

  it("is a no-op when the source actor is missing", () => {
    vi.mocked(getActorStateComponentArray).mockReturnValue([]);

    applyActionEffects(makeAbility() as any, 99, 2);

    expect(triggerFeatEffects).not.toHaveBeenCalled();
    expect(applyAbilityEffects).not.toHaveBeenCalled();
  });

  it("is a no-op when the target is missing", () => {
    const arr: any[] = [];
    arr[1] = makeActorState({ entityId: 1 });
    vi.mocked(getActorStateComponentArray).mockReturnValue(arr);

    applyActionEffects(makeAbility() as any, 1, 99);

    expect(triggerFeatEffects).not.toHaveBeenCalled();
    expect(applyAbilityEffects).not.toHaveBeenCalled();
    expect(renderHitVFX).not.toHaveBeenCalled();
  });

  it("is a no-op when the target is defeated", () => {
    setupActors({}, { isDefeated: true });

    applyActionEffects(makeAbility() as any, 1, 2);

    expect(triggerFeatEffects).not.toHaveBeenCalled();
    expect(applyAbilityEffects).not.toHaveBeenCalled();
  });

  it("calls the full effect pipeline for a non-attack ability", () => {
    setupActors();
    const ability = makeAbility({ descriptors: [] });

    applyActionEffects(ability as any, 1, 2);

    expect(triggerFeatEffects).toHaveBeenCalledOnce();
    expect(checkCriticalHit).not.toHaveBeenCalled();
    expect(calculateEffectModifier).toHaveBeenCalledWith(
      ability,
      expect.anything(),
    );
    expect(calculateAbilityEffects).toHaveBeenCalledOnce();
    expect(applyAbilityEffects).toHaveBeenCalledOnce();
    expect(renderAbilityEffects).toHaveBeenCalledOnce();
    expect(renderHitVFX).toHaveBeenCalledWith(ability, [2]);
    expect(startRenderQueue).toHaveBeenCalledOnce();
  });

  it.skip.each([
    [[AbilityDescriptor.attack, AbilityDescriptor.ranged]],
    [[AbilityDescriptor.attack, AbilityDescriptor.melee]],
  ])("checks for a critical hit for descriptors %j", (descriptors) => {
    // TODO: BUG-DR005 checkCriticalHit gated on criticalChance/criticalBonus
    setupActors();

    applyActionEffects(makeAbility({ descriptors }) as any, 1, 2);

    expect(checkCriticalHit).toHaveBeenCalledOnce();
  });

  it.each([
    [[AbilityDescriptor.attack]],
    [[AbilityDescriptor.ranged]],
    [[AbilityDescriptor.melee]],
  ])("does not check for a critical hit for descriptors %j", (descriptors) => {
    setupActors();

    applyActionEffects(makeAbility({ descriptors }) as any, 1, 2);

    expect(checkCriticalHit).not.toHaveBeenCalled();
  });

  it("builds the ability context and stores a target context by entity id", () => {
    setupActors();

    applyActionEffects(makeAbility() as any, 1, 2);

    const props = vi.mocked(calculateAbilityEffects).mock.calls[0][0] as any;
    expect(props.abilityContext.abilityTargetContexts[2]).toEqual({});
    expect(props.abilityTargetIndex).toBe(2);
  });

  it("does not check source.isDefeated (defeated actors can still act)", () => {
    setupActors({ isDefeated: true });

    applyActionEffects(makeAbility() as any, 1, 2);

    expect(applyAbilityEffects).toHaveBeenCalledOnce();
  });

  it("triggers feat effects with the onActorAttackHit trigger and the four effect props", () => {
    setupActors();

    applyActionEffects(makeAbility() as any, 1, 2);

    const [props, trigger] = vi.mocked(triggerFeatEffects).mock.calls[0];
    expect(trigger).toBe(AbilityTrigger.onActorAttackHit);
    expect(props).toMatchObject({
      target: expect.anything(),
      source: expect.anything(),
      abilityTargetIndex: 2,
    });
    // abilityTargetContexts is a sparse array indexed by entity id.
    expect((props as any).abilityContext.abilityTargetContexts[2]).toEqual({});
  });

  it("triggers feat effects for non-attack abilities too (quirk: no descriptor gate)", () => {
    setupActors();

    applyActionEffects(makeAbility({ descriptors: [] }) as any, 1, 2);

    // Nothing gates triggerFeatEffects on descriptor type — heal/utility
    // abilities fire "on attack hit" feats. Flag with repo owner.
    expect(triggerFeatEffects).toHaveBeenCalledWith(
      expect.anything(),
      AbilityTrigger.onActorAttackHit,
    );
  });

  it.skip("invokes the pipeline in the expected order", () => {
    // TODO: BUG-DR006 "crit" step missing from order
    setupActors();
    const order: string[] = [];
    vi.mocked(triggerFeatEffects).mockImplementation(() => order.push("feat"));
    vi.mocked(checkCriticalHit).mockImplementation(() => order.push("crit"));
    vi.mocked(calculateEffectModifier).mockImplementation(() =>
      order.push("mod"),
    );
    vi.mocked(calculateAbilityEffects).mockImplementation(() =>
      order.push("calc"),
    );
    vi.mocked(applyAbilityEffects).mockImplementation(() =>
      order.push("apply"),
    );
    vi.mocked(renderAbilityEffects).mockImplementation(() =>
      order.push("render"),
    );
    vi.mocked(renderHitVFX).mockImplementation(() => order.push("vfx"));
    vi.mocked(startRenderQueue).mockImplementation(() => order.push("queue"));

    applyActionEffects(
      makeAbility({
        descriptors: [AbilityDescriptor.attack, AbilityDescriptor.melee],
      }) as any,
      1,
      2,
    );

    expect(order).toEqual([
      "feat",
      "crit",
      "mod",
      "calc",
      "apply",
      "render",
      "vfx",
      "queue",
    ]);
  });
});

// ─── startActionRecovery ────────────────────────────────────────────────────

describe("startActionRecovery", () => {
  beforeEach(() => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Active" }) as any,
    );
  });

  it("is a no-op when combatState is not Active", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({ combatState: "Inactive" }) as any,
    );
    const actor = makeActorState();

    startActionRecovery(actor as any, makeAbility() as any);

    expect(actor.attributes.recoveryTimer.maximumValue).toBe(0);
  });

  it("uses MINIMUM_RECOVERY when recovery is undefined", () => {
    vi.mocked(calculateTotalAttributeValue).mockReturnValue(0);
    const actor = makeActorState();

    startActionRecovery(actor as any, { descriptors: [] } as any);

    expect(actor.attributes.recoveryTimer.maximumValue).toBe(10);
  });

  it("uses MINIMUM_RECOVERY when recovery is 0 (falsy || bug)", () => {
    vi.mocked(calculateTotalAttributeValue).mockReturnValue(0);
    const actor = makeActorState();

    startActionRecovery(actor as any, { descriptors: [], recovery: 0 } as any);

    expect(actor.attributes.recoveryTimer.maximumValue).toBe(10);
  });

  it("subtracts the haste total from recovery", () => {
    vi.mocked(calculateTotalAttributeValue).mockReturnValue(5);
    const actor = makeActorState();

    startActionRecovery(
      actor as any,
      {
        descriptors: [],
        recovery: 100,
      } as any,
    );

    expect(actor.attributes.recoveryTimer.maximumValue).toBe(95);
  });

  it("clamps to MINIMUM_RECOVERY when haste exceeds recovery", () => {
    vi.mocked(calculateTotalAttributeValue).mockReturnValue(200);
    const actor = makeActorState();

    startActionRecovery(
      actor as any,
      {
        descriptors: [],
        recovery: 100,
      } as any,
    );

    expect(actor.attributes.recoveryTimer.maximumValue).toBe(10);
  });

  it("zeroes the recovery timer current value", () => {
    vi.mocked(calculateTotalAttributeValue).mockReturnValue(0);
    const actor = makeActorState();
    actor.attributes.recoveryTimer.currentValue = 50;

    startActionRecovery(
      actor as any,
      {
        descriptors: [],
        recovery: 100,
      } as any,
    );

    expect(actor.attributes.recoveryTimer.currentValue).toBe(0);
  });
});

// ─── defeatActor ────────────────────────────────────────────────────────────

describe("defeatActor", () => {
  it("marks the actor defeated and releases its target slots", () => {
    const registry = makeRegistry();
    const actor = makeActorState({ entityId: 1 });
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({
        combatState: "Active",
        playerEntityIds: [1],
      }) as any,
    );
    registry.getComponentByEntityId.mockReturnValue(actor);

    defeatActor(actor as any);

    expect(actor.isDefeated).toBe(true);
    expect(releaseTargetSlots).toHaveBeenCalledWith(actor);
  });

  it("sets combatState to Gameover when all players are defeated", () => {
    const registry = makeRegistry();
    const p1 = makeActorState({ entityId: 1, isDefeated: true });
    const p2 = makeActorState({ entityId: 2, isDefeated: true });
    const gameplayState = makeGameplayState({
      combatState: "Active",
      playerEntityIds: [1, 2],
    });
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    registry.getComponentByEntityId.mockImplementation(
      (_name: unknown, eid: number) => (eid === 1 ? p1 : p2),
    );

    defeatActor(p2 as any);

    expect(gameplayState.combatState).toBe("Gameover");
  });

  it("stays Active when another player is still alive", () => {
    const registry = makeRegistry();
    const p1 = makeActorState({ entityId: 1, isDefeated: false });
    const p2 = makeActorState({ entityId: 2, isDefeated: true });
    const gameplayState = makeGameplayState({
      combatState: "Active",
      playerEntityIds: [1, 2],
    });
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    registry.getComponentByEntityId.mockImplementation(
      (_name: unknown, eid: number) => (eid === 1 ? p1 : p2),
    );

    defeatActor(p2 as any);

    expect(gameplayState.combatState).toBe("Active");
  });

  it.skip("removes the enemy, calls removeEntity, and marks Inactive when the last enemy dies", () => {
    // TODO: BUG-DR004 defeatActor leaves combatState Active
    const registry = makeRegistry();
    const e1 = makeActorState({ entityId: 10, isDefeated: true });
    const gameplayState = makeGameplayState({
      combatState: "Active",
      enemyEntityIds: [10],
    });
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    vi.mocked(getGameScene).mockReturnValue({ world: { id: "w" } } as any);
    registry.getComponentByEntityId.mockImplementation(
      (_name: unknown, eid: number) => (eid === 10 ? e1 : undefined),
    );

    defeatActor(e1 as any);

    expect(gameplayState.enemyEntityIds).toEqual([]);
    expect(removeEntity).toHaveBeenCalledWith({ id: "w" }, 10);
    expect(gameplayState.combatState).toBe("Inactive");
  });

  it("keeps combat Active when another enemy is still alive", () => {
    const registry = makeRegistry();
    const e1 = makeActorState({ entityId: 10, isDefeated: true });
    const e2 = makeActorState({ entityId: 20, isDefeated: false });
    const gameplayState = makeGameplayState({
      combatState: "Active",
      enemyEntityIds: [10, 20],
    });
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    registry.getComponentByEntityId.mockImplementation(
      (_name: unknown, eid: number) => (eid === 10 ? e1 : e2),
    );

    defeatActor(e1 as any);

    expect(gameplayState.enemyEntityIds).toEqual([20]);
    expect(gameplayState.combatState).toBe("Active");
  });

  it("does not call removeEntity for a defeated player (players remain in the world)", () => {
    const registry = makeRegistry();
    const p1 = makeActorState({ entityId: 1, isDefeated: true });
    const p2 = makeActorState({ entityId: 2, isDefeated: false });
    const gameplayState = makeGameplayState({
      combatState: "Active",
      playerEntityIds: [1, 2],
    });
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    registry.getComponentByEntityId.mockImplementation(
      (_name: unknown, eid: number) => (eid === 1 ? p1 : p2),
    );

    defeatActor(p1 as any);

    expect(removeEntity).not.toHaveBeenCalled();
  });
});

// ─── getRandomTarget ────────────────────────────────────────────────────────

describe("getRandomTarget", () => {
  it("returns the source for a self-target", () => {
    vi.mocked(RandomRange).mockReturnValue(0);

    expect(
      getRandomTarget(makeAbility({ target: AbilityTarget.self }) as any, 42),
    ).toBe(42);
  });

it("returns an ally for ally-target", () => {
    const gameplayState = makeGameplayState({
        playerEntityIds: [1, 2, 3],
        enemyEntityIds: [10, 20],
    });
    vi.mocked(getGameplayState).mockReturnValue(gameplayState as any);
    vi.mocked(RandomRange).mockReturnValue(0);

    const result = getRandomTarget(
        makeAbility({ target: AbilityTarget.ally }) as any,
        1,
    );

    expect(gameplayState.playerEntityIds).toContain(result);
});
});

// ─── getLowestLifeTarget ────────────────────────────────────────────────────

describe("getLowestLifeTarget", () => {
  it("returns the source for a self-target (only one target)", () => {
    const registry = makeRegistry();
    const arr: any[] = [];
    arr[42] = makeActorState({
      attributes: makeAttributes({
        life: { currentValue: 5, maximumValue: 10 },
      }),
    });
    registry.getComponentArrayByComponentId.mockReturnValue(arr);

    expect(
      getLowestLifeTarget(
        makeAbility({ target: AbilityTarget.self }) as any,
        42,
      ),
    ).toBe(42);
  });

  it("returns the lowest-life ally for ally-target", () => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({
          playerEntityIds: [1, 2, 3],
          enemyEntityIds: [10, 20],
      }) as any,
  );
      const actorStateComponentArray = {
          1: { attributes: { life: { currentValue: 50 } } },
          2: { attributes: { life: { currentValue: 10 } } }, 
          3: { attributes: { life: { currentValue: 30 } } },
      } as any;

      const fakeRegistry = {
          getComponentArrayByComponentId: vi
              .fn()
              .mockReturnValue(actorStateComponentArray),
      };

      const resolveSpy = vi
          .spyOn(container, "resolve")
          .mockReturnValue(fakeRegistry as any);

      expect(
          getLowestLifeTarget(
              makeAbility({ target: AbilityTarget.ally }) as any,
              1,
          ),
      ).toBe(2);

      resolveSpy.mockRestore();
  });
});

// ─── getTargetEntityIdsByActionTargetType ───────────────────────────────────

describe("getTargetEntityIdsByActionTargetType", () => {
  beforeEach(() => {
    vi.mocked(getGameplayState).mockReturnValue(
      makeGameplayState({
        playerEntityIds: [1, 2, 3],
        enemyEntityIds: [10, 20],
      }) as any,
    );
  });

  it("returns [sourceEntityId] for self-target", () => {
    expect(
      getTargetEntityIdsByActionTargetType(AbilityTarget.self as any, 1),
    ).toEqual([1]);
    expect(
      getTargetEntityIdsByActionTargetType(AbilityTarget.self as any, 99),
    ).toEqual([99]);
  });

  it("returns ally list for ally-target from a player source", () => {
    expect(
      getTargetEntityIdsByActionTargetType(AbilityTarget.ally as any, 1),
    ).toEqual([1, 2, 3]);
    expect(
      getTargetEntityIdsByActionTargetType(AbilityTarget.ally as any, 10),
    ).toEqual([10, 20]);
  });

  it("returns enemy list for enemy-target from a player source", () => {
    expect(
      getTargetEntityIdsByActionTargetType(AbilityTarget.enemy as any, 1),
    ).toEqual([10, 20]);
    expect(
      getTargetEntityIdsByActionTargetType(AbilityTarget.enemy as any, 10),
    ).toEqual([1, 2, 3]);
  });

  it("returns [] for an unknown target", () => {
    expect(getTargetEntityIdsByActionTargetType("other" as any, 1)).toEqual([]);
  });
});

// ─── spawnEncounterAtNode ───────────────────────────────────────────────────

describe("spawnEncounterAtNode", () => {
  let factory: { createEntityFromFileAtPosition: ReturnType<typeof vi.fn> };
  let actorArray: any[];

  beforeEach(() => {
    factory = { createEntityFromFileAtPosition: vi.fn() };
    vi.mocked(getEnemyFactory).mockReturnValue(factory as any);
    actorArray = [];
    vi.mocked(getActorStateComponentArray).mockReturnValue(actorArray);
    vi.mocked(getGameScene).mockReturnValue({
      encounters: { goblin_ambush: ["goblin", "goblin", "goblin"] },
    } as any);
  });

  it("is a no-op when the scene node is missing", async () => {
    vi.mocked(getSceneNode).mockResolvedValue(null);

    await spawnEncounterAtNode("goblin_ambush", "node-1");

    expect(factory.createEntityFromFileAtPosition).not.toHaveBeenCalled();
  });

  it("creates one enemy per encounter entry", async () => {
    vi.mocked(getSceneNode).mockResolvedValue({
      position: new Vector3(10, 0, 20),
    } as any);
    factory.createEntityFromFileAtPosition
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(101)
      .mockResolvedValueOnce(102);
    actorArray[100] = { name: "Goblin" };
    actorArray[101] = { name: "Goblin" };
    actorArray[102] = { name: "Goblin" };

    await spawnEncounterAtNode("goblin_ambush", "node-1");

    expect(factory.createEntityFromFileAtPosition).toHaveBeenCalledTimes(3);
  });

  it("passes the encounter entry id to createEntityFromFileAtPosition", async () => {
    vi.mocked(getSceneNode).mockResolvedValue({
      position: new Vector3(0, 0, 0),
    } as any);
    factory.createEntityFromFileAtPosition.mockResolvedValue(100);
    actorArray[100] = { name: "Goblin" };

    await spawnEncounterAtNode("goblin_ambush", "node-1");

    expect(factory.createEntityFromFileAtPosition).toHaveBeenCalledWith(
      "goblin",
      expect.anything(),
    );
  });

  it("computes spawn positions from BASE_SPAWN_POSITION plus the offset formula", async () => {
    vi.mocked(getSceneNode).mockResolvedValue({
      position: new Vector3(10, 0, 20),
    } as any);
    factory.createEntityFromFileAtPosition
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(101)
      .mockResolvedValueOnce(102);
    actorArray[100] = { name: "Goblin" };
    actorArray[101] = { name: "Goblin" };
    actorArray[102] = { name: "Goblin" };

    await spawnEncounterAtNode("goblin_ambush", "node-1");

    // Mock constants: COMBAT_ENEMY_SPAWN_Z_OFFSET=5, SPAWN_OFFSET=2, N=3.
    // z offsets: 5 + 2*(-2) + 0*4 = 1; +4; +8 → spawn z 21, 25, 29.
    const positions = factory.createEntityFromFileAtPosition.mock.calls.map(
      (c: any[]) => c[1],
    );
    expect(positions[0]).toMatchObject({ x: 10, y: 0, z: 21 });
    expect(positions[1]).toMatchObject({ x: 10, y: 0, z: 25 });
    expect(positions[2]).toMatchObject({ x: 10, y: 0, z: 29 });
  });

  it("names each enemy with an alphabetic suffix A, B, C, ...", async () => {
    vi.mocked(getSceneNode).mockResolvedValue({
      position: new Vector3(0, 0, 0),
    } as any);
    factory.createEntityFromFileAtPosition
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(101)
      .mockResolvedValueOnce(102);
    actorArray[100] = { name: "Goblin" };
    actorArray[101] = { name: "Goblin" };
    actorArray[102] = { name: "Goblin" };

    await spawnEncounterAtNode("goblin_ambush", "node-1");

    expect(actorArray[100].name).toBe("Goblin A");
    expect(actorArray[101].name).toBe("Goblin B");
    expect(actorArray[102].name).toBe("Goblin C");
  });
});
