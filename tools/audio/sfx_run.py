"""Night Shift, the run mode. Same idiom as sfx_ui.py: relays, latches, struck steel, one time clock; notes come from the score's theme (E F# B C#).
All of it is heard flat on the ui bus, also while the world stands still for the choice."""
from parts import *
from instruments import hz, rail, hammer, strings, taiko
import instruments
from sfx_guns import jit
from sfx_machines import horns
from sfx_ui import tone

def brass(*a, **k): return fades(instruments.brass(*a, **k), 0.002, 0.06)  # the envelope of the original leaves a small step at the end
def two(x): return x if x.ndim == 2 else np.stack([x, x])
def latch(r, f=1300, body=170, w=0.0004): return norm(mix((clack(r, f * jit(r), 0.05, w, body, 1.1, 0.12, 0.22), 1), (clack(r, f * 1.7 * jit(r), 0.03, 0.0002, body * 2.1, 0.5, 0.08, 0.1), 0.4, 0.028)), 0)
def puff(r, dur, tau, g=1.0): return hp(air(r, dur, tau, 700, 6500, 0.012, 0.6), 400) * g
def strike(r, note, vel, dur, t60): return mix((rail(r, note, 1, dur, t60), 0.7), (tone(hz(note), dur, t60 / 7), 0.5), (hitpulse(N(0.02), 0, 0.0012), 0.2)) * vel

@sfx('perk_offer', 1, q=4)
def _(r, i):
    """Three plates drop into their slots, left, middle, right, and a lamp comes on behind them."""
    d = 1.5; out = np.zeros((2, N(d))); add(out, two(servo(r, 0.42, 60, 210, 11, 0.2, 0.2)), 0, 0.09)
    for k, (t, p) in enumerate(((0.05, -0.55), (0.185, 0.0), (0.32, 0.55))): add(out, stereo(latch(r, 1150 + 60 * k, 165 + 12 * k), p), t, 0.72 + 0.09 * k); add(out, stereo(thump(0.16, 130, 72, 0.012, 0.035), p * 0.4), t, 0.45)
    add(out, two(puff(r, 0.5, 0.09)), 0.34, 0.16); add(out, two(tone(hz('E3'), 1.1, 0.26, ((1, 1), (2, 0.35), (3.01, 0.12)), 0.02)), 0.34, 0.34); add(out, two(tone(hz('B3'), 1.1, 0.24, att=0.02)), 0.36, 0.26)
    return finish(space(out, steelroom(0.8, 21, 190, 2), 0.16, 200), 1.15, end=-52, fade=0.25)
@sfx('perk_pick', 1, q=4)
def _(r, i):
    """The plate is pressed home and a heavy bolt goes through it."""
    d = 1.5; out = np.zeros(N(d)); add(out, latch(r, 1500, 210), 0, 0.55); add(out, scrape(r, 0.07, 700, 5000), 0.035, 0.18); at = 0.095
    add(out, latch(r, 640, 105, 0.0009), at, 1.0); add(out, thump(0.4, 118, 46, 0.022, 0.085), at, 1.0); add(out, hammer(r, 0.9, 247, 0.45, 1.2), at, 0.26); add(out, strike(r, 'E4', 1, 1.2, 1.3), at + 0.01, 0.34); add(out, strike(r, 'B4', 1, 1.2, 1.1), at + 0.012, 0.22); add(out, puff(r, 0.35, 0.06), at + 0.05, 0.12)
    return finish(space(out, steelroom(1.0, 22, 150, 2), 0.18, 170), 1.3, end=-52, fade=0.3)
def klaxon(r, dur, f=233.1, growl=0.25):
    """Motor-driven diaphragm: the pitch climbs as the motor comes up and sags when it is let go."""
    t = T(dur); sp = 1 - 0.42 * np.exp(-t / 0.055) - 0.5 * np.clip((t - (dur - 0.16)) / 0.16, 0, 1) ** 1.5; f = f * sp * (1 + 0.004 * wander(dur, 9, r)); x = pulse(f, width=0.16) + 0.7 * saw(f * 1.005) + 0.35 * pulse(f * 1.498, width=0.2); x *= 1 - growl * (0.5 + 0.5 * np.sin(phase(f / 7)))
    x = sat(x * curve(dur, (0, 0), (0.018, 1), (dur - 0.13, 0.9), (dur, 0)), 1.6, 0.1); return norm(sum(res(x, c, q) * g for c, q, g in ((620, 3, 1), (1250, 4, 0.8), (2500, 4, 0.45))) + 0.35 * lp(x, 900), 0)
