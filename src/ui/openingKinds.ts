import type { Opening } from '../domain/model'

export const KIND_LABEL: Record<Opening['kind'], string> = { door: 'Door', window: 'Window', opening: 'Open doorway', patio: 'Patio door' }
