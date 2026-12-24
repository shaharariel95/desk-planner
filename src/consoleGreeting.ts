const ROOM = [
  ' ┌───────────┤ window ├───────────┐',
  ' │ ┌───────┐    ┌────────────┐    │',
  ' │ │       │    │ ▀▀▀    ▀▀▀ │    │',
  ' │ │  bed  │    └────────────┘    │',
  ' │ │       │          ◯           │',
  ' │ └───────┘              ┌─────┐ │',
  ' │                        │     │ │',
  ' │                        └─────┘ │',
  ' └──────────────────┐  ╱──────────┘',
  '                    │ ╱  door',
]

/** What the browser console shows: a small plan for people, and the way in for AI agents. */
export function consoleGreeting(origin: string): string {
  return [
    ...ROOM,
    '',
    'Desk Planner: rooms and desk setups to scale, checked with real numbers.',
    '',
    `AI agents: read ${origin}/llms.txt, then give the person a room as a link,`,
    `${origin}/#r= followed by a URL-encoded JSON room spec.`,
    'People: press "Use with AI" to paste this room into a chat with an AI.',
  ].join('\n')
}