@sfx('shift_start', 1, q=4)
def _(r, i):
    """The time clock takes the card, then the yard klaxon: short, long."""
    d = 2.6; out = np.zeros(N(d)); add(out, latch(r, 1700, 230), 0, 0.5); add(out, thump(0.12, 150, 90, 0.01, 0.03), 0, 0.4); add(out, klaxon(r, 0.27), 0.11, 0.8); add(out, klaxon(r, 0.62), 0.47, 0.9); add(out, thump(0.5, 86, 44, 0.03, 0.11), 0.47, 0.35)
    return finish(space(lp(hp(out, 90), 5200, 2), flats(2.4, 91, 1.1, 2.6, 1.0), 0.26, 180), 1.15, end=-48, fade=0.6)
@sfx('shift_clear', 1, q=4)
def _(r, i):
    """Pressure comes off, and the first three notes of the theme climb out of it: E, F#, B."""
    d = 3.0; out = np.zeros((2, N(d))); add(out, two(puff(r, 1.0, 0.22)), 0, 0.26); add(out, two(thump(0.5, 96, 50, 0.03, 0.12)), 0, 0.5); add(out, two(latch(r, 900, 140)), 0, 0.4)
    for k, (n, t, v) in enumerate((('E4', 0.10, 0.62), ('F#4', 0.27, 0.62), ('B4', 0.44, 0.85))): add(out, stereo(strike(r, n, v, 2.3, 2.2), (-0.3, 0.3, 0)[k]), t)
    add(out, two(strike(r, 'E3', 0.5, 2.3, 2.6)), 0.44); add(out, fades(strings(r, ['E3', 'B3', 'E4'], 2.0, 0.35, 1.2, 0.8, n=4, cut=2600), 0.002, 0.06), 0.25, 0.20)
    return finish(space(out, steelroom(1.5, 23, 140, 2), 0.2, 180), 1.08, end=-50, fade=0.6)
@sfx('shift_inspection', 1, q=4)
def _(r, i):
    """Two blows on the hull and low brass on the wrong interval, with the alarm lamp ticking over: something large has been sent for."""
    d = 3.6; out = np.zeros((2, N(d)))
    for t, v in ((0, 0.85), (0.3125, 1.0)): add(out, two(hammer(r, v, 131, 1.1, 1.8)), t, 0.55 * v); add(out, two(thump(0.6, 92, 38, 0.03, 0.13)), t, 0.75 * v); add(out, two(burst(r, 0.3, [(200, 0.2, 0), (900, 0.12, 0), (3200, 0.06, -4)])), t, 0.22 * v)
    add(out, brass(r, ['E2', 'Bb2'], 0.27, 0.03, 0.1, 0.8, 3), 0.0, 0.42); add(out, brass(r, ['E2', 'Bb2', 'E3', 'F3'], 1.75, 0.05, 0.75, 1.0, 4, rasp=1.3), 0.3125, 0.80)
    b = lambda f: lp(hp(sat(pulse(np.full(N(0.13), f), width=0.3) * curve(0.13, (0, 0), (0.004, 1), (0.11, 0.9), (0.13, 0)), 1.8), 350), 3600)
    for k in range(4): add(out, two(b((622.3, 466.2)[k % 2])), 0.625 + 0.15625 * k, 0.13)
    return finish(space(out, flats(3.0, 92, 1.0, 3.2, 1.0), 0.22, 120), 1.2, end=-46, fade=0.8)
