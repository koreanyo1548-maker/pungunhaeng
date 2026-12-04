"""Package generated parallax scenery; only crop, pad and feather atlas edges."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
source = Image.open(Path(__file__).with_name('scenery-generated.png')).convert('RGBA')
sheet = Image.new('RGBA', (1536, 1024))
for row in range(2):
    for col in range(3):
        cell = source.crop((col * 512, row * 512, (col + 1) * 512, (row + 1) * 512))
        # Feather mist at cut edges before padding to prevent rectangular seams.
        alpha = cell.getchannel('A')
        pixels = alpha.load()
        for y in range(512):
            for x in range(512):
                edge = min(x, y, 511 - x, 511 - y)
                k = min(1, edge / 40)
                pixels[x, y] = round(pixels[x, y] * k * k * (3 - 2 * k))
        cell.putalpha(alpha)
        cell = cell.resize((480, 480), Image.Resampling.LANCZOS)
        sheet.paste(cell, (col * 512 + 16, row * 512 + 16))
sheet.save(ROOT / 'art/originals/perspective/scenery.png')

# Register full-size originals; runtime sizes are produced by convert-webp.py.
p = ROOT / 'docs/webp-fullsize-baseline.json'
baseline = json.loads(p.read_text())
for name in ['sky', 'scenery']:
    original = ROOT / f'art/originals/perspective/{name}.png'
    runtime = ROOT / f'src/assets/images/perspective/{name}.webp'
    im = Image.open(original).convert('RGBA')
    buf = BytesIO()
    im.save(buf, format='WEBP', lossless=True, quality=100, method=6, exact=True)
    encoded = buf.getvalue()
    runtime.write_bytes(encoded)
    key = original.relative_to(ROOT).as_posix()
    entry = dict(source=key, runtime=runtime.relative_to(ROOT).as_posix(),
        width=im.width, height=im.height, originalBytes=original.stat().st_size,
        webpBytes=len(encoded), sourceSha256=hashlib.sha256(original.read_bytes()).hexdigest(),
        webpSha256=hashlib.sha256(encoded).hexdigest())
    index = next((i for i, r in enumerate(baseline['files']) if r['source'] == key), None)
    if index is None:
        baseline['files'].append(entry)
    else:
        baseline['files'][index] = entry
baseline['fileCount'] = len(baseline['files'])
for key in ['originalBytes', 'webpBytes']:
    baseline[key] = sum(r[key] for r in baseline['files'])
baseline['savedBytes'] = baseline['originalBytes'] - baseline['webpBytes']
baseline['reductionPercent'] = round(100 * (1 - baseline['webpBytes'] / baseline['originalBytes']), 2)
p.write_text(json.dumps(baseline, ensure_ascii=False, indent=2) + '\n')
p = ROOT / 'tools/mobile-image-profile.json'
profile = json.loads(p.read_text())
if 'perspective/clouds.webp' in profile['images']:
    profile['inactive']['perspective/clouds.webp'] = profile['images'].pop('perspective/clouds.webp')
profile['images']['perspective/scenery.webp'] = dict(scale=.75, grid=[3, 2],
    reason='원근 배경 성·유적·구름 6종. 384px 셀, 양옆의 확대 스크롤 대응')
p.write_text(json.dumps(profile, ensure_ascii=False, indent=2) + '\n')
