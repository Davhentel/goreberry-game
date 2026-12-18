"""Rebuild the PNG atlas from the 24 original JPEG illustrations."""

from pathlib import Path
from shutil import copyfile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage

from boss_silhouettes import write_boss_silhouettes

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
                tile = cut(source, 680, (x - 56, y, x + 56, bottom))
                save(key(tile), "enemies", index * 16 + row * 4 + col + 1, 240)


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


def gear_icon(tile, source_width, insets):
    """Keep the text-free art window and center it without stretching.

    Insets are measured in the same 408px-wide reference coordinates as the
    grid, not output pixels. Different sheets use different card templates.
    """
    left, top, right, bottom = (round(value * source_width / 408) for value in insets)
    art = tile.crop((left, top, tile.width - right, tile.height - bottom)).convert("RGBA")
    art.thumbnail((184, 184), Image.Resampling.LANCZOS)
    mask = Image.new("L", art.size)
    radius = max(3, round(min(art.size) * 0.075))
    ImageDraw.Draw(mask).rounded_rectangle(
        (1, 1, art.width - 2, art.height - 2), radius=radius, fill=255
    )
    art.putalpha(mask.filter(ImageFilter.GaussianBlur(0.65)))
    icon = Image.new("RGBA", (192, 192))
    icon.paste(art, ((192 - art.width) // 2, (192 - art.height) // 2))
    return icon


# Art window insets (left, top, right, bottom) per original sheet.
# The first two armor sheets put stars below the art; all later sheets
# put them above/alongside it. The asset numbers stay in sheet order.
GEAR_INSETS = {
    "weapons": [(7, 13, 7, 9), (6, 14, 6, 9), (5, 10, 5, 8),
                (5, 10, 5, 8), (4, 7, 4, 7), (5, 11, 5, 7), (6, 12, 6, 8)],
    "armors": [(7, 6, 7, 9), (6, 5, 6, 8), (5, 11, 5, 8),
               (5, 11, 5, 8), (5, 11, 5, 8), (5, 11, 5, 8), (6, 11, 6, 7)],
}


def gear_grid(source, folder, start, layout, insets):
    xs, ys, width, height = layout
    for row, y in enumerate(ys):
        for col, x in enumerate(xs):
            number = start + row * len(xs) + col
            tile = cut(source, 408, (x, y, x + width, y + height))
            bounds = insets
            if folder == "armors" and number >= 25:
                # The last five equipment sheets use wide horizontal cards,
                # but the wearable is centered, with empty gutters on both sides.
                # Reserve extra width for the winged halo and spaced shoe pairs.
                if width <= 64:
                    gutter = 2
                elif number in (41, 48, 51, 52, 53, 54, 55, 56, 89, 93, 97, 98, 99, 100, 101, 102):
                    gutter = 8
                else:
                    gutter = 12
                left, top, right, bottom = insets
                bounds = (left + gutter, top, right + gutter, bottom)
            gear_icon(tile, source.width, bounds).save(
                OUT / folder / f"{number}.png", optimize=True
            )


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
            gear_grid(sheet(f"{name}_{i + 1}"), folder, start, layout, GEAR_INSETS[folder][i])
            start += len(layout[0]) * len(layout[1])
        assert start == 105


def menu():
    copyfile(ART / "fomenu.jpg", OUT / "ui/fomenu.jpg")
    source = sheet("fomenu")

    def sprite(name, points):
        mask = Image.new("L", source.size)
        ImageDraw.Draw(mask).polygon([(x * 2, y * 2) for x, y in points], fill=255)
        tile = source.copy()
        tile.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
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
    sprite("tooth", [(931, 34), (964, 34), (965, 52), (961, 69), (936, 69)])
    sprite(
        "gem", [(1061, 44), (1071, 33), (1093, 33), (1101, 44), (1084, 76), (1076, 76)]
    )
    sprite("shard", [(1160, 57), (1177, 29), (1195, 32), (1188, 62), (1164, 70)])
    sprite("berry", [(29, 32), (105, 32), (105, 106), (29, 106)])
    icons = [
        [
            (244, 687),
            (259, 688),
            (273, 700),
            (284, 686),
            (300, 689),
            (286, 717),
            (302, 735),
            (290, 746),
            (271, 728),
            (254, 744),
            (241, 731),
            (256, 715),
        ],
        [
            (355, 688),
            (371, 696),
            (386, 696),
            (403, 688),
            (405, 709),
            (396, 733),
            (378, 740),
            (356, 729),
        ],
        [(451, 734), (463, 697), (478, 688), (512, 688), (525, 729), (511, 740)],
        [
            (593, 714),
            (603, 699),
            (610, 687),
            (632, 687),
            (653, 712),
            (639, 720),
            (645, 738),
            (598, 738),
            (607, 720),
        ],
        [
            (702, 699),
            (758, 686),
            (768, 701),
            (751, 713),
            (758, 731),
            (717, 739),
            (695, 715),
        ],
        [
            (825, 723),
            (827, 703),
            (834, 691),
            (843, 689),
            (872, 694),
            (881, 703),
            (879, 729),
            (864, 737),
            (826, 731),
        ],
        [
            (941, 723),
            (946, 702),
            (953, 693),
            (955, 689),
            (977, 690),
            (990, 700),
            (988, 710),
            (977, 733),
            (969, 736),
            (951, 733),
            (944, 740),
            (943, 731),
        ],
        [
            (1030, 698),
            (1047, 692),
            (1067, 704),
            (1087, 691),
            (1093, 709),
            (1082, 718),
            (1093, 734),
            (1080, 741),
            (1060, 726),
            (1040, 740),
            (1033, 725),
            (1046, 712),
        ],
    ]
    for i, points in enumerate(icons):
        sprite(f"tab-{i}", points)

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


if __name__ == "__main__":
    for directory in (
        "characters",
        "enemies",
        "bosses",
        "biomes",
        "weapons",
        "armors",
        "ui",
    ):
        (OUT / directory).mkdir(exist_ok=True, parents=True)
    actors()
    cards()
    menu()
    for folder in sorted(OUT.iterdir()):
        print(folder.name, len(list(folder.iterdir())))
