import { GameScene } from "src/scenes/GameScene";
import GameSystem from "./GameSystem";
import { inject } from "tsyringe";

export default class StatusEffectSystem implements GameSystem {
    public constructor(@inject(GameScene) private gameScene: GameScene) {}

    public update(deltaTime: number): void {
        // Get status effect states for each actor
        // Tick every status effect
        //
    }
}
