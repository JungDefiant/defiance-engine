import { Container } from "@babylonjs/gui";

export interface GameScreen {
    getRoot(): Container;
    showHide(show: boolean): void;
}
