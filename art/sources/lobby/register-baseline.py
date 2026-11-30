"""Register full-size measurements for the new generated lobby PNGs only."""
from pathlib import Path
from PIL import Image
from io import BytesIO
import hashlib
import json
root=Path(__file__).resolve().parents[3]
p=root/'docs/webp-fullsize-baseline.json'
data=json.loads(p.read_text())
data['files']=[r for r in data['files'] if not r['source'].startswith('art/originals/lobby/')]
for source in sorted((root/'art/originals/lobby').glob('*.png')):
    im=Image.open(source).convert('RGBA'); buf=BytesIO()
    im.save(buf,format='WEBP',lossless=True,quality=100,method=6,exact=True)
    raw=buf.getvalue()
    data['files'].append(dict(source=source.relative_to(root).as_posix(),runtime='src/assets/images/lobby/'+source.stem+'.webp',width=im.width,height=im.height,originalBytes=source.stat().st_size,webpBytes=len(raw),sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),webpSha256=hashlib.sha256(raw).hexdigest()))
data['files'].sort(key=lambda r:r['source'])
data['fileCount']=len(data['files'])
for k in ['originalBytes','webpBytes']:data[k]=sum(r[k] for r in data['files'])
data['savedBytes']=data['originalBytes']-data['webpBytes']
data['reductionPercent']=round(100*(1-data['webpBytes']/data['originalBytes']),2)
p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
