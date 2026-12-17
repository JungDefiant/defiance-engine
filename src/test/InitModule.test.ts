//AI generated tests using DeepSeek LLM
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── Module mocks ───────────────────────────────────────────────────────────

vi.mock("@babylonjs/core", () => ({
  Engine: vi.fn().mockImplementation(function (this: any, canvas: any) {
    this.canvas = canvas;
    this.runRenderLoop = vi.fn();
    this.stopRenderLoop = vi.fn();
    this.resize = vi.fn();
  }),
}));

vi.mock("tsyringe", () => ({
  container: { resolve: vi.fn(), register: vi.fn() },
}));

vi.mock("src/states/AudioState", () => {
  class AudioState {}
  return { default: AudioState };
});

vi.mock("src/states/CampaignState", () => {
  class CampaignState {
    constructor(public json: any) {}
  }
  return { default: CampaignState };
});

vi.mock("src/scenes/MainMenuScene", () => ({
  default: vi.fn().mockImplementation(function (this: any) {
    this.audioState = undefined;
    this.render = vi.fn();
    this.dispose = vi.fn();
    this.loadingScreen = { show: vi.fn(), setProgress: vi.fn() };
  }),
}));

vi.mock("src/modules/SceneModule", () => ({
  initAudioState: vi.fn(),
  initGameplayState: vi.fn(),
  initGameScene: vi.fn(),
}));

vi.mock("src/modules/GameStateModule", () => ({
  getCampaignState: vi.fn(),
  getGameScene: vi.fn(),
  getSystemRegistry: vi.fn(),
  getUserInterfaceScene: vi.fn(),
}));

vi.mock("src/modules/Utils", () => ({ getPublicRoot: vi.fn(() => "/root") }));

vi.mock("src/modules/AssetModule", () => ({
  buildAssetManifest: vi.fn(),
  preloadAssets: vi.fn(),
}));

vi.mock("src/constants/GeneralConstants", () => ({
  DEFAULT_CAMPAIGN_ID: "default-campaign",
  DELTATIME_MS: 1000,
  MAX_DELTA_TIME_SECONDS: 0.1,
}));

vi.mock("src/constants/TokenConstants", () => {
  class FactoryTokenA {}
  class FactoryTokenB {}
  class SystemTokenA {}
  class SystemTokenB {}
  class StateTokenA {}
  class ComponentTokenA {}
  class ComponentTokenB {}
  class ProcessorTokenA {}
  return {
    FACTORY_TOKENS: [FactoryTokenA, FactoryTokenB],
    SYSTEM_TOKENS: [SystemTokenA, SystemTokenB],
    STATE_TOKENS: [StateTokenA],
    COMPONENT_TOKENS: [ComponentTokenA, ComponentTokenB],
    PROCESSOR_TOKENS: [ProcessorTokenA],
  };
});

// ─── Imports (after mocks) ─────────────────────────────────────────────────

import { Engine } from "@babylonjs/core";
import { container } from "tsyringe";
import MainMenuScene from "src/scenes/MainMenuScene";
import CampaignState from "src/states/CampaignState";
import {
  FACTORY_TOKENS,
  SYSTEM_TOKENS,
  STATE_TOKENS,
  COMPONENT_TOKENS,
  PROCESSOR_TOKENS,
} from "src/constants/TokenConstants";
import {
  initAudioState,
  initGameplayState,
  initGameScene,
} from "src/modules/SceneModule";
import {
  getCampaignState,
  getGameScene,
  getSystemRegistry,
  getUserInterfaceScene,
} from "src/modules/GameStateModule";
import { getPublicRoot } from "src/modules/Utils";
import { buildAssetManifest, preloadAssets } from "src/modules/AssetModule";
import {
  gotoMainMenu,
  closeMainMenu,
  createNewEngine,
  startGame,
  registerFactories,
  registerSystems,
  registerStates,
  registerComponentArrays,
  registerProcessorArrays,
  startFactories,
} from "src/modules/InitModule";

// ─── Setup helpers ──────────────────────────────────────────────────────────

