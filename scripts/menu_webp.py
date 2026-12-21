"""Derive responsive WebP art from the original, retained menu fallbacks."""
from pathlib import Path

from PIL import Image


def write_menu_webp(ui: Path) -> None:
    for original, stem, variants in (
        ('camp.jpg', 'camp', ((1360, 86), (2048, 88))),
        ('title.png', 'title', ((480, 91), (760, 91))),
    ):
        with Image.open(ui / original) as source:
            for width, quality in variants:
                scaled = source.resize((width, round(source.height * width / source.width)), Image.Resampling.LANCZOS)
                scaled.save(ui / f'{stem}-{width}.webp', format='WEBP', quality=quality,
                            method=6, alpha_quality=100, exact=True)


if __name__ == '__main__':
    write_menu_webp(Path(__file__).resolve().parents[1] / 'public/assets/ui')
