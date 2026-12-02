"""Crop, align and package painted frames; does not draw animation or interpolate poses."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
SOURCE = Path(__file__).with_name('generated.png')
sheet = Image.open(SOURCE).convert('RGBA')
assert sheet.width == sheet.height and sheet.width % 2 == 0
cell_size = sheet.width // 2
scale = .36 * 640 / cell_size
atlas = Image.new('RGBA', (1024, 256))
frames = []
for i in range(4):
    x, y = (i % 2) * cell_size, (i // 2) * cell_size
    cell = sheet.crop((x, y, x + cell_size, y + cell_size))
    pixels = np.array(cell)
    labels, count = ndimage.label(pixels[:, :, 3] > 16)
    sizes = np.bincount(labels.ravel()); sizes[0] = 0
    body = labels == sizes.argmax()
    # Drop isolated generation specks, retaining antialiased pixels around the connected silhouette.
    keep = ndimage.binary_dilation(body, iterations=2)
    pixels[~keep] = 0
    cell = Image.fromarray(pixels)
    box = cell.getchannel('A').getbbox()
    assert box[0] > 0 and box[1] > 0 and box[2] < cell_size and box[3] < cell_size, box
    art = cell.crop(box)
    # One shared scale; never stretch narrower wing poses to fill the same width.
    art = art.resize((round(art.width * scale), round(art.height * scale)), Image.Resampling.LANCZOS)
    left = (256 - art.width) // 2
    atlas.paste(art, (i * 256 + left, 45))
    frames.append(dict(index=i, sourceBox=list(box), size=list(art.size), position=[left,45]))
source = ROOT / 'art/originals/elite/wing-loop.png'
runtime = ROOT / 'src/assets/images/elite/wing-loop.webp'
atlas.save(source)
buf = BytesIO()
atlas.save(buf, format='WEBP', lossless=True, quality=100, method=6, exact=True)
encoded = buf.getvalue(); runtime.write_bytes(encoded)
baseline_path = ROOT / 'docs/webp-fullsize-baseline.json'
baseline = json.loads(baseline_path.read_text())
key = source.relative_to(ROOT).as_posix()
baseline['files'] = [r for r in baseline['files'] if r['source'] != key]
baseline['files'].append(dict(source=key, runtime=runtime.relative_to(ROOT).as_posix(), width=atlas.width, height=atlas.height, originalBytes=source.stat().st_size, webpBytes=len(encoded), sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(), webpSha256=hashlib.sha256(encoded).hexdigest()))
baseline['fileCount'] = len(baseline['files'])
for key in ['originalBytes','webpBytes']:
    baseline[key] = sum(r[key] for r in baseline['files'])
baseline['savedBytes'] = baseline['originalBytes'] - baseline['webpBytes']
baseline['reductionPercent'] = round(100 * (1 - baseline['webpBytes']/baseline['originalBytes']),2)
baseline_path.write_text(json.dumps(baseline, ensure_ascii=False, indent=2)+'\n')
Path(__file__).with_name('frames.json').write_text(json.dumps(frames,indent=2)+'\n')
print(frames, 'webpBytes', len(encoded))
