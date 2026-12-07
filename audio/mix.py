import json
import os
import sys
import numpy as np

sys.path.insert(0, os.path.abspath("scripts"))
from dsp import (
    SR,
    add,
    bp,
    brown,
    bus,
    compress,
    duck,
    env_ar,
    env_exp,
    fade,
    hp,
    limit,
    load_wav,
    lp,
    make_rng,
    modal,
    noise,
    norm,
    pink,
    room,
    save_wav,
    stereo_wide,
    sweep,
    swept_bp,
)


def try_load_sfx(path, rng, pitch_range=(0.94, 1.06)):
    if not os.path.exists(path):
        return None
    p = float(rng.uniform(*pitch_range))
    sig = load_wav(path, mono=True, pitch=p)
    return fade(hp(sig, 70.0), 0.02, 0.04)


def make_chime(dur=2.4, freqs=(293.66, 440.0, 659.25)):
    imp = noise(0.025) * env_exp(0.025, 0.004)
    modes = [(f, 1.5 / (1 + i * 0.4), 0.7 / (1 + i * 0.5)) for i, f in enumerate(freqs)]
    body = modal(imp, modes, tail_sec=dur)
    return fade(norm(body, 0.55), 0.004, 0.35)


def make_hydraulic(dur=2.8, up=True, rng=None):
    t = np.linspace(0, 1, int(dur * SR))
    f0, f1 = (68.0, 118.0) if up else (112.0, 62.0)
    f_curve = f0 + (f1 - f0) * (t ** 0.8)
    hum = sweep(f_curve) * env_ar(len(t), 0.18, 0.45) * 0.42
    air = swept_bp(pink(dur, rng), [480 if up else 820, 920 if up else 360], bw_ratio=0.35) * env_ar(len(t), 0.12, 0.4) * 0.45
    latch = modal(noise(0.03) * env_exp(0.03, 0.003), [(420, 0.08, 0.8), (1180, 0.04, 0.5), (2450, 0.02, 0.3)], tail_sec=0.25)
    sig = hum + air
    add_mono = np.zeros_like(sig)
    n_l = min(len(add_mono), len(latch))
    add_mono[:n_l] = latch[:n_l] * 0.55
    return fade(norm(sig + add_mono, 0.75), 0.03, 0.25)


def make_fabric_snap(rng):
    cc0 = try_load_sfx("assets/sfx/fabric_flap.wav", rng, (0.92, 1.08))
    dur = 0.85
    n_sig = swept_bp(pink(dur, rng), [950.0, 260.0], bw_ratio=0.45) * env_exp(dur, 0.16)
    sub = sweep(np.linspace(135.0, 52.0, len(n_sig))) * env_exp(len(n_sig), 0.11) * 0.6
    synth = norm(n_sig + sub, 0.75)
    if cc0 is not None:
        out = np.zeros(max(len(cc0), len(synth)))
        out[: len(cc0)] += norm(cc0, 0.65)
        out[: len(synth)] += synth * 0.55
        return fade(norm(out, 0.78), 0.01, 0.12)
    return fade(synth, 0.01, 0.12)


def make_mist(dur=3.8, rng=None):
    cc0 = try_load_sfx("assets/sfx/steam_hiss.wav", rng, (0.97, 1.03))
    synth = bp(pink(dur, rng), 2100.0, 7600.0) * env_ar(dur, 0.35, 1.2)
    synth = norm(synth, 0.55)
    if cc0 is not None:
        m_len = min(len(cc0), len(synth))
        out = synth.copy()
        out[:m_len] = out[:m_len] * 0.55 + norm(cc0[:m_len], 0.55) * 0.65
        return fade(norm(out, 0.65), 0.15, 0.6)
    return fade(synth, 0.15, 0.6)


