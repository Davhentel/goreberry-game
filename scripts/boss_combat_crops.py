"""Rebuild combat-only extras from the numbered portrait sheet; journal art untouched."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
# Card boxes in the same proof coordinates as scripts/slice_assets.py.
# The canvas counterpart is combatCrop in src/graphics/BossMasks.ts.
BOXES = {
    13: (170, 39, 239, 112), # crown extends above the card
    14: (242, 39, 317, 114), # hat, minigun and both boots
    16: (14, 132, 83, 205), # scales along the top edge
}

def main():
    dest = ROOT / 'public/assets/bosses'
    with Image.open(ROOT / 'docs/art-bible/fobossok_2.jpg') as source:
        img = source.convert('RGB')
        for id, box in BOXES.items():
            tile = img.crop(tuple(round(p * img.width / 408) for p in box))
            tile.thumbnail((340, 340), Image.Resampling.LANCZOS)
            tile.save(dest / f'{id}_combat.png', optimize=True)

if __name__ == '__main__':
    main()
