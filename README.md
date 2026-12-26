# Desk Planner

A free web app for planning a room around a multi-computer desk setup. You enter your room, furniture and gear in real centimetres, and it draws everything to scale and tells you, with real numbers, what fits and what collides.

Try it at [desk.shaharariel.dev](https://desk.shaharariel.dev).

Rooms don't have to be rectangles. Turn on "Edit room shape" to drag corners on the plan or add new ones. You can also set each wall's length and corner angle in the Room panel. Every check, elevation and the 3D view follow the outline you draw. Click a wall to see its length and where it starts and ends. Drag doors, windows and anything on a wall to slide them along it, or move them with the arrow keys. While "Edit room shape" is on, you can drag a whole wall, and the walls either side stretch or shrink to meet it.

The Insert rail beside the drawing adds furniture, doors and windows (patio doors too), sockets and other wall fittings, wall-mounted things, and desk gear. Each new item goes on the first stretch of wall with room for it, or on the wall whose elevation you're looking at. If no wall has room for a door or window, it says so instead of stacking it on another. Once a room has a socket, the plan draws the cable run from the nearest one to each desk, and a check says whether a standard 1.5 m lead reaches.

## Screenshots

![Plan view of an L-shaped study, 420 by 360 cm overall, with a desk on the long back wall, a bookshelf, an armchair by the door, the Insert rail on the left and all fit checks passing](docs/screenshots/plan.png)

![Back wall elevation showing the desk, two monitors on an arm, a shelf above and two towers under the desk](docs/screenshots/elevations.png)

![3D view of the same office from above, with the room and desk dimensions labelled](docs/screenshots/3d.png)

![Compare mode: the new layout on the plan with the old one drawn as a ghost, and a list of what changed](docs/screenshots/compare.png)

![The app on a 360 pixel wide phone showing the L-shaped study, with the Insert buttons above the plan and the panel folded into a bottom sheet that shows the check summary](docs/screenshots/mobile.png)

![The first step of the setup wizard, asking for the room's width, depth and height](docs/screenshots/onboarding.png)

## What it checks

Every check shows pass, warning or fail with the measured number and the limit it was held to.

- Door opening angle: how far each door opens before it hits something.
- Door clear passage: the width left to walk through with the door open.
- Door swings overlap: two doors that hit each other.
- Overlaps: furniture that overlaps, or sits outside the room.
- Walkway: the narrowest point between a door and each chair.
- Room in front: space to open wardrobes and drawer units.
- Kept clear: radiators with nothing pushed against them.
- Legroom and knee clearance under each desk.
- Under-desk fit: towers and other gear that must fit under the desk.
- Monitors fit the desk width, and monitor stands fit the desk depth.
- Room to pull out the chair.
- Viewing distance and screen height for each monitor, from the sitter's height.
- Desk top load against the span of the desk top.
- Power draw against the circuit.
- Cable to a socket: whether a standard 1.5 m lead reaches from the nearest socket to each desk.

Every limit lives in `src/domain/checks/thresholds.ts` with its reason. Limits that are rules of thumb rather than standards say so on screen. Monitor sizes come from a catalogue in `src/data/monitors.json`, where each model lists the manufacturer page it was taken from and the date it was checked.

## Privacy

There is no account, no database and no analytics. Your plan is saved in your browser's local storage. A share link carries the whole plan after the `#`, so it is never sent to a server.

The one part that does run on a server is `/check` and its short form `/c/`, which let an AI assistant check a room it wrote. The app never calls them, and they don't store the rooms they are sent.

## Accessibility

- Everything works from the keyboard: furniture moves with the arrow keys, R turns it to the next right angle and Shift+R to the next 15°, and the panel's Angle field takes any whole degree. Focus is always visible.
- Walls, doors and windows on the plan take focus too. Arrow keys slide a door or window along its wall, and with "Edit room shape" on they move a wall. Enter selects, and Escape clears the selection or cancels a drag.
- With a mouse or touch, drag the round handle above a selected item to turn it to any angle: it snaps every 15°, and holding Shift turns it 1° at a time.
- Each check is written out as text for screen readers, never shown by colour alone, and changes are announced.
- The plan has a text description of the whole layout.
- axe runs in the test suite, and Lighthouse scores Accessibility 100 on desktop and mobile.

## Development

Needs Node 24.

- `npm run dev`: dev server
- `npm test`: Vitest, once (`npm run test:watch` to watch)
- `npm run typecheck`: `tsc -b --noEmit`
- `npm run lint`: oxlint, warnings fail
- `npm run build`: production build

Architecture:

- `src/domain/` is pure TypeScript: the model, geometry, checks, presets and the saved-file schema.
- `resolveScene(layout)` turns the editable layout into a scene of absolute boxes, and every check and view reads only the scene.
- `src/state/` holds the reducer, undo history, autosave and share links.
- `src/views/` draws the SVG plan, the wall elevations and the lazily loaded 3D view.
- `src/ui/` holds the panel, its forms, the setup wizard and the dialogs.

## Deploying

The site is static and runs on Cloudflare Pages.

1. In Cloudflare, create a Pages project connected to this GitHub repository.
2. Set the build command to `npm run build`, the output directory to `dist`, and the `NODE_VERSION` environment variable to `24`.
3. Add the custom domain `desk.shaharariel.dev`. When the zone is on Cloudflare, it adds the CNAME record itself.

`public/_headers` is applied automatically and sets the content security policy and the other security headers. `npm run preview` serves the build with the same headers.
