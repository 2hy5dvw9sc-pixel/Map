"""Writes voice/<style>-start.bin and .json: the phrases needed in the first minute, so they can load in a moment while the full voice is still coming.
No recording is done here, they are copied from the full file. Run after make_voice.py."""
import json, pathlib, re, hashlib
ROOT = pathlib.Path(__file__).resolve().parent.parent; D = json.loads((ROOT / "tools/voice-lines.json").read_text())
FIRST = re.compile(r"^(Starting Nagivator|Known hotspot|Take extra care|Voice warnings on|Watch for:|Also,|No weather|-?\d+ degrees?\.|It is about|wet roads|heavy rain|it is dark|it will be dark|children may|low sun|Snow|Fog|Ice risk|Strong wind|Heavy rain|Wet road|Brake gently|Slow right|Use dipped|Hold the wheel|Give bikes|Slow down|Leave at least|strong wind|Severe flood warnings|Flood warnings|Never drive|30 limit ahead|20 limit ahead|Sharp|Ease off|School|Watch for children|Speed camera|Check your speed|Limit [23]0|Camera watch starting|It can miss)")
for s in D["styles"]:
    if not (ROOT / f"voice/{s}.json").exists(): continue
    j = json.loads((ROOT / f"voice/{s}.json").read_text()); b = (ROOT / f"voice/{s}.bin").read_bytes(); c, out = {}, b""
    for l in [l for l in D["all"] if FIRST.search(l["text"])] + D["own"][s]:
        a, n = j["c"][l["id"]]; c[l["id"]] = [len(out), n]; out += b[a:a + n]
    (ROOT / f"voice/{s}-start.bin").write_bytes(out); (ROOT / f"voice/{s}-start.json").write_text(json.dumps({"v": hashlib.md5(out).hexdigest()[:8], "c": c}, separators=(",", ":")) + "\n"); print(s, len(c), round(len(out) / 1e6, 2), "MB")