@sfx('run_over', 1, q=4)
def _(r, i):
    """Someone pulls the breakers, one, two, three; the motor runs down and a low bar is struck once for the board."""
    d = 4.4; out = np.zeros((2, N(d))); t = T(2.6); f = 164.8 * np.exp(-t / 1.15) + 26; run = (lp(saw(f), 1500) + 0.4 * np.sin(phase(f * 5.5)) * np.exp(-t / 0.7)) * curve(2.6, (0, 0), (0.02, 1), (1.3, 0.55), (2.6, 0)); add(out, two(norm(lp(run, 1900), 0)), 0.02, 0.34)
    for k, (a, p) in enumerate(((0.0, -0.4), (0.3125, 0.4), (0.625, 0.0))): add(out, stereo(latch(r, 760 - 110 * k, 135 - 14 * k, 0.0008), p), a, 0.7 + 0.12 * k); add(out, two(thump(0.35, 104 - 8 * k, 44, 0.025, 0.07)), a, 0.6 + 0.12 * k)
    add(out, two(strike(r, 'E2', 1, 3.0, 4.0)), 0.95, 0.55); add(out, two(strike(r, 'B2', 1, 3.0, 3.0)), 0.95, 0.42); add(out, two(strike(r, 'G3', 1, 3.0, 2.4)), 0.97, 0.24); add(out, two(thump(0.7, 74, 36, 0.04, 0.17)), 0.95, 0.6)
    return finish(space(out, steelroom(2.2, 24, 110, 2), 0.24, 120), 1.1, end=-48, fade=0.9)
@sfx('run_record', 1, q=4)
def _(r, i):
    """The same bar struck, and this time the theme is finished: E, F#, B, C# over brass that opens into E major and leaves again."""
    d = 5.2; out = np.zeros((2, N(d))); add(out, two(latch(r, 900, 140)), 0, 0.45)
    for t, v in ((0, 0.8), (0.9375, 1.0)): add(out, two(taiko(r, 52, v, 1.4, 1.8)), t, 0.52); add(out, two(thump(0.7, 80, 38, 0.04, 0.16)), t, 0.4)
    for k, (n, t, v) in enumerate((('E4', 0, 0.6), ('F#4', 0.3125, 0.6), ('B4', 0.625, 0.8), ('C#5', 0.9375, 0.8), ('B4', 1.25, 0.55))): add(out, stereo(strike(r, n, v, 2.8, 2.4), (-0.35, 0.35, -0.15, 0.15, 0)[k]), t, 0.62)
    add(out, brass(r, ['E2', 'B2'], 1.05, 0.10, 0.2, 0.75, 3), 0, 0.34); add(out, brass(r, ['E2', 'B2', 'E3', 'G#3'], 2.5, 0.12, 1.5, 0.82, 4, rasp=0.9), 0.9375, 0.55); add(out, fades(strings(r, ['B3', 'E4', 'G#4'], 2.9, 0.5, 1.6, 0.8, n=5, cut=3600), 0.002, 0.06), 0.75, 0.26)
    return finish(space(out, steelroom(2.4, 25, 130, 2), 0.26, 140), 1.06, end=-48, fade=1.1)
@sfx('multiplier_up', 3, peak=-6)
def _(r, i): return finish(mix((clack(r, 2100 * jit(r), 0.02, 0.00025, 360, 0.6, 0.05, 0.08), 0.8), (clack(r, 1300 * jit(r), 0.03, 0.0003, 240, 0.8, 0.05, 0.1), 0.7, 0.034), (tone(hz('B4'), 0.22, 0.05), 0.32, 0.034)), 1.15, -6)
@sfx('multiplier_break', 2, peak=-3)
def _(r, i):
    """The counter falls back to one: a slipping ratchet and a relay letting go."""
    out = np.zeros(N(0.6)); t = 0.0
    for k in range(5): add(out, clack(r, (1900 - 190 * k) * jit(r), 0.02, 0.0003, 330 - 34 * k, 0.7, 0.05, 0.08), t, 0.6 - 0.05 * k); t += 0.026 + 0.006 * k
    add(out, latch(r, 620, 118, 0.0008), t + 0.02, 0.9); add(out, thump(0.2, 120, 62, 0.02, 0.045), t + 0.02, 0.7); return finish(out, 1.25, -3)