def build_event_sound(e, rng):
    tp = e.get("type", "")
    if tp == "scene_s1_heat":
        return fade(swept_bp(brown(2.2, rng), [240, 420]) * env_ar(2.2, 0.4, 0.9), 0.1, 0.5) * 0.45
    if tp == "title_in":
        return make_chime(2.6, (293.66, 440.0, 587.33))
    if tp == "scene_s2_crowd":
        cc0 = try_load_sfx("assets/sfx/crowd_murmur.wav", rng, (0.98, 1.02))
        if cc0 is not None:
            return fade(norm(cc0[: min(len(cc0), int(4.5 * SR))], 0.45), 0.6, 1.2)
        return fade(bp(pink(4.0, rng), 350, 1400) * env_ar(4.0, 0.8, 1.2), 0.3, 0.8) * 0.4
    if tp in ("scene_s3_1992", "pilot_12_open"):
        return make_chime(2.0, (329.63, 493.88, 659.25)) * 0.85
    if tp == "array_expand_250":
        dur = 2.6
        out = np.zeros(int(dur * SR))
        for k in range(6):
            click = modal(noise(0.02) * env_exp(0.02, 0.002), [(520 + k * 75, 0.14, 0.7)], tail_sec=0.35)
            idx = int(k * 0.24 * SR)
            end = min(len(out), idx + len(click))
            out[idx:end] += click[: end - idx] * 0.45
        return fade(norm(out, 0.68), 0.02, 0.4)
    if tp == "scene_s4_xray":
        return fade(swept_bp(pink(1.2, rng), [700, 320]) * env_exp(1.2, 0.28), 0.02, 0.3) * 0.5
    if tp == "casing_open":
        cc0 = try_load_sfx("assets/sfx/hydraulic.wav", rng, (0.95, 1.05))
        latch = modal(noise(0.025) * env_exp(0.025, 0.003), [(380, 0.12, 0.9), (980, 0.06, 0.6)], tail_sec=0.4)
        base = norm(latch, 0.7)
        if cc0 is not None:
            seg = norm(cc0[: min(len(cc0), int(1.6 * SR))], 0.55)
            out = np.zeros(max(len(base), len(seg)))
            out[: len(base)] += base * 0.65
            out[: len(seg)] += seg * 0.65
            return fade(norm(out, 0.75), 0.02, 0.2)
        return fade(base, 0.02, 0.2)
    if tp == "hydraulic_actuate":
        return make_hydraulic(3.2, up=True, rng=rng)
    if tp == "scene_s5_ptfe":
        cc0 = try_load_sfx("assets/sfx/fabric_swish.wav", rng, (0.95, 1.05))
        if cc0 is not None:
            return fade(norm(cc0[: min(len(cc0), int(2.4 * SR))], 0.5), 0.2, 0.6)
        return fade(swept_bp(pink(2.0, rng), [600, 340]) * env_ar(2.0, 0.3, 0.7), 0.1, 0.4) * 0.48
    if tp in ("fabric_tension", "canopy_lock", "overlap_pass"):
        return make_fabric_snap(rng)
    if tp == "scene_s6_heights":
        return make_chime(1.8, (392.0, 587.33)) * 0.65
    if tp == "scene_s7_bloom_wave":
        return make_hydraulic(3.6, up=True, rng=rng) * 0.9
    if tp == "bloom_wave_ring":
        return make_fabric_snap(rng) * 0.85
    if tp == "mist_spray":
        return make_mist(4.0, rng=rng)
    if tp == "shade_wash":
        return make_chime(2.6, (261.63, 392.0, 523.25)) * 0.65
    if tp == "scene_s8_twilight":
        return fade(swept_bp(brown(2.8, rng), [320, 180]) * env_ar(2.8, 0.5, 1.2), 0.2, 0.8) * 0.42
    if tp == "canopy_fold":
        return make_hydraulic(4.0, up=False, rng=rng) * 0.85
    if tp == "lantern_glow":
        return make_chime(3.2, (293.66, 440.0, 659.25, 880.0)) * 0.72
    return None


def build_living_ambience(dur, rng):
    bed = bus(dur)
    wind = try_load_sfx("assets/sfx/desert_wind.wav", rng, (0.98, 1.02))
    crowd = try_load_sfx("assets/sfx/crowd_murmur.wav", rng, (0.99, 1.01))

    # Seamless tiled CC0 desert breeze bed
    if wind is not None and len(wind) > SR:
        w_st = stereo_wide(norm(wind, 0.55), delay_ms=16.0)
        pos = 0.0
        while pos < dur:
            add(bed, fade(w_st, 0.8, 0.8), at_sec=pos, gain=0.65)
            pos += max(2.0, len(wind) / SR - 1.2)
    else:
        b = stereo_wide(lp(brown(dur, rng), 520.0) * 0.35, delay_ms=14.0)
        add(bed, b, at_sec=0.0, gain=0.6)

    # Subtle courtyard crowd warmth starting S2 through S7 (pulling back gently at 54.9s breath & dusk)
    if crowd is not None and len(crowd) > SR:
        c_st = stereo_wide(lp(norm(crowd, 0.35), 2600.0), delay_ms=11.0)
        for start_t in (7.5, 22.0, 38.0, 56.5):
            if start_t < dur - 2.0:
                add(bed, fade(c_st, 1.4, 1.8), at_sec=start_t, gain=0.45)

    # Warm low desert room air floor
    air_floor = stereo_wide(bp(pink(dur, rng), 110, 480) * 0.08, delay_ms=18.0)
    add(bed, air_floor, at_sec=0.0, gain=0.5)

    # Deliberate breathing dip right before S7 signature bloom (54.7s .. 55.6s)
    s0 = int(54.7 * SR)
    s1 = int(55.6 * SR)
    if s1 < len(bed):
        dip = np.ones(s1 - s0)
        win = np.hanning(s1 - s0)
        dip = 1.0 - 0.72 * win
        bed[s0:s1] *= dip[:, None]

    return fade(bed, 0.25, 1.4)


def main():
    ev_data = json.load(open("audio/events.json"))
    dur, ev = float(ev_data["dur"]), ev_data["ev"]
    lead_in = 0.35
    rng = make_rng(7)

    vo, fx, amb = bus(dur), bus(dur), bus(dur)

    narr = compress(load_wav("audio/narration.wav", mono=True), threshold=0.28, ratio=3.0)
    add(vo, narr, at_sec=lead_in, gain=0.95, pan=0.0)

    matched = 0
    for e in ev:
        sig = build_event_sound(e, rng)
        if sig is not None:
            matched += 1
            add(
                fx,
                sig,
                at_sec=e["t"],
                gain=float(e.get("v", 1.0)) * 0.58,
                pan=float(e.get("pan", rng.uniform(-0.28, 0.28))),
            )
    fx = room(fx, size=0.58, mix=0.24, damp=0.48)

    amb_bed = build_living_ambience(dur, rng)
    amb = duck(amb_bed * 0.28, vo, amount=0.52, threshold=0.02, hold=0.22, smooth=0.18)

    mix = limit(vo + fx + amb, ceiling=0.94)
    save_wav("audio/mix.wav", mix, SR)

    db = lambda b: 20.0 * np.log10(np.sqrt(np.mean(b ** 2)) + 1e-9)
    print(f"events {matched}/{len(ev)} | vo {db(vo):.1f}dB | fx {db(fx):.1f}dB | amb {db(amb):.1f}dB")
    if matched < len(ev):
        raise SystemExit(f"Unmatched events: {len(ev) - matched}")


if __name__ == "__main__":
    main()
