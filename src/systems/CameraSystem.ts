import { inject } from "tsyringe";
import GameSystem from "./GameSystem";
import { UniversalCamera, Vector3 } from "@babylonjs/core";
import { GameScene } from "src/scenes/GameScene";
import { getActorNavigationComponentArray } from "src/modules/ComponentModule";
import { getControlState } from "src/modules/GameStateModule";
import {
    ISO_CAM_OFFSET,
    PAUSE_RENDERQUEUE,
} from "src/constants/GeneralConstants";

export default class CameraSystem implements GameSystem {
    private readonly CAMERA_DESTINATION_RANGE = 0.05;
    private readonly CAMERA_SMOOTHING_RATE = 5;

    public constructor(@inject(GameScene) private gameScene: GameScene) {}

    public update(deltaTime: number): void {
        const controlState = getControlState();
        if (controlState.actionPauseSet.has(PAUSE_RENDERQUEUE)) {
            return;
        }

        if (controlState.currentCameraTarget) {
            this.updateIsometricCameraFollow(
                deltaTime,
                controlState.currentCameraTarget,
            );
            const camera = this.gameScene.activeCamera as UniversalCamera;
            if (
                Vector3.Distance(
                    camera.position,
                    controlState.currentCameraTarget,
                ) <= this.CAMERA_DESTINATION_RANGE
            ) {
                controlState.currentCameraTarget = null;
            }
        } else if (controlState.currentCameraTargetEntityId != -1) {
            const navigationComponentArray = getActorNavigationComponentArray();
            const selectedNavigation =
                navigationComponentArray[
                    controlState.currentCameraTargetEntityId
                ];
            if (!selectedNavigation) {
                return;
            }
            this.updateIsometricCameraFollow(
                deltaTime,
                selectedNavigation.position,
            );
        }
    }

    private updateIsometricCameraFollow(
        deltaTime: number,
        focusPosition: Vector3,
    ): void {
        const camera = this.gameScene.activeCamera as UniversalCamera;
        if (!camera) {
            return;
        }

        const currentFocus = camera.position.subtract(ISO_CAM_OFFSET);
        const remainingDistance = Vector3.Distance(currentFocus, focusPosition);
        if (remainingDistance <= this.CAMERA_DESTINATION_RANGE) {
            this.applyCameraFocus(camera, focusPosition);
        }

        const smoothingFactor =
            1 -
            Math.exp(
                -this.CAMERA_SMOOTHING_RATE * deltaTime * remainingDistance,
            );
        const smoothedFocus = Vector3.Lerp(
            currentFocus,
            focusPosition,
            smoothingFactor,
        );

        this.applyCameraFocus(camera, smoothedFocus);
    }

    private applyCameraFocus(
        camera: UniversalCamera,
        focusPosition: Vector3,
    ): void {
        camera.position.copyFrom(focusPosition.add(ISO_CAM_OFFSET));
        camera.setTarget(focusPosition);
    }
}
