/** A door that can't reach 90° can't lie flat against the wall; under 75° it noticeably narrows the way in. */
export const DOOR_ANGLE_PASS = 90
export const DOOR_ANGLE_WARN = 75

/** Clear width through a doorway. Rule of thumb: 80 cm passes a person carrying a basket; under 60 is a squeeze. */
export const PASSAGE_PASS = 80
export const PASSAGE_WARN = 60

/** Narrowest point on a walking route. Rule of thumb: 75 cm is comfortable, under 60 means turning sideways. */
export const WALKWAY_PASS = 75
export const WALKWAY_WARN = 60

/** Walkway grid cell size in cm. */
export const GRID_CELL = 5

/** Items mounted at or above this height (cm) don't block walking. Rule of thumb: roughly hip height. */
export const BLOCKING_HEIGHT = 90

/** Walkway start points sit this far inside a doorway, and bed access points this far out from the bed side (cm). */
export const ACCESS_OFFSET = 30

/** Free width under the desk for your legs. Rule of thumb from office-furniture guides: 70 cm is comfortable, under 55 is cramped. */
export const LEGROOM_PASS = 70
export const LEGROOM_WARN = 55

/** Clearance (cm) between a part under the desk and the desk underside, for air and cables. Below 0 it doesn't fit. */
export const UNDER_DESK_GAP = 2

/** Desk underside height (cm) that clears the knees of most seated adults. Rule of thumb. */
export const KNEE_CLEARANCE = 63

/** How far (cm) the monitor group may overhang a desk end: 0 passes, up to this warns, more fails. */
export const OVERHANG_WARN = 10

/** Free depth (cm) in front of the desk to pull the chair out and stand up. Rule of thumb: 90 is comfortable, under 75 is tight. */
export const CHAIR_PULLOUT_PASS = 90
export const CHAIR_PULLOUT_WARN = 75
