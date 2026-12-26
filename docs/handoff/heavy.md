# Heavy vehicles (gundeck, engine, outriders, skiff, far_hauler)

Status: blockouts exported, final models replace them file by file. The interface below is fixed.

## Interfaces other modules can rely on
- **Battery rails** (`gundeck`): two rails along Z, centre x = -7.45 and x = -6.15, head 0.12 wide, **top at y = 7.12** (the bottom of collider `battery_carriage`), z -27.5 .. 27.5. Rack between them at x = -6.8, tooth tips at y = 7.10, tooth pitch 0.25 m. Wheels of the carriage should touch y = 7.12.
- **Rail lance** (`gundeck`): plinth top at y = 7.4, turntable ring radius 1.15 at (-1.4, -21.5). The lance base (r 0.95) stands on it. Busbars end in a terminal box on the +X side of the plinth.
- **Harpoon** (`outrider_c`): pedestal and turntable up to y = 6.9 at (0, 2.6), ring radius 0.8. The launcher goes on top. `DRUM_1` (cable drum behind the deck) spins about local X.
- **Chassis of the gun deck**: the service trench dips below the deck. Keep x 1.2 .. 4.2, z -14.2 .. 18.2, y 5.4 .. 6.4 free of plates and girders.
- `WHEEL_*` (local X, extras `radius`), `FAN_*` (local Y), `EMIT_*`, `LIGHT_*` as in the architecture document.
- **Skiff**: `NACELLE_1..4` tilt about local X (0 = hover, about -75 degrees = cruise), each holds `FAN_1..4`. `door`: player stands here, -Z looks out of the aircraft.
