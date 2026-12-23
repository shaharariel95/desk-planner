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
    default:
      return <PlainBox size={size} color={color} />
  }
}
