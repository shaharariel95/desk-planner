const MAX_IGNORED = 5

/** For the person: the room opened, but not everything the AI wrote had an effect. */
export function ignoredNotice(ignored: string[]): string | null {
  if (ignored.length === 0) {
    return null
  }
  const more = ignored.length - MAX_IGNORED
  const text = `${ignored.slice(0, MAX_IGNORED).join('; ')}${more > 0 ? `; and ${more} more` : ''}`
  return `This room opened, but parts of its spec were ignored: ${text}${text.endsWith('?') ? '' : '.'}`
}

/** For the AI: what the person copies back when its room didn't open, or opened with parts left out. */
export function brokenRoomForAi(reason: string): string {
  return `Desk Planner couldn't open the room you sent: ${reason}\n\nPlease fix that and send the whole room again as a new link. Every kind, field and limit is in /llms/furniture.txt on the same site.`
}

export function ignoredForAi(ignored: string[]): string {
  return `Desk Planner opened the room you sent, but ignored these parts of the spec:\n${ignored.map((i) => `- ${i}`).join('\n')}\n\nPlease fix them and send the whole room again as a new link. Every kind, field and limit is in /llms/furniture.txt on the same site.`
}
