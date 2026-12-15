"""The reminder notification's own sound and bell icon, made from scratch (no samples, no fonts).

Usage: python scripts/notify_assets.py
Writes assets/notify/ld_chime.wav (a soft three-note music-box bell, about 2 s)
and assets/notify/bell.png (Android's small notification icon: white bell on transparent).
"""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
from PIL import Image, ImageDraw

SR = 44100
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'assets', 'notify')
os.makedirs(out, exist_ok=True)


def bell(freq, sec, decay, partials=((1, 1.0), (2.76, 0.22), (5.4, 0.07), (8.93, 0.02))):
    """Music-box tone: a few inharmonic partials; the high ones fade first."""
    x = np.arange(int(SR * sec)) / SR
    y = np.zeros_like(x)
    for ratio, amp in partials:
        y += amp * np.sin(2 * np.pi * freq * ratio * x) * np.exp(-x / (decay / (1 + ratio * 0.6)))
    return y * np.clip(x / 0.004, 0, 1)


# G5 – B5 – D6: a rising, open chord, gentle enough for a journal.
total = np.zeros(int(SR * 2.3))
for start, freq, amp in ((0.0, 783.99, 0.8), (0.16, 987.77, 0.65), (0.34, 1174.66, 0.75)):
    tone = bell(freq, 1.9, 0.75) * amp
    i = int(start * SR)
    total[i:i + len(tone)] += tone[: len(total) - i]
total = sosfilt(butter(2, 6500, 'low', fs=SR, output='sos'), total)
fade = np.ones_like(total)
fade[-int(SR * 0.3):] = np.linspace(1, 0, int(SR * 0.3))
total *= fade
total = total / np.max(np.abs(total)) * 0.6
wavfile.write(os.path.join(out, 'ld_chime.wav'), SR, (total * 32767).astype(np.int16))

# Bell icon: drawn at 8x, then reduced, so the edges are smooth. 96 px = xxxhdpi small icon.
S = 96 * 8
img = Image.new('L', (S, S), 0)
d = ImageDraw.Draw(img)
u = S / 24  # draw on a 24-unit grid, like icon fonts
cx = 12 * u
# Dome and flared body.
d.ellipse([cx - 6 * u, 3.2 * u, cx + 6 * u, 15.2 * u], fill=255)
d.polygon([(cx - 6 * u, 9.2 * u), (cx + 6 * u, 9.2 * u), (cx + 8.2 * u, 17 * u), (cx - 8.2 * u, 17 * u)], fill=255)
# Rim.
d.rounded_rectangle([cx - 9 * u, 16.2 * u, cx + 9 * u, 18.4 * u], radius=1.1 * u, fill=255)
# Clapper.
d.ellipse([cx - 2.1 * u, 18.6 * u, cx + 2.1 * u, 22.4 * u], fill=255)
# Little loop on top.
d.ellipse([cx - 1.4 * u, 1.4 * u, cx + 1.4 * u, 4.2 * u], fill=255)
mask = img.resize((96, 96), Image.LANCZOS)
icon = Image.new('RGBA', (96, 96), (255, 255, 255, 0))
icon.putalpha(mask)
icon.save(os.path.join(out, 'bell.png'))
print('wrote', os.listdir(out))
