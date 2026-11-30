"""Slice and register generated crystal art; no illustration is drawn by this script.

Unconnected assets stay full-size under convert-webp.py's out-of-build policy.
After hookup, add the suggested profiles in README.md and run the converter.
"""
from pathlib import Path
from io import BytesIO
import hashlib
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SOURCE = Path(__file__).with_name('generated.png')
ORIGINALS = ROOT / 'art/originals/power-crystal'
RUNTIME = ROOT / 'src/assets/images/power-crystal'
ORIGINALS.mkdir(parents=True, exist_ok=True)
RUNTIME.mkdir(parents=True, exist_ok=True)
sheet = Image.open(SOURCE).convert('RGBA')
assert sheet.size == (1536, 1024)

# Register each ring at the same geometric center; preserve the source's phase changes.
aura = Image.new('RGBA', (1024, 256))
for index, (cx, cy) in enumerate([(269, 256), (768, 256), (1268, 256), (269, 768)]):
    frame = sheet.crop((cx - 256, cy - 256, cx + 256, cy + 256))
    aura.paste(frame.resize((256, 256), Image.Resampling.LANCZOS), (index * 256, 0))
aura.save(ORIGINALS / 'aura-loop.png')
sheet.crop((568, 568, 968, 968)).resize((128, 128), Image.Resampling.LANCZOS).save(ORIGINALS / 'crystal.png')
sheet.crop((1036, 520, 1500, 984)).resize((256, 256), Image.Resampling.LANCZOS).save(ORIGINALS / 'hud-icon.png')

baseline_path = ROOT / 'docs/webp-fullsize-baseline.json'
baseline = json.loads(baseline_path.read_text())
baseline['files'] = [r for r in baseline['files'] if not r['source'].startswith('art/originals/power-crystal/')]
for source in sorted(ORIGINALS.glob('*.png')):
    im = Image.open(source).convert('RGBA')
    buffer = BytesIO()
    im.save(buffer, format='WEBP', lossless=True, quality=100, method=6, exact=True)
    encoded = buffer.getvalue()
    runtime = RUNTIME / (source.stem + '.webp')
    runtime.write_bytes(encoded)
    baseline['files'].append(dict(
        source=source.relative_to(ROOT).as_posix(), runtime=runtime.relative_to(ROOT).as_posix(),
        width=im.width, height=im.height, originalBytes=source.stat().st_size, webpBytes=len(encoded),
        sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
        webpSha256=hashlib.sha256(encoded).hexdigest(),
    ))
baseline['fileCount'] = len(baseline['files'])
for key in ['originalBytes', 'webpBytes']:
    baseline[key] = sum(r[key] for r in baseline['files'])
baseline['savedBytes'] = baseline['originalBytes'] - baseline['webpBytes']
baseline['reductionPercent'] = round(100 * (1 - baseline['webpBytes'] / baseline['originalBytes']), 2)
baseline_path.write_text(json.dumps(baseline, ensure_ascii=False, indent=2) + '\n')
