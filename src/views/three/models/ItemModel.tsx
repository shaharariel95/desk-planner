import { CoatRack } from './coatRack'
import { ClosedLaptop, Keyboard, MiniPc, Mouse, OpenLaptop, Tower } from './computers'
import { DeskTop, FrameLeg, PanelLeg, PedestalLeg, SitStandLeg } from './desk'
import { DiningChair, FloorLamp, RoundTable, Table } from './dining'
import type { ModelKind } from './modelFor'
import { Bed, Bookshelf, DrawerUnit, FloorFan, Nightstand, Plant, Rug, Wardrobe } from './furniture'
import { MonitorOnArm, MonitorPanel, MonitorStand } from './monitor'
import type { PaintedSize } from './parts'
import { Armchair, Chair, Sofa } from './seating'
import { LightSwitch, Picture, Pipe, Radiator, Socket, Tv, WallShelf } from './wallThings'

export function ItemModel({ kind, size, arm }: { kind: ModelKind; size: PaintedSize; arm: { reach: number; drop: number } | null }) {
  switch (kind) {
    case 'desk-top':
      return <DeskTop {...size} />
    case 'leg-frame':
      return <FrameLeg {...size} />
    case 'leg-panel':
      return <PanelLeg {...size} holes={false} />
    case 'leg-panel-holes':
      return <PanelLeg {...size} holes />
    case 'leg-pedestal':
      return <PedestalLeg {...size} />
    case 'leg-sitstand':
      return <SitStandLeg {...size} />
    case 'tower':
      return <Tower {...size} />
    case 'mini':
      return <MiniPc {...size} />
    case 'laptop-open':
      return <OpenLaptop {...size} />
    case 'laptop-closed':
      return <ClosedLaptop {...size} />
    case 'monitor-panel':
      return <MonitorPanel {...size} />
    case 'monitor-stand':
      return <MonitorStand {...size} />
    case 'keyboard':
      return <Keyboard {...size} />
    case 'mouse':
      return <Mouse {...size} />
    case 'chair':
      return <Chair {...size} />
    case 'sofa':
      return <Sofa {...size} />
    case 'coat-rack':
      return <CoatRack {...size} />
    case 'monitor-arm':
      return <MonitorOnArm {...size} reach={arm?.reach ?? 0} drop={arm?.drop ?? 0} />
    case 'bed':
      return <Bed {...size} />
    case 'wardrobe':
      return <Wardrobe {...size} />
    case 'drawer-unit':
      return <DrawerUnit {...size} />
    case 'bookshelf':
      return <Bookshelf {...size} />
    case 'nightstand':
      return <Nightstand {...size} />
    case 'armchair':
      return <Armchair {...size} />
    case 'floor-fan':
      return <FloorFan {...size} />
    case 'table':
    case 'coffee-table':
      return <Table {...size} />
    case 'round-table':
      return <RoundTable {...size} />
    case 'dining-chair':
      return <DiningChair {...size} />
    case 'floor-lamp':
      return <FloorLamp {...size} />
    case 'plant':
      return <Plant {...size} />
    case 'rug':
      return <Rug {...size} />
    case 'picture':
      return <Picture {...size} />
    case 'wall-shelf':
      return <WallShelf {...size} />
    case 'tv':
      return <Tv {...size} />
    case 'socket':
      return <Socket {...size} />
    case 'switch':
      return <LightSwitch {...size} />
    case 'radiator':
      return <Radiator {...size} />
    case 'pipe':
      return <Pipe {...size} />
  }
}
