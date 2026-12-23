import { CoatRack } from './coatRack'
import { ClosedLaptop, Keyboard, MiniPc, Mouse, OpenLaptop, Tower } from './computers'
import { DeskTop, FrameLeg, PanelLeg, PedestalLeg, SitStandLeg } from './desk'
import type { ModelKind } from './modelFor'
import { MonitorPanel, MonitorStand } from './monitor'
import type { SizeCm } from './parts'
import { Chair, Sofa } from './seating'

export function ItemModel({ kind, size }: { kind: ModelKind; size: SizeCm }) {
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
  }
}
