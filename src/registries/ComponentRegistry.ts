import { EntityId, observe, onGet, onRemove, onSet } from "bitecs";
import { Component } from "src/components/Component";
import { singleton } from "tsyringe";
import type { World } from "bitecs";

@singleton()
export class ComponentRegistry {
    private world: World;
    private componentArrays: Map<string, Array<Component>> = new Map();

    public constructor(world: World) {
        this.world = world;
    }

    public registerNewComponentArray<T extends Component>(componentId: string) {
        const componentArray = new Array<T>();

        this.componentArrays.set(componentId, componentArray);

        observe(
            this.world,
            onSet(componentArray),
            (eid: EntityId, params: T) => {
                componentArray[eid] = params;
            },
        );

        observe(this.world, onGet(componentArray), (eid: EntityId) => {
            return componentArray[eid];
        });

        observe(this.world, onRemove(componentArray), (eid: EntityId) => {
            const component = componentArray[eid];
            component.dispose();
        });
    }

    public getComponentArrayByComponentId<T>(componentId: string): Array<T> {
        return (
            (this.componentArrays.get(componentId) as Array<T>) ||
            new Array<T>()
        );
    }

    public getComponentByEntityId<T extends Component>(
        componentId: string,
        entityId: EntityId,
    ): T {
        const componentArray = this.componentArrays.get(
            componentId,
        ) as Array<T>;
        return componentArray[entityId].getValue() as T;
    }
}
