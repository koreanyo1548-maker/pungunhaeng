"""Slice generated UI assets; artwork is authored by image_gen, not drawn here."""
from pathlib import Path
from PIL import Image
import json
root = Path(__file__).resolve().parents[3]
sheet = Image.open(Path(__file__).with_name('ui-sheet.png')).convert('RGBA')
# Isolated source regions, inclusive of the complete gold outlines and antialiasing.
regions = {
    'launch': (42, 45, 1493, 246),
    'stage': (42, 292, 1493, 470),
    'menu': (42, 502, 747, 655),
    'coin': (66, 696, 351, 986),
    'character': (436, 696, 721, 986),
    'summon': (797, 696, 1095, 986),
    'settings': (1181, 696, 1477, 992),
}
for name, box in regions.items():
    sheet.crop(box).save(root / 'art/originals/lobby' / (name + '.png'))
Path(__file__).with_name('regions.json').write_text(json.dumps(regions, indent=2)+'\n')