let mockEngine: any;
let mockMainMenu: any;
let mockScene: any;
let mockUIScene: any;
let mockSystem: any;
let mockSystemRegistry: any;
let resolveMap: Map<any, any>;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();

  mockEngine = {
    runRenderLoop: vi.fn(),
    stopRenderLoop: vi.fn(),
    resize: vi.fn(),
  };
  mockMainMenu = new (MainMenuScene as any)();
  mockScene = { deltaTime: 0, render: vi.fn() };
  mockUIScene = { render: vi.fn() };
  mockSystem = { update: vi.fn() };
  mockSystemRegistry = {
    getGameSystemBySystemId: vi.fn(() => mockSystem),
  };

  resolveMap = new Map();
  resolveMap.set(Engine, mockEngine);
  resolveMap.set(MainMenuScene, mockMainMenu);
  vi.mocked(container.resolve).mockImplementation((t: any) =>
    resolveMap.get(t),
  );

  vi.mocked(getCampaignState).mockReturnValue({
    campaignId: "test-campaign",
    startSceneId: "test-scene",
  } as any);
  vi.mocked(getGameScene).mockReturnValue(mockScene as any);
  vi.mocked(getUserInterfaceScene).mockReturnValue(mockUIScene as any);
  vi.mocked(getSystemRegistry).mockReturnValue(mockSystemRegistry as any);
  vi.mocked(buildAssetManifest).mockResolvedValue({} as any);
  vi.mocked(preloadAssets).mockResolvedValue(undefined as any);
  vi.mocked(initGameScene).mockResolvedValue(undefined);
  vi.mocked(initAudioState).mockResolvedValue({ audio: "state" } as any);

  fetchMock = vi.fn().mockResolvedValue({
    json: vi.fn().mockResolvedValue({ some: "campaign" }),
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ─── gotoMainMenu ───────────────────────────────────────────────────────────

describe("gotoMainMenu", () => {
  it("sets audio state and starts a render loop that calls render()", async () => {
    await gotoMainMenu();

    expect(mockMainMenu.audioState).toEqual({ audio: "state" });
    expect(mockEngine.runRenderLoop).toHaveBeenCalledOnce();

    const cb = mockEngine.runRenderLoop.mock.calls[0][0];
    cb();
    expect(mockMainMenu.render).toHaveBeenCalledOnce();
  });

  it("awaits initAudioState before starting the render loop", async () => {
    const events: string[] = [];
    vi.mocked(initAudioState).mockImplementation(async () => {
      events.push("initAudio");
      return { audio: "state" } as any;
    });
    mockEngine.runRenderLoop.mockImplementation(() => events.push("runLoop"));

    await gotoMainMenu();

    expect(events).toEqual(["initAudio", "runLoop"]);
  });

  it("leaves the menu without audio and no render loop if initAudioState rejects", async () => {
    vi.mocked(initAudioState).mockRejectedValue(new Error("audio fail"));

    await expect(gotoMainMenu()).rejects.toThrow("audio fail");
    expect(mockEngine.runRenderLoop).not.toHaveBeenCalled();
    expect(mockMainMenu.audioState).toBeUndefined();
  });

  it("does not stop an existing render loop (bug: multiple calls stack loops)", async () => {
    await gotoMainMenu();
    await gotoMainMenu();

    expect(mockEngine.runRenderLoop).toHaveBeenCalledTimes(2);
    expect(mockEngine.stopRenderLoop).not.toHaveBeenCalled();
  });
});

// ─── closeMainMenu ──────────────────────────────────────────────────────────

describe("closeMainMenu", () => {
  it("disposes the main menu scene", () => {
    closeMainMenu();
    expect(mockMainMenu.dispose).toHaveBeenCalledOnce();
  });
});

// ─── createNewEngine ────────────────────────────────────────────────────────

describe("createNewEngine", () => {
  let mockCanvas: any;
  let mockDoc: {
    getElementById: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
  };
  let mockWin: { addEventListener: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockCanvas = { id: "gameCanvas" };
    mockDoc = {
      getElementById: vi.fn().mockReturnValue(mockCanvas),
      addEventListener: vi.fn(),
    };
    mockWin = { addEventListener: vi.fn() };
    vi.stubGlobal("document", mockDoc);
    vi.stubGlobal("window", mockWin);
  });

  it("constructs an Engine with the gameCanvas element", () => {
    const engine = createNewEngine();
    expect(Engine).toHaveBeenCalledWith(mockCanvas);
    expect((engine as any).canvas).toBe(mockCanvas);
  });

  it("registers a resize listener on window", () => {
    createNewEngine();
    const [event, handler] = mockWin.addEventListener.mock.calls.find(
      (c) => c[0] === "resize",
    )!;
    expect(event).toBe("resize");
    expect(typeof handler).toBe("function");
  });

  it("registers a fullscreenchange listener on document", () => {
    createNewEngine();
    const [event, handler] = mockDoc.addEventListener.mock.calls.find(
      (c) => c[0] === "fullscreenchange",
    )!;
    expect(event).toBe("fullscreenchange");
    expect(typeof handler).toBe("function");
  });

  it("calls engine.resize when window resizes", () => {
    const engine = createNewEngine();
    const handler = mockWin.addEventListener.mock.calls.find(
      (c) => c[0] === "resize",
    )![1];
    handler();
    expect((engine as any).resize).toHaveBeenCalledOnce();
  });

  it("calls engine.resize when fullscreen changes", () => {
    const engine = createNewEngine();
    const handler = mockDoc.addEventListener.mock.calls.find(
      (c) => c[0] === "fullscreenchange",
    )![1];
    handler();
    expect((engine as any).resize).toHaveBeenCalledOnce();
  });

  it("does not register the engine with the container (caller responsibility)", () => {
    createNewEngine();
    expect(container.register).not.toHaveBeenCalled();
  });
});

// ─── startGame ──────────────────────────────────────────────────────────────

describe("startGame", () => {
  it("shows the loading screen before fetching the campaign", async () => {
    const events: string[] = [];
    mockMainMenu.loadingScreen.show.mockImplementation(() =>
      events.push("show"),
    );
    fetchMock.mockImplementation(async () => {
      events.push("fetch");
      return { json: async () => ({}) };
    });

    await startGame();

    expect(events[0]).toBe("show");
    expect(events[1]).toBe("fetch");
  });

  it("fetches the default campaign JSON and registers the CampaignState", async () => {
    await startGame();

    expect(fetchMock).toHaveBeenCalledWith(
      "/root/data/campaigns/default-campaign/campaign.json",
    );
    expect(container.register).toHaveBeenCalledWith(
      CampaignState,
      expect.objectContaining({ useValue: expect.any(CampaignState) }),
    );
  });

  it("builds a manifest and preloads assets with a progress callback", async () => {
    vi.mocked(preloadAssets).mockImplementation(async (scene, _m, cb) => {
      cb(50, 100);
    });

    await startGame();

    expect(buildAssetManifest).toHaveBeenCalledWith("test-campaign");
    expect(preloadAssets).toHaveBeenCalledWith(
      mockMainMenu,
      expect.anything(),
      expect.any(Function),
    );
    expect(mockMainMenu.loadingScreen.setProgress).toHaveBeenCalledWith(
      50,
      100,
    );
  });

  it("stops the render loop, disposes the menu, inits the starting scene, then starts the loop", async () => {
    const events: string[] = [];
    mockEngine.stopRenderLoop.mockImplementation(() => events.push("stopLoop"));
    mockMainMenu.dispose.mockImplementation(() => events.push("dispose"));
    vi.mocked(initGameScene).mockImplementation(async () => {
      events.push("initScene");
    });
    mockEngine.runRenderLoop.mockImplementation(() => events.push("runLoop"));

    await startGame();

    expect(events).toEqual(["stopLoop", "dispose", "initScene", "runLoop"]);
  });

  it("initializes the starting scene with the campaign startSceneId", async () => {
    await startGame();
    expect(initGameScene).toHaveBeenCalledWith("test-scene");
  });
});

// ─── render loop delta time (via startGame) ─────────────────────────────────

describe("render loop delta time (via startGame)", () => {
  const startAndCapture = async () => {
    await startGame();
    return mockEngine.runRenderLoop.mock.calls[0][0] as () => void;
  };

  it("passes normal delta time to systems", async () => {
    const cb = await startAndCapture();
    mockScene.deltaTime = 50; // 50ms → 0.05s

    cb();

    expect(mockSystem.update).toHaveBeenCalledWith(0.05);
  });

  it("caps large delta time at MAX_DELTA_TIME_SECONDS", async () => {
    const cb = await startAndCapture();
    mockScene.deltaTime = 5000; // 5000ms → 5s → capped at 0.1

    cb();

    expect(mockSystem.update).toHaveBeenCalledWith(0.1);
  });

  it("converts NaN delta time to 0", async () => {
    const cb = await startAndCapture();
    (mockScene as any).deltaTime = undefined;

    cb();

    expect(mockSystem.update).toHaveBeenCalledWith(0);
  });

  it("passes negative delta time through unchanged (bug: no lower clamp)", async () => {
    const cb = await startAndCapture();
    mockScene.deltaTime = -50; // -50ms → -0.05s

    cb();

    expect(mockSystem.update).toHaveBeenCalledWith(-0.05);
  });

  it("renders scene and UI on every tick", async () => {
    const cb = await startAndCapture();

    cb();

    expect(mockScene.render).toHaveBeenCalledOnce();
    expect(mockUIScene.render).toHaveBeenCalledOnce();
  });

  it("updates every registered system", async () => {
    const cb = await startAndCapture();
    mockScene.deltaTime = 10;

    cb();

    expect(mockSystemRegistry.getGameSystemBySystemId).toHaveBeenCalledTimes(
      SYSTEM_TOKENS.length,
    );
    expect(mockSystem.update).toHaveBeenCalledTimes(SYSTEM_TOKENS.length);
  });

  it("throws if a system is not registered (no null guard)", async () => {
    const cb = await startAndCapture();
    mockSystemRegistry.getGameSystemBySystemId.mockReturnValue(undefined);

    expect(() => cb()).toThrow(/Cannot read properties of undefined/);
  });
});

// ─── registerFactories ──────────────────────────────────────────────────────

describe("registerFactories", () => {
  it("instantiates and registers each factory token", () => {
    const registry = { registerNewEntityFactory: vi.fn() };
    registerFactories(registry as any);

    expect(registry.registerNewEntityFactory).toHaveBeenCalledTimes(
      FACTORY_TOKENS.length,
    );
    const names = registry.registerNewEntityFactory.mock.calls.map((c) => c[0]);
    expect(names).toEqual(FACTORY_TOKENS.map((t) => t.name));
  });
});

// ─── registerSystems ────────────────────────────────────────────────────────

describe("registerSystems", () => {
  it("instantiates each system with the scene and registers it", () => {
    const registry = { registerNewGameSystem: vi.fn() };
    const scene = { id: "game-scene" };

    registerSystems(registry as any, scene as any);

    expect(registry.registerNewGameSystem).toHaveBeenCalledTimes(
      SYSTEM_TOKENS.length,
    );
    const names = registry.registerNewGameSystem.mock.calls.map((c) => c[0]);
    expect(names).toEqual(SYSTEM_TOKENS.map((t) => t.name));
  });
});

// ─── registerStates ─────────────────────────────────────────────────────────

describe("registerStates", () => {
  it("registers AudioState first, then each state token", async () => {
    const registry = { registerNewGameState: vi.fn() };
    vi.mocked(initAudioState).mockResolvedValue({ audio: "state" } as any);

    await registerStates(registry as any);

    expect(registry.registerNewGameState).toHaveBeenCalledTimes(
      1 + STATE_TOKENS.length,
    );
    const firstCall = registry.registerNewGameState.mock.calls[0];
    expect(firstCall[0]).toBe("AudioState");
    expect(firstCall[1]).toEqual({ audio: "state" });
  });

  it("calls initGameplayState after registering states", async () => {
    const registry = { registerNewGameState: vi.fn() };

    await registerStates(registry as any);

    expect(initGameplayState).toHaveBeenCalledOnce();
    expect(initGameplayState).toHaveBeenCalledAfter(initAudioState as any);
  });
});

// ─── registerComponentArrays ────────────────────────────────────────────────

describe("registerComponentArrays", () => {
  it("registers each component token by name", async () => {
    const registry = { registerNewComponentArray: vi.fn() };

    await registerComponentArrays(registry as any);

    expect(registry.registerNewComponentArray).toHaveBeenCalledTimes(
      COMPONENT_TOKENS.length,
    );
    const names = registry.registerNewComponentArray.mock.calls.map(
      (c) => c[0],
    );
    expect(names).toEqual(COMPONENT_TOKENS.map((t) => t.name));
  });
});

// ─── registerProcessorArrays ────────────────────────────────────────────────

describe("registerProcessorArrays", () => {
  it("instantiates and registers each processor token", async () => {
    const registry = { registerNewProcessor: vi.fn() };

    await registerProcessorArrays(registry as any);

    expect(registry.registerNewProcessor).toHaveBeenCalledTimes(
      PROCESSOR_TOKENS.length,
    );
    const names = registry.registerNewProcessor.mock.calls.map((c) => c[0]);
    expect(names).toEqual(PROCESSOR_TOKENS.map((t) => t.name));
  });
});

// ─── startFactories ─────────────────────────────────────────────────────────

describe("startFactories", () => {
  it("calls start on each factory with the campaign id", async () => {
    const factoryA = { start: vi.fn().mockResolvedValue(undefined) };
    const factoryB = { start: vi.fn().mockResolvedValue(undefined) };
    const registry = {
      getEntityFactoryByFactoryId: vi.fn((id: string) =>
        id === FACTORY_TOKENS[0].name ? factoryA : factoryB,
      ),
    };

    await startFactories(registry as any);

    expect(factoryA.start).toHaveBeenCalledWith("test-campaign");
    expect(factoryB.start).toHaveBeenCalledWith("test-campaign");
  });

  it("re-reads getCampaignState on every iteration (quirk)", async () => {
    const factoryA = { start: vi.fn().mockResolvedValue(undefined) };
    const factoryB = { start: vi.fn().mockResolvedValue(undefined) };
    const registry = {
      getEntityFactoryByFactoryId: vi.fn((id: string) =>
        id === FACTORY_TOKENS[0].name ? factoryA : factoryB,
      ),
    };
    vi.mocked(getCampaignState)
      .mockReturnValueOnce({ campaignId: "a" } as any)
      .mockReturnValueOnce({ campaignId: "b" } as any);

    await startFactories(registry as any);

    expect(factoryA.start).toHaveBeenCalledWith("a");
    expect(factoryB.start).toHaveBeenCalledWith("b");
    expect(getCampaignState).toHaveBeenCalledTimes(FACTORY_TOKENS.length);
  });
});
