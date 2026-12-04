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
import { getActorPosition } from "src/modules/Collision3DModule";
import { getGameplayState } from "src/modules/GameStateModule";

export class MapScreen implements GameScreen {
    private rootContainer: Container;
    private mapPanel: Nullable<Container> = null;
    private mapImage: Nullable<Image> = null;
    private mapNameText: Nullable<TextBlock> = null;
    private nodeNameText: Nullable<TextBlock> = null;
    private mapNodes: Map<string, Container> = new Map();

    private readonly SCREEN_WIDTH = 600;
    private readonly SCREEN_HEIGHT = 480;
    private readonly MAP_PANEL_WIDTH = 480;
    private readonly MAP_PANEL_HEIGHT = 320;

    public constructor() {
        this.rootContainer = this.createMapUI();
    }

    public getRoot(): Container {
        return this.rootContainer;
    }

    public showHide(show: boolean): void {
        this.rootContainer.isVisible = show;

        // TEST CODE
        // this.setMap("map_test", "TEST MAP", [
        //     {
        //         name: "Node 1",
        //         mapPosition: new Vector3(-20, 0, 20),
        //         iconSource: "icon_mapnode",
        //     },
        //     {
        //         name: "Node 2",
        //         mapPosition: new Vector3(20, 0, -20),
        //         iconSource: "icon_mapnode",
        //     },
        // ]);
        //
    }

    public setMap(
        mapImageSource: string,
        mapName: string,
        mapNodes: MapNode[],
    ) {
        if (this.mapImage) {
            this.mapImage.source = `${getPublicRoot()}/sprites/gui/maps/${mapImageSource}.png`;
        }

        if (this.mapNameText) {
            this.mapNameText.text = mapName;
        }

        this.setMapNodes(mapNodes);
    }

    public setMapNodes(mapNodes: MapNode[]) {
        if (!this.mapPanel) {
            console.error("NO MAP PANEL");
            return;
        }

        this.mapNodes.forEach((node) => {
            node.dispose();
        });
        this.mapNodes.clear();

        for (const node of mapNodes) {
            const newMapNode = this.createMapNodeIcon(node);
            this.mapPanel.addControl(newMapNode);
            this.mapNodes.set(node.name, newMapNode);
        }

        const selectedPlayerEntityID =
            getGameplayState().selectedPlayerEntityId;
        const squadPosition = getActorPosition(selectedPlayerEntityID);
        if (squadPosition) {
            const playerNodeInfo = {
                name: "Squad",
                mapPosition: getActorPosition(selectedPlayerEntityID),
                iconSource: "icon_party",
            } as MapNode;
            const newMapNode = this.createMapNodeIcon(playerNodeInfo);
            this.mapNodes.set("Squad", newMapNode);
            this.mapPanel.addControl(newMapNode);
        }
    }

    private createMapNodeIcon(node: MapNode) {
        const MAP_NODE_SIZE = 24;
        const MAP_NODE_SIZE_HOVER = 32;
        const newMapNode = new Container(
            `node_${node.name.replace(/\s/g, "").toLowerCase()}`,
        );
        newMapNode.widthInPixels = MAP_NODE_SIZE;
        newMapNode.heightInPixels = MAP_NODE_SIZE;
        const projectedPosition2D = this.translate3dPositionTo2dProjection(
            node.mapPosition,
        );
        newMapNode.verticalAlignment = Control.VERTICAL_ALIGNMENT_TOP;
        newMapNode.horizontalAlignment = Control.HORIZONTAL_ALIGNMENT_LEFT;
        newMapNode.leftInPixels = projectedPosition2D.x - MAP_NODE_SIZE / 2;
        newMapNode.topInPixels = projectedPosition2D.y - MAP_NODE_SIZE / 2;
        newMapNode.zIndex = 9999;

        const thisNodeNameText = this.nodeNameText;
        const newMapNodeIcon = new Image(
            `node_${node.name.trim().toLowerCase()}Icon`,
            `${getPublicRoot()}/sprites/gui/icons/${node.iconSource}.png`,
        );
        newMapNodeIcon.width = 1;
        newMapNodeIcon.height = 1;
        newMapNodeIcon.onPointerEnterObservable.add(() => {
            if (thisNodeNameText) {
                thisNodeNameText.text = node.name;
            }

            newMapNode.widthInPixels = MAP_NODE_SIZE_HOVER;
            newMapNode.heightInPixels = MAP_NODE_SIZE_HOVER;
            newMapNode.leftInPixels =
                projectedPosition2D.x - MAP_NODE_SIZE_HOVER / 2;
            newMapNode.topInPixels =
                projectedPosition2D.y - MAP_NODE_SIZE_HOVER / 2;
        });
        newMapNodeIcon.onPointerOutObservable.add(() => {
            if (thisNodeNameText) {
                thisNodeNameText.text = "";
            }

            newMapNode.widthInPixels = MAP_NODE_SIZE;
            newMapNode.heightInPixels = MAP_NODE_SIZE;
            newMapNode.leftInPixels = projectedPosition2D.x - MAP_NODE_SIZE / 2;
            newMapNode.topInPixels = projectedPosition2D.y - MAP_NODE_SIZE / 2;
        });
        newMapNode.addControl(newMapNodeIcon);

        return newMapNode;
    }

    private translate3dPositionTo2dProjection(position: Vector3) {
        const normalizedX = (ENV_WIDTH / 2 - position.x) / ENV_WIDTH;
        const normalizedZ = (position.z + ENV_HEIGHT / 2) / ENV_HEIGHT;
        return new Vector2(
            normalizedX * this.MAP_PANEL_WIDTH,
            normalizedZ * this.MAP_PANEL_HEIGHT,
        );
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

        const mapNameText = new TextBlock("ui_mapNameText", "");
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

        const nodeNameText = new TextBlock("ui_nodeNameText", "");
        nodeNameText.color = Themes.neutral2;
        nodeNameText.style = Themes.typography.header4;
        nodeNameLabel.addControl(nodeNameText);
        this.nodeNameText = nodeNameText;

        const mapPanelUI = new Rectangle("ui_mapPanelUI");
        mapPanelUI.widthInPixels = this.MAP_PANEL_WIDTH;
        mapPanelUI.heightInPixels = this.MAP_PANEL_HEIGHT;
        mapPanelUI.verticalAlignment = Control.VERTICAL_ALIGNMENT_CENTER;
        panelUI.addControl(mapPanelUI);
        this.mapPanel = mapPanelUI;

        const mapImageUI = new Image("ui_mapPanelImage");
        mapImageUI.widthInPixels = this.MAP_PANEL_WIDTH;
        mapImageUI.heightInPixels = this.MAP_PANEL_HEIGHT;
        mapPanelUI.addControl(mapImageUI);
        this.mapImage = mapImageUI;

        return panelUI;
    }
}
