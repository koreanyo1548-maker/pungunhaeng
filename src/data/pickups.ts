// Numbers of pickups' motion (2026-12-04: moved from entities/pickups.ts so the view rules can read them without
// the pickups' effects, systems/view-rules.ts).

/** how a pickup moves: it is thrown up at `pop` px/s (it rises about 90-145 px), sideways up to `spread` px/s
 *  (it bounces off the screen's sides), and gravity pulls it down faster and faster, up to `max` px/s (from the
 *  middle of the screen it reaches the hero about 1.1 s after the kill) */
export const PICKUP_FALL = { pop: [560, 720], spread: 170, gravity: 1800, max: 900 };
/** how close the hero has to come to take a pickup (px from its centre) */
export const PICKUP_REACH = { coin: 34, item: 44 };
