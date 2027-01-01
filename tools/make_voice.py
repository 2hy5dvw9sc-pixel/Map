"""Records every phrase for one style with Kokoro, a free AI voice (Apache 2.0). Run by GitHub Actions (.github/workflows/voice.yml).
Writes voice/<style>.bin, all clips end to end, and voice/<style>.json: {"v": version, "c": {id: [start, bytes]}}. Unchanged phrases are kept."""
import hashlib, json, pathlib, sys
import numpy as np
from voice_clean import clean, write
ROOT = pathlib.Path(__file__).resolve().parent.parent
style = sys.argv[1]; D = json.loads((ROOT / "tools/voice-lines.json").read_text())
voice, pace, pitch = D["styles"][style]; lines = D["all"] + D["own"][style]
out = ROOT / "voice"; out.mkdir(exist_ok=True); tmp = ROOT / "tmp.mp3"
old, pack = {}, b""
if (out / (style + ".json")).exists():
    old = json.loads((out / (style + ".json")).read_text()); pack = (out / (style + ".bin")).read_bytes()
made = old.get("k", {}); clips, keys, pipe, new = {}, {}, None, 0
for l in lines:
    i = l["id"]; speed = max(pace, 1.1) if l.get("fast") else pace
    key = hashlib.md5(json.dumps([l["text"], voice, speed, pitch]).encode()).hexdigest()[:8]; keys[i] = key
    if made.get(i) == key and i in old["c"]:
        a, n = old["c"][i]; clips[i] = pack[a:a + n]; continue
    if pipe is None:
        from kokoro import KPipeline
        pipe = KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M")
    a = np.concatenate([np.asarray(x[2]) for x in pipe(l["text"].replace("’", "'"), voice=voice, speed=speed / pitch)])
    loud = np.where(np.abs(a) > 0.01)[0]
    if not len(loud): sys.exit("silent clip: " + l["text"])
    a = a[max(0, loud[0] - 480): loud[-1] + 2400]
    if pitch != 1: a = np.interp(np.arange(0, len(a) - 1, pitch), np.arange(len(a)), a)
    n = 120; a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
    rms = np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2)); a = a * (0.14 / rms); a = a / max(1, np.abs(a).max() / 0.95)
    write(tmp, clean(a, l["text"])[0]); clips[i] = tmp.read_bytes(); new += 1
    if new % 100 == 0: print(style, new, flush=True)
tmp.unlink(missing_ok=True); c, at = {}, 0
for i, b in clips.items(): c[i] = [at, len(b)]; at += len(b)
data = b"".join(clips.values()); (out / (style + ".bin")).write_bytes(data)
(out / (style + ".json")).write_text(json.dumps({"v": hashlib.md5(data).hexdigest()[:8], "c": c, "k": keys}, separators=(",", ":")) + "\n")
print(style, len(clips), "clips,", new, "new,", round(at / 1e6, 1), "MB")
