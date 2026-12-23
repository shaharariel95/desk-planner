import { DeskTop, FrameLeg, PanelLeg, PedestalLeg, SitStandLeg } from './desk'
import type { ModelKind } from './modelFor'
import { PlainBox, type SizeCm } from './parts'

interface ItemModelProps {
  kind: ModelKind
  size: SizeCm
  /** The colour of the plain box drawn for a kind with no model yet. */
  color: string
}

export function ItemModel({ kind, size, color }: ItemModelProps) {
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
    default:
      return <PlainBox size={size} color={color} />
  }
}
