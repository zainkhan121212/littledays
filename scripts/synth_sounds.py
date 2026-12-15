"""Original soft UI sounds for LittleDays, synthesised from scratch (no samples).

Usage: python synth_sounds.py <output_dir>
Writes WAV files; ffmpeg converts them to MP3 afterwards.
"""
import sys, os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
out = sys.argv[1]
os.makedirs(out, exist_ok=True)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, attack=0.004, decay=0.25, sec=None):
    """Soft attack, exponential decay."""
    x = np.arange(n) / SR
    a = np.clip(x / attack, 0, 1)
    return a * np.exp(-x / decay)


def bell(freq, sec, decay, partials=((1, 1.0), (2.76, 0.28), (5.4, 0.09), (8.93, 0.03))):
    """Music-box / kalimba style tone: a few inharmonic partials, the high ones fade first."""
    x = t(sec)
    y = np.zeros_like(x)
    for ratio, amp in partials:
        y += amp * np.sin(2 * np.pi * freq * ratio * x) * np.exp(-x / (decay / (1 + ratio * 0.6)))
    return y * np.clip(x / 0.003, 0, 1)


def lowpass(y, cut, order=2):
    return sosfilt(butter(order, cut, 'low', fs=SR, output='sos'), y)


def bandpass(y, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), y)


def place(total, parts):
    """Mix (offset_seconds, signal) parts into one buffer."""
    buf = np.zeros(int(SR * total))
    for off, sig in parts:
        i = int(off * SR)
        n = min(len(sig), len(buf) - i)
        buf[i:i + n] += sig[:n]
    return buf


def tail_fade(y, sec=0.03):
    n = int(SR * sec)
    y[-n:] *= np.linspace(1, 0, n)
    return y


def save(name, y, peak=0.7):
    y = y - np.mean(y)
    y = y / (np.max(np.abs(y)) + 1e-9) * peak
    wavfile.write(os.path.join(out, name + '.wav'), SR, (y * 32767).astype(np.int16))


def note(n):  # MIDI note -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)


# tap: a soft wooden "tok" (short pitched knock + a breath of filtered noise)
x = t(0.09)
knock = np.sin(2 * np.pi * 820 * x) * env(len(x), 0.001, 0.018) + 0.5 * np.sin(2 * np.pi * 1640 * x) * env(len(x), 0.001, 0.008)
air = bandpass(rng.standard_normal(len(x)), 1500, 5000) * env(len(x), 0.0005, 0.006) * 0.25
save('tap', tail_fade(knock + air), 0.55)

# tick: tiny high tick for pickers and the sliding tab bubble
x = t(0.04)
save('tick', tail_fade(np.sin(2 * np.pi * 2300 * x) * env(len(x), 0.0005, 0.006)), 0.4)

# pop: a soft bubble pop for switching tabs (quick upward pitch glide)
x = t(0.12)
f = 520 + 700 * (1 - np.exp(-x / 0.02))
pop = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(x), 0.002, 0.03)
save('pop', tail_fade(lowpass(pop, 3500)), 0.55)

# toggle: little two-step blip
save('toggle', tail_fade(place(0.16, [(0, bell(note(84), 0.1, 0.05)), (0.05, bell(note(91), 0.11, 0.05))])), 0.5)

# bloom: music-box two notes when a day's flower grows (E6 then B6, with a soft shimmer)
b = place(1.3, [(0, bell(note(88), 1.2, 0.5)), (0.11, bell(note(95), 1.15, 0.55))])
shimmer = bandpass(rng.standard_normal(len(b)), 6000, 11000) * env(len(b), 0.05, 0.25) * 0.04
save('bloom', tail_fade(b + shimmer), 0.6)

# save: gentle rising three notes (kalimba-like C6 E6 G6) when a memory is kept
k = ((1, 1.0), (3.0, 0.12), (5.9, 0.04))
s = place(1.2, [(0, bell(note(84), 1.0, 0.35, k)), (0.09, bell(note(88), 1.0, 0.38, k)), (0.18, bell(note(91), 1.0, 0.45, k))])
save('save', tail_fade(s), 0.6)

# page: soft paper turn (filtered noise swish with a lift in the middle)
x = t(0.32)
shape = np.sin(np.pi * np.clip(x / 0.32, 0, 1)) ** 2
rust = bandpass(rng.standard_normal(len(x)), 900, 6500) * shape
flick = bandpass(rng.standard_normal(len(x)), 2500, 9000) * np.exp(-((x - 0.2) / 0.015) ** 2) * 0.8
save('page', tail_fade(rust + flick), 0.45)

# book: a warm, slow chord when a month becomes a book (C5 E5 G5 C6, staggered)
ch = place(2.2, [(0, bell(note(72), 2.0, 0.9)), (0.06, bell(note(76), 2.0, 0.85)), (0.12, bell(note(79), 2.0, 0.8)), (0.2, bell(note(84), 1.9, 0.7))])
save('book', tail_fade(lowpass(ch, 7000)), 0.6)

# soft: a gentle "not quite" for errors (two low muted notes falling, never harsh)
m = ((1, 1.0), (4.0, 0.08))
save('soft', tail_fade(lowpass(place(0.42, [(0, bell(note(69), 0.3, 0.12, m)), (0.1, bell(note(65), 0.32, 0.14, m))]), 2500)), 0.5)


# ---------- ambient loops (20 s, seamless: the end is crossfaded into the start) ----------
def loop(y, xf=2.0):
    n = int(SR * xf)
    head, body = y[:n], y[n:]
    ramp = np.linspace(0, 1, n)
    body[-n:] = body[-n:] * (1 - ramp) + head * ramp
    return body


L = 22.0
N = int(SR * L)

# wind: brown noise, low-passed, with slow gusts
brown = np.cumsum(rng.standard_normal(N))
brown = brown - lowpass(brown, 0.5, 1)
w = lowpass(brown, 700)
gust = 0.55 + 0.45 * np.sin(2 * np.pi * t(L) / 7.3) * np.sin(2 * np.pi * t(L) / 3.1 + 1)
save('wind', loop(w * gust), 0.35)

# rain: soft hiss plus scattered droplets
hiss = bandpass(rng.standard_normal(N), 400, 7000) * 0.6
drops = np.zeros(N)
for _ in range(1400):
    i = rng.integers(0, N - 2000)
    f = rng.uniform(1800, 4200)
    d = np.sin(2 * np.pi * f * t(0.03)) * env(int(SR * 0.03), 0.0005, 0.004)
    drops[i:i + len(d)] += d * rng.uniform(0.1, 0.5)
save('rain', loop(lowpass(hiss + drops, 6000)), 0.3)

# crickets: gentle chirp trains over a quiet night bed
night = lowpass(np.cumsum(rng.standard_normal(N)) * 0.002, 300)
cr = np.zeros(N)
pos = 0.0
while pos < L - 1:
    f = rng.uniform(4300, 4700)
    for k in range(rng.integers(3, 6)):
        start = pos + k * 0.06
        x = t(0.035)
        c = np.sin(2 * np.pi * f * x) * np.sin(np.pi * x / 0.035) ** 2
        i = int(start * SR)
        cr[i:i + len(c)] += c * rng.uniform(0.15, 0.35)
    pos += rng.uniform(0.7, 1.6)
save('crickets', loop(cr + night * 0.5), 0.25)
print('ok')
