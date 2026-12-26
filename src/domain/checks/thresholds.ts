/** Up to this far (cm) past a wall counts as touching. Turns are whole degrees, which puts one end of a 300 cm sofa 1.3 cm off an angled wall. */
export const WALL_SLACK = 1.5
/** Up to this overlap (cm) counts as touching. The same rounding moves a bed up to 0.9 cm towards the nightstand beside it. */
export const OVERLAP_SLACK = 1
/** How far (cm) a dining chair slides under a table before its back meets the edge. Rule of thumb. */
export const CHAIR_TUCK = 40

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

/** Eye-to-screen distance (cm). Rule of thumb: about arm's length, 50–80; 32-inch and larger screens sit further back, 60–100. */
export const VIEWING_MIN = 50
export const VIEWING_MAX = 80
export const VIEWING_MIN_LARGE = 60
export const VIEWING_MAX_LARGE = 100
/** Screens of this diagonal (inches) and up use the large viewing range. */
export const LARGE_SCREEN_IN = 32

/** The top of the screen should sit at eye height or up to this far (cm) below it. Rule of thumb. */
export const SCREEN_TOP_BELOW_EYE_MAX = 10

/** Desk top sag. Rule of thumb, not engineering: past this span between supports, more than this load may bow the top over time. */
export const SAG_LIMITS = {
  chipboard: { span: 120, kg: 10 },
  plywood: { span: 150, kg: 20 },
  'steel-frame': { span: Infinity, kg: 50 },
} as const

/** Weight (kg) a monitor arm adds per monitor it holds, clamp included. Rule of thumb. */
export const ARM_KG = 4

/** Share of the circuit rating: from this the circuit is busy (warn), at or past the second it is over (fail). */
export const POWER_WARN = 0.8
export const POWER_FAIL = 1.0

/** Length (cm) of a standard power-strip lead; a longer run from the socket to the desk warns. Rule of thumb. */
export const LEAD_CM = 150

/** Watts assumed for a computer when none is entered. Rule of thumb for a typical load, not the PSU rating. */
export const DEFAULT_WATTS = { tower: 350, mini: 65, laptop: 90 } as const

/** Free depth (cm) in front of storage to open it and stand at it. Rule of thumb. */
export const FRONT_CLEARANCE = { wardrobe: 60, 'drawer-unit': 45 } as const

/** Keep furniture at least this far (cm) from a radiator, for air flow. Rule of thumb. */
export const RADIATOR_CLEARANCE = 10

/** Furniture taller than the sill within this distance (cm) of a window blocks reaching it. Rule of thumb. */
export const WINDOW_ZONE = 10
