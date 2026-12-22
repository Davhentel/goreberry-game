"""Rebuild the PNG atlas from the 24 original JPEG illustrations."""

import argparse
import json
from pathlib import Path
from shutil import copyfile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage

from asset_webp import write_asset_webp
from boss_combat_crops import main as write_boss_combat_crops
from boss_silhouettes import write_boss_silhouettes
from e4_combat_art import combat_heroes, produce_boss_cutouts, repair_enemy_sprite
from menu_webp import write_menu_webp
from menu_ui_e4 import write_ui_icons
from menu_art_e4 import clean_title, clean_berry, repair_camp

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "docs/art-bible"
OUT = ROOT / "public/assets"


def sheet(name):
    with Image.open(ART / f"{name}.jpg") as source:
        return source.convert("RGB")


def cut(source, width, box):
    return source.crop(tuple(round(x * source.width / width) for x in box))


def key(image):
    # The paper has a cool gray gradient, grid lines and JPEG noise. Only
    # remove neutral areas connected to the outside, preserving white eyes.
    rgb = np.asarray(image).astype(np.int16)
    lo = rgb.min(axis=2)
    spread = rgb.max(axis=2) - lo
    paper = (lo > 159) & (spread < 36)
    border = np.zeros_like(paper)
    border[[0, -1], :] = border[:, [0, -1]] = True
    outside = ndimage.binary_propagation(border & paper, mask=paper)
    labels, _ = ndimage.label(~outside)
    sizes = np.bincount(labels.ravel())
    ink = (~outside) & (sizes[labels] > 44)
    # A subpixel soft edge after contracting the light matte.
    mask = Image.fromarray(ink.astype(np.uint8) * 255)
    alpha = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.85))
    image.putalpha(alpha)
    return image.crop(alpha.getbbox())


def save(image, folder, name, size):
    image.thumbnail((size, size), Image.Resampling.LANCZOS)
    image.save(OUT / folder / f"{name}.png")


def actors():
    # Coordinates on 680px wide proofs, excluding the nameplates and headers.
    for index, (xs, rows) in enumerate(
        [
            ([115, 231, 363, 494, 644], [(72, 170), (174, 268), (271, 369)]),
            ([124, 249, 364, 490, 651], [(76, 176), (179, 273), (275, 369)]),
            ([124, 232, 352, 483, 637], [(71, 175), (177, 272), (274, 371)]),
        ]
    ):
        source = sheet(f"karakterek_{index + 1}")
        for row, (top, bottom) in enumerate(rows):
            for col, view in enumerate(("front", "side", "back", "action")):
                tile = cut(source, 680, (xs[col], top, xs[col + 1], bottom))
                save(key(tile), "characters", f"{index * 3 + row + 1}-{view}", 384)

    for index, (xs, rows) in enumerate(
        [
            ([43, 178, 341, 496, 644], [(60, 126), (144, 204), (222, 283), (300, 361)]),
            ([55, 193, 340, 487, 633], [(58, 119), (137, 199), (217, 280), (298, 360)]),
        ]
    ):
        source = sheet(f"ellensegek_{index + 1}")
        for row, (top, bottom) in enumerate(rows):
            for col in range(4):
                x = (xs[col] + xs[col + 1]) / 2
                y = 62 if index == 1 and row == 0 and col == 1 else top
                number = index * 16 + row * 4 + col + 1
                # The two crowns/tall silhouettes touch the original crop.
                # Widen only these tiles, without moving any atlas ID.
                if number in (20, 21):
                    tile = cut(source, 680, (x - 60, y - 0.5, x + 60, bottom + 0.5))
                    image = repair_enemy_sprite(number, key(tile))
                    image.save(OUT / "enemies" / f"{number}.png", optimize=True)
                else:
                    # The nurse's white cap begins above the old y=62 cut.
                    tile = cut(source, 680, (x - 58, 57.5, x + 58, bottom)) if number == 18 else cut(source, 680, (x - 56, y, x + 56, bottom))
                    image = key(tile)
                    if number in (18, 31):
                        image.thumbnail((240, 240), Image.Resampling.LANCZOS)
                        image = repair_enemy_sprite(number, image)
                        image.save(OUT / "enemies" / f"{number}.png", optimize=True)
                    else:
                        save(image, "enemies", number, 240)
    combat_heroes()


def grid(source, folder, start, xs, ys, width, height):
    for row, y in enumerate(ys):
        for col, x in enumerate(xs):
            tile = cut(source, 408, (x, y, x + width, y + height))
            save(
                tile,
                folder,
                start + row * len(xs) + col,
                512 if folder == "biomes" else 320,
            )


# Masks are reviewable contour data, not generated model weights. The vector
# lattice follows the original tile dimensions: 0 and 1024 are the outer edges.
GEAR_MASKS = Path(__file__).with_name("gear_masks.json")


