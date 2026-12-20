export type SheetView = 'plan' | 'elevation' | '3d'

export const tabId = (view: SheetView): string => `view-tab-${view}`
export const panelId = (view: SheetView): string => `view-panel-${view}`
