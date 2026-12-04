import {
    Container,
    Control,
    Rectangle,
    TextBlock,
    Image,
} from "@babylonjs/gui";
import { Themes } from "../Themes";
import { GameScreen } from "./GameScreen";
import { Nullable, Vector2, Vector3 } from "@babylonjs/core";
import { MapNode } from "src/types/UserInterfaceTypes";
import { getPublicRoot } from "src/modules/Utils";
import { ENV_HEIGHT, ENV_WIDTH } from "src/modules/EnvironmentModule";

export class MapScreen implements GameScreen {
    private rootContainer: Container;
    private mapPanel: Nullable<Container> = null;
    private mapImage: Nullable<Image> = null;
    private mapNameText: Nullable<TextBlock> = null;
    private nodeNameText: Nullable<TextBlock> = null;
    private mapNodes: Map<string, Container> = new Map();

    private readonly SCREEN_WIDTH = 600;
    private readonly SCREEN_HEIGHT = 480;

    public constructor() {
        this.rootContainer = this.createMapUI();
    }

    public getRoot(): Container {
        return this.rootContainer;
    }

    public showHide(show: boolean): void {
        this.rootContainer.isVisible = show;
    }

    public setMap(
        mapImageSource: string,
        mapName: string,
        mapNodes: MapNode[],
    ) {
        if (this.mapImage) {
            this.mapImage.source = mapImageSource;
        }

        if (this.mapNameText) {
            this.mapNameText.text = mapName;
        }

        this.setMapNodes(mapNodes);
    }

    public setMapNodes(mapNodes: MapNode[]) {
        if (!this.mapPanel) {
            return;
        }

        this.mapNodes.forEach((node) => {
            node.dispose();
        });
        this.mapNodes.clear();

        for (const node of mapNodes) {
            const MAP_NODE_SIZE = 16;
            const newMapNode = new Container(
                `node_${node.name.trim().toLowerCase()}`,
            );
            newMapNode.widthInPixels = MAP_NODE_SIZE;
            newMapNode.heightInPixels = MAP_NODE_SIZE;
            const projectedPosition2D = this.translate3dPositionTo2dProjection(
                node.position,
            );
            newMapNode.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
            newMapNode.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_RIGHT;
            newMapNode.leftInPixels = projectedPosition2D.x - MAP_NODE_SIZE / 2;
            newMapNode.topInPixels = projectedPosition2D.y - MAP_NODE_SIZE / 2;

            const thisNodeNameText = this.nodeNameText;
            const newMapNodeIcon = new Image(
                `node_${node.name.trim().toLowerCase()}Icon`,
            );
            newMapNodeIcon.width = 1;
            newMapNodeIcon.height = 1;
            newMapNodeIcon.onPointerEnterObservable.add(() => {
                if (thisNodeNameText) {
                    thisNodeNameText.text = node.name;
                }

                newMapNodeIcon.width = 1.2;
                newMapNodeIcon.height = 1.2;
            });
            newMapNodeIcon.onPointerOutObservable.add(() => {
                if (thisNodeNameText) {
                    thisNodeNameText.text = "";
                }

                newMapNodeIcon.width = 1;
                newMapNodeIcon.height = 1;
            });

            this.mapPanel.addControl(newMapNode);
        }
    }

    private translate3dPositionTo2dProjection(position: Vector3) {
        const boundsX = ENV_WIDTH / 2;
        const boundsZ = ENV_HEIGHT / 2;
        const ux = (position.x + boundsX) / (boundsX + boundsX);
        const vz = (boundsZ - position.z) / (boundsZ + boundsZ);
        return new Vector2(ux, vz);
    }

    private createMapUI(): Container {
        const panelUI = new Rectangle("ui_mapPanel");
        panelUI.widthInPixels = this.SCREEN_WIDTH;
        panelUI.heightInPixels = this.SCREEN_HEIGHT;
        panelUI.background = Themes.primary3;
        panelUI.color = Themes.primary1;
        panelUI.thickness = 1;
        panelUI.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_CENTER;
        panelUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        panelUI.clipContent = false;

        const mapNameLabel = new Rectangle("ui_mapNameLabel");
        mapNameLabel.widthInPixels = 320;
        mapNameLabel.heightInPixels = 32;
        mapNameLabel.background = Themes.primary3;
        mapNameLabel.color = Themes.primary1;
        mapNameLabel.thickness = 2;
        mapNameLabel.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        mapNameLabel.topInPixels = 32;
        panelUI.addControl(mapNameLabel);

        const mapNameText = new TextBlock("ui_mapNameText", "AREA");
        mapNameText.color = Themes.neutral2;
        mapNameText.style = Themes.typography.header3;
        mapNameLabel.addControl(mapNameText);
        this.mapNameText = mapNameText;

        const nodeNameLabel = new Rectangle("ui_nodeNameLabel");
        nodeNameLabel.widthInPixels = 240;
        nodeNameLabel.heightInPixels = 32;
        nodeNameLabel.background = Themes.primary3;
        nodeNameLabel.color = Themes.primary1;
        nodeNameLabel.thickness = 2;
        nodeNameLabel.verticalAlignment = Control.VERTICAL_ALIGNMENT_BOTTOM;
        nodeNameLabel.topInPixels = -32;
        panelUI.addControl(nodeNameLabel);

        const nodeNameText = new TextBlock("ui_nodeNameText", "NODE");
        nodeNameText.color = Themes.neutral2;
        nodeNameText.style = Themes.typography.header4;
        nodeNameLabel.addControl(nodeNameText);
        this.nodeNameText = nodeNameText;

        const mapPanelUI = new Rectangle("ui_mapPanelUI");
        mapPanelUI.widthInPixels = 480;
        mapPanelUI.heightInPixels = 320;
        mapPanelUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        panelUI.addControl(mapPanelUI);
        this.mapPanel = mapPanelUI;

        const mapImageUI = new Image(
            "ui_mapPanelImage",
            `${getPublicRoot()}/sprites/gui/maps/${"map_test"}.png`,
        );
        mapImageUI.widthInPixels = 480;
        mapImageUI.heightInPixels = 320;
        mapPanelUI.addControl(mapImageUI);

        return panelUI;
    }
}
