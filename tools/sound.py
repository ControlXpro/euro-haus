"""Cuts the SVJ exhaust recording into the sound pack the site plays.
   ffmpeg -i assets-src/svj-exhaust.flac x.wav;  python -I tools/sound.py x.wav <track.npz> out.wav src/svj-sound.json
   Times are seconds in the original video; the flac starts at 118 s. track.npz holds the firing frequency of the pull."""
import sys, json, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, filtfilt, firwin, resample_poly
sr, x = wavfile.read(sys.argv[1]); x = x.astype(np.float64) / (32768 if x.dtype == np.int16 else 2**31); T0 = 118; assert sr == 48000
hp = lambda y, f: sosfiltfilt(butter(2, f, 'hp', fs=sr, output='sos'), y)
cut = lambda a, b: x[int((a-T0)*sr):int((b-T0)*sr)].copy()
def level(y, win, to=.16): # even out the camera getting closer or further away
    n = int(win*sr); w = np.hanning(n); w /= w.sum(); r = np.sqrt(np.convolve(np.pad(y**2, n, 'reflect'), w, 'same')[n:-n]) + 1e-4; return y * to / r
def fade(y, a, b): n, m = int(a*sr), int(b*sr); y[:n] *= np.linspace(0, 1, n)**2; y[-m:] *= np.linspace(1, 0, m)**2; return y
# the pull: refine the tracked firing frequency with the phase of the sound itself
A, B = 147.0, 151.22; q = np.load(sys.argv[2]); raw = hp(cut(A, B), 30); t = np.arange(len(raw))/sr; F = np.interp(A+t, q['t'], q['f']); F[A+t < 148.05] = np.minimum(F[A+t < 148.05], 95)
for it in range(3):
    ph = 2*np.pi*np.cumsum(F)/sr; z = raw*np.exp(-1j*ph); k = firwin(4801 if it else 2401, 11 if it else 18, fs=sr); z = np.convolve(np.pad(z, len(k)//2, 'edge'), k, 'valid'); d = np.unwrap(np.angle(z)); g = np.gradient(d)*sr/2/np.pi; n = 2401; g = np.convolve(np.pad(g, n//2, 'edge'), np.hanning(n)/np.hanning(n).sum(), 'valid'); F = F + np.clip(g, -12, 12)
ph = np.cumsum(F)/sr + 0; z = raw*np.exp(-2j*np.pi*ph); k = firwin(2401, 14, fs=sr); d = np.unwrap(np.angle(np.convolve(np.pad(z, 1200, 'edge'), k, 'valid')))/2/np.pi; phi = ph + d
C = (phi - phi[0])/4; marks = np.interp(np.arange(1, int(C[-1])), C, t)
for h in (.25, .5, .75, 1, 1.5): # how steady is each harmonic against the marks? 1 = perfectly locked
    zz = raw*np.exp(-2j*np.pi*phi*h); k = firwin(2401, 14, fs=sr); w = np.convolve(np.pad(zz, 1200, 'edge'), k, 'valid')[::600]; w /= np.abs(w)+1e-9; print('order', h, 'lock', ' '.join(f'{abs(w[i:i+34].mean()):.2f}' for i in range(0, len(w)-20, 34)))
pull = level(raw, .12); fr = np.gradient(marks); fr = 4/np.convolve(np.pad(fr, 6, 'edge'), np.ones(13)/13, 'valid')
idle = level(hp(cut(130.3, 133.85), 30), .5, .13)
falls = [fade(hp(cut(a, b), 30), .006, .25) for a, b in ((125.93, 126.98), (143.66, 144.66))]; falls = [y*.62/np.abs(y).max() for y in falls]
pops = []
for a in (145.180, 158.314, 152.650, 164.446, 135.531): y = fade(hp(cut(a-.014, a+.15), 320), .004, .09); pops.append(y*.8/np.abs(y).max())
out, meta, gap = [np.zeros(int(.02*sr)), np.array([.9]), np.zeros(int(.1*sr)-1)], {'sync': .02}, np.zeros(int(.06*sr)); at = lambda: sum(map(len, out))/sr
def add(y): a = at(); out.append(np.clip(y, -.97, .97)); out.append(gap); return [round(a, 4), round(len(y)/sr, 4)]
meta['idle'] = add(idle); meta['pull'] = add(pull); meta['marks'] = [round(float(m)*1e4) for m in marks]; meta['hz'] = [round(float(f), 1) for f in fr]; meta['falls'] = [add(y) for y in falls]; meta['pops'] = [add(y) for y in pops]
y = np.concatenate(out); wavfile.write(sys.argv[3], sr, (y*32767).astype(np.int16)); json.dump(meta, open(sys.argv[4], 'w'), separators=(',', ':'))
print('length', round(len(y)/sr, 2), 'marks', len(marks), 'firing Hz', fr[0].round(1), '…', fr[-1].round(1), 'min step', np.diff(fr).min().round(2)); print('peak idle', np.abs(idle).max().round(2), 'pull', np.abs(pull).max().round(2))