def gear_icon(tile, contours):
    """Create a centered subject cutout with ~10% padding along its long axis."""
    mask = Image.new("L", tile.size)
    draw = ImageDraw.Draw(mask)
    for fill, *coords in contours:
        points = [
            (round(x * (tile.width - 1) / 1024), round(y * (tile.height - 1) / 1024))
            for x, y in zip(coords[::2], coords[1::2])
        ]
        draw.polygon(points, fill=fill * 255)
    # Feather only the subpixel edge; keep enclosed holes transparent and
    # retain linework at the boundary instead of eroding the original drawing.
    box = mask.getbbox()
    if not box:
        raise ValueError("Üres tárgyrajzmaszk")
    rgba = tile.convert("RGBA")
    rgba.putalpha(mask.filter(ImageFilter.GaussianBlur(0.7)))
    x0, y0, x1, y1 = box
    art = rgba.crop((x0 - 2, y0 - 2, x1 + 2, y1 + 2))
    scale = 154 / max(art.size)
    art = art.resize(
        tuple(max(1, round(n * scale)) for n in art.size), Image.Resampling.LANCZOS
    )
    icon = Image.new("RGBA", (192, 192))
    icon.paste(art, ((192 - art.width) // 2, (192 - art.height) // 2))
    return icon


def gear_grid(source, folder, start, layout, masks):
    xs, ys, width, height = layout
    for row, y in enumerate(ys):
        for col, x in enumerate(xs):
            number = start + row * len(xs) + col
            tile = cut(source, 408, (x, y, x + width, y + height))
            try:
                if folder == "weapons" and number == 30:
                    from ice_crossbow import icy_crossbow

                    icon = icy_crossbow(tile, masks[str(number)])
                else:
                    icon = gear_icon(tile, masks[str(number)])
            except (KeyError, ValueError) as error:
                raise ValueError(f"Érvénytelen tárgyrajzmaszk: {folder}/{number}") from error
            icon.save(OUT / folder / f"{number}.png", optimize=True)


def cards():
    grid(sheet("palyak_1_10"), "biomes", 1, [12, 92, 172, 251, 331], [44, 139], 65, 65)
    grid(
        sheet("palyak_11_20"), "biomes", 11, [17, 95, 173, 250, 328], [55, 142], 63, 63
    )
    for i in range(2):
        grid(
            sheet(f"fobossok_{i + 1}"),
            "bosses",
            1 + i * 10,
            [14, 92, 170, 248, 326],
            [45, 136] if not i else [42, 135],
            69,
            70,
        )
    write_boss_silhouettes(OUT / "bosses")
    write_boss_combat_crops()
    produce_boss_cutouts()


def gear():
    masks = json.loads(GEAR_MASKS.read_text(encoding="utf-8"))
    # The spacing and number of columns change between volumes.
    weapons = [
        ([30, 119, 208, 297], [44, 104, 163], 81, 56),
        ([28, 120, 212, 304], [37, 101, 165], 75, 57),
        ([31, 119, 207, 295], [38, 84, 131, 177], 82, 43),
        ([31, 119, 207, 295], [38, 84, 131, 177], 82, 43),
        ([28, 118, 208, 298], [43, 88, 133, 178], 82, 39),
        ([49, 128, 207, 286], [32, 80, 128, 176], 73, 44),
        ([29, 118, 207, 296], [32, 80, 128, 176], 83, 44),
    ]
    armors = [
        ([15, 79, 143, 207, 271, 335], [53, 148], 58, 59),
        ([24, 85, 146, 207, 268, 329], [46, 137], 55, 71),
        ([24, 117, 209, 301], [33, 81, 129, 177], 83, 43),
        ([22, 115, 208, 302], [36, 83, 130, 177], 84, 43),
        ([55, 134, 213, 292], [34, 82, 130, 178], 60, 45),
        ([22, 115, 207, 300], [34, 81, 128, 175], 86, 43),
        ([15, 112, 208, 305], [35, 82, 129, 176], 88, 42),
    ]
    for name, folder, layouts in (
        ("fegyverek", "weapons", weapons),
        ("felszerelesek", "armors", armors),
    ):
        start = 1
        for i, layout in enumerate(layouts):
            gear_grid(sheet(f"{name}_{i + 1}"), folder, start, layout, masks[folder])
            start += len(layout[0]) * len(layout[1])
        assert start == 105


def menu():
    copyfile(ART / "fomenu.jpg", OUT / "ui/fomenu.jpg")
    source = sheet("fomenu")

    def sprite(name, points, *, parts=(), holes=(), feather=1):
        mask = Image.new("L", source.size)
        draw = ImageDraw.Draw(mask)
        for outline in (points, *parts):
            draw.polygon([(round(x * 2), round(y * 2)) for x, y in outline], fill=255)
        for outline in holes:
            draw.polygon([(round(x * 2), round(y * 2)) for x, y in outline], fill=0)
        tile = source.copy()
        tile.putalpha(mask.filter(ImageFilter.GaussianBlur(feather)))
        save(tile.crop(mask.getbbox()), "ui", name, 950)

    sprite(
        "title",
        [
            (455, 194),
            (454, 177),
            (468, 165),
            (477, 164),
            (456, 114),
            (458, 97),
            (472, 90),
            (489, 84),
            (498, 76),
            (505, 69),
            (516, 64),
            (497, 63),
            (492, 56),
            (498, 53),
            (500, 43),
            (508, 41),
            (516, 44),
            (519, 54),
            (530, 66),
            (536, 61),
            (553, 48),
            (560, 47),
            (578, 64),
            (588, 72),
            (604, 66),
            (636, 62),
            (651, 65),
            (672, 61),
            (722, 61),
            (737, 68),
            (762, 68),
            (782, 68),
            (800, 68),
            (810, 68),
            (819, 55),
            (820, 45),
            (829, 40),
            (837, 45),
            (840, 52),
            (842, 60),
            (836, 69),
            (827, 67),
            (819, 78),
            (829, 89),
            (846, 86),
            (867, 68),
            (880, 65),
            (889, 78),
            (894, 91),
            (891, 99),
            (903, 112),
            (904, 125),
            (891, 164),
            (905, 171),
            (908, 192),
            (901, 198),
            (906, 201),
            (902, 210),
            (881, 204),
            (873, 195),
            (866, 209),
            (859, 199),
            (855, 212),
            (853, 226),
            (861, 246),
            (828, 236),
            (797, 226),
            (794, 213),
            (758, 205),
            (738, 207),
            (692, 203),
            (610, 205),
            (579, 210),
            (570, 218),
            (572, 242),
            (567, 249),
            (562, 247),
            (558, 225),
            (535, 228),
            (501, 245),
            (507, 227),
            (501, 212),
            (509, 202),
            (496, 207),
            (489, 192),
            (483, 197),
            (478, 207),
            (462, 210),
            (464, 199),
        ],
    )
    clean_title(OUT / "ui/title.png")
    sprite("berry", [(29, 32), (105, 32), (105, 106), (29, 106)])
    clean_berry(OUT / "ui/berry.png")
    write_ui_icons(source, OUT / "ui")

    # Rebuild the backdrop separately from the interactive HUD and hero.
    bg = cut(source, 1360, (0, 0, 1360, 664))
    for x, y, right in [(0, 119, 306), (912, 86, 1360)]:
        bg.paste(ImageOps.flip(bg.crop((x * 2, y * 2, right * 2, y * 4))), (x * 2, 0))

    def patch(points, color, blur):
        mask = Image.new("L", bg.size)
        ImageDraw.Draw(mask).polygon([(x * 2, y * 2) for x, y in points], fill=255)
        bg.paste(color, (0, 0, *bg.size), mask.filter(ImageFilter.GaussianBlur(blur)))

    patch(
        [
            (433, 17),
            (925, 17),
            (928, 218),
            (855, 264),
            (845, 435),
            (740, 470),
            (590, 470),
            (531, 250),
            (433, 227),
        ],
        "#39203f",
        21,
    )
    # Continue the stone dais under the moving character, without baked-in feet.
    patch([(577, 410), (815, 410), (780, 481), (578, 482)], "#39203f", 16)
    patch([(487, 532), (865, 532), (892, 693), (466, 693)], "#402034", 10)
    # Restore the missing masonry underneath the platform and animated hero.
    repair_camp(bg)
    floor = ImageDraw.Draw(bg)
    floor.ellipse((1112, 920, 1596, 1060), fill="#73364d", outline="#341725", width=4)
    floor.ellipse((1110, 919, 1590, 1046), fill="#c46a7a", outline="#612843", width=4)
    floor.ellipse((1150, 931, 1548, 1032), fill="#d98288")
    floor.ellipse((1190, 954, 1504, 1024), fill="#b4556e")
    floor.line([(1139, 1013), (1156, 991), (1179, 991), (1199, 979)], "#83344b", 4)
    floor.line([(1519, 1027), (1513, 1014), (1493, 1009)], "#83344b", 4)
    # Retain the skull pile in front of the dais.
    bg.paste(source.crop((982, 924, 1130, 1064)), (982, 924))
    bg.save(OUT / "ui/camp.jpg", quality=94)
    write_menu_webp(OUT / "ui")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    only = parser.add_mutually_exclusive_group()
    only.add_argument("--gear", action="store_true", help="Rebuild only the two gear packs")
    only.add_argument("--ui", action="store_true", help="Rebuild only the menu artwork")
    only.add_argument("--webp", action="store_true", help="Write E6 renditions from existing PNGs")
    args = parser.parse_args()
    if args.webp:
        write_asset_webp(OUT)
    elif args.gear:
        for name in ("weapons", "armors"):
            (OUT / name).mkdir(exist_ok=True, parents=True)
        gear()
    elif args.ui:
        (OUT / "ui").mkdir(exist_ok=True, parents=True)
        menu()
    else:
        for name in ("characters", "enemies", "bosses", "biomes", "weapons", "armors", "ui"):
            (OUT / name).mkdir(exist_ok=True, parents=True)
        actors()
        cards()
        gear()
        menu()
    if not args.webp and not args.ui:
        write_asset_webp(OUT)
    for folder in sorted(OUT.iterdir()):
        if (not args.gear and not args.ui
            or args.gear and folder.name in ("weapons", "armors")
            or args.ui and folder.name == "ui"):
            print(folder.name, len(list(folder.iterdir())))
