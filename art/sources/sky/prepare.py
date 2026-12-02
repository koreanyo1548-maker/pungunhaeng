"""Package the painted sky and cloud sheet; no illustration is drawn in code."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
ORIGINALS = ROOT / 'art/originals/perspective'
RUNTIME = ROOT / 'src/assets/images/perspective'
clouds = Image.open(Path(__file__).with_name('clouds-generated.png')).convert('RGBA')
clouds.resize((512, 256), Image.Resampling.LANCZOS).save(ORIGINALS / 'clouds.png')
p = ROOT / 'docs/webp-fullsize-baseline.json'
baseline = json.loads(p.read_text())
baseline['files'] = [r for r in baseline['files'] if not r['source'].startswith('art/originals/perspective/')]
for source in sorted(ORIGINALS.glob('*.png')):
    im = Image.open(source).convert('RGBA')
    buf = BytesIO()
    im.save(buf, format='WEBP', lossless=True, quality=100, method=6, exact=True)
    encoded = buf.getvalue(); runtime = RUNTIME / (source.stem + '.webp')
    runtime.write_bytes(encoded)
    baseline['files'].append(dict(source=source.relative_to(ROOT).as_posix(),runtime=runtime.relative_to(ROOT).as_posix(),width=im.width,height=im.height,originalBytes=source.stat().st_size,webpBytes=len(encoded),sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),webpSha256=hashlib.sha256(encoded).hexdigest()))
    print(source.name, im.size, len(encoded))
baseline['fileCount'] = len(baseline['files'])
for key in ['originalBytes','webpBytes']:
    baseline[key] = sum(r[key] for r in baseline['files'])
baseline['savedBytes'] = baseline['originalBytes'] - baseline['webpBytes']
baseline['reductionPercent'] = round(100 * (1 - baseline['webpBytes'] / baseline['originalBytes']), 2)
p.write_text(json.dumps(baseline, ensure_ascii=False, indent=2) + '\n')
p = ROOT / 'tools/mobile-image-profile.json'
profile = json.loads(p.read_text())
profile['images']['perspective/sky.webp'] = {'scale':.75,'grid':[1,1],'reason':'480×800 하늘 전장, 약 1.5배 해상도로 모바일 가독성과 용량 절충'}
profile['images']['perspective/clouds.webp'] = {'scale':1,'grid':[2,1],'reason':'가장자리 저농도 패럴랙스 구름 2종, 256px 셀'}
p.write_text(json.dumps(profile, ensure_ascii=False, indent=2) + '\n')
