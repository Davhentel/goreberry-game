"""Reconstruct the original icy bow as a crossbow, preserving its painted limbs.

The original sheet is a bow instead of the catalogue's crossbow. The cropped
limbs are its original artwork; the new stock, taut string and ice bolt are
hand-drawn vector-like shapes rendered at high resolution, then antialiased.
"""
from PIL import Image, ImageDraw, ImageFilter


def icy_crossbow(tile, contours):
    outline = "#241722"
    # Keep the source bow's painted limbs and bindings, not its straight string.
    mask = Image.new("L", tile.size)
    m = ImageDraw.Draw(mask)
    fill, *coords = contours[0]
    m.polygon(
        [
            (round(x * (tile.width - 1) / 1024), round(y * (tile.height - 1) / 1024))
            for x, y in zip(coords[::2], coords[1::2])
        ],
        fill=fill * 255,
    )
    limbs = tile.convert("RGBA")
    limbs.putalpha(mask.filter(ImageFilter.GaussianBlur(0.7)))
    limbs = limbs.crop(mask.getbbox()).rotate(-18, Image.Resampling.BICUBIC, expand=True)
    limbs = limbs.crop(limbs.getchannel("A").getbbox())
    limbs = limbs.resize((560, round(limbs.height * 560 / limbs.width)), Image.Resampling.LANCZOS)

    art = Image.new("RGBA", (700, 700))
    d = ImageDraw.Draw(art)

    def poly(points, color, edge=7):
        d.polygon(points, fill=color)
        if edge:
            d.line([*points, points[0]], fill=outline, width=edge, joint="curve")

    def line(points, color, width=5):
        d.line(points, fill=color, width=width, joint="curve")

    def rivet(x, y, radius=9):
        d.ellipse((x-radius, y-radius, x+radius, y+radius), fill="#171a27", outline=outline, width=3)
        d.ellipse((x-radius+4, y-radius+3, x+radius-3, y+radius-4), fill="#91bfc9")
        d.ellipse((x-3, y-4, x+2, y+1), fill="#d8f6f7")

    # Carved backstock, metallic tiller and a visible trigger guard. Asymmetric
    # facets give the same three-quarter impression as the painted gear.
    poly([(315,191),(381,181),(392,349),(409,414),(398,494),(379,571),
          (355,603),(307,596),(287,572),(320,486),(318,424),(304,350)], "#4a535c", 12)
    poly([(316,196),(342,191),(352,357),(368,420),(354,481),(340,566),
          (319,581),(299,570),(326,481),(326,420),(314,350)], "#7f9ba4", 5)
    poly([(354,208),(379,202),(386,348),(403,415),(389,484),
          (374,565),(354,594),(329,588),(357,523),(371,426),(354,353)], "#29394b", 5)
    # Warm leather grip over the cold steel stock.
    poly([(321,420),(372,416),(387,436),(372,516),(354,563),(316,565),
          (302,553),(329,485)], "#b59870", 8)
    poly([(334,427),(359,425),(368,437),(355,507),(341,550),(320,549),
          (341,482)], "#d9c49d", 0)
    for y, start, end in [(445,329,382),(464,327,378),(482,321,375),
                          (501,315,370),(521,309,361),(542,305,355)]:
        line([(start,y),(start+20,y+4),(end,y-4)], "#4b382d", 7)
        line([(start+3,y-5),(start+20,y),(end-4,y-8)], "#ddc7a6", 3)
    # Stock cap / frozen counterweight.
    poly([(301,558),(351,567),(371,557),(359,590),(350,605),
          (319,607),(291,583)], "#50677b", 9)
    poly([(301,563),(325,573),(344,574),(335,597),(317,596),(301,582)], "#b8d7dc", 0)
    # Open, visibly shaped trigger guard.
    line([(390,378),(431,395),(438,419),(413,455),(393,451)], outline, 19)
    line([(390,378),(431,395),(438,419),(413,455),(393,451)], "#6e8f9b", 8)
    line([(396,396),(411,411),(404,426)], outline, 12)
    line([(394,397),(406,413),(403,421)], "#b6c8c9", 5)
    # Recessed rail on the tiller.
    poly([(326,102),(372,102),(384,154),(375,364),(361,407),
          (336,407),(320,369),(312,152)], "#607e92", 10)
    poly([(331,115),(352,115),(353,395),(340,392),(326,364),(321,153)], "#d2e8eb", 0)
    poly([(356,115),(367,115),(375,155),(365,364),(357,396)], "#334758", 0)
    line([(346,113),(346,359)], "#263449", 9)
    line([(342,119),(342,359)], "#ecf9f8", 3)
    rivet(365,374,8)
    rivet(331,374,7)

    # Original painterly frost limbs cross the rail, giving a real T-shaped bow.
    art.alpha_composite(limbs, (70, 154))
    # Reconnect the original limb-tip bindings with a cocked V-string.
    line([(139,169),(348,352),(568,191)], outline, 12)
    line([(139,169),(348,352),(568,191)], "#80c6e7", 6)
    line([(139,168),(348,351),(568,190)], "#e0f6ff", 2)

    # Ice bolt: long axial projectile, faceted spearhead and frozen fletching.
    poly([(338,335),(327,325),(326,280),(340,294),(348,277),
          (357,293),(371,280),(371,325),(358,335),(358,354),(338,354)], "#b8e4ed", 6)
    poly([(344,338),(348,128),(358,111),(360,333)], "#77bbd8", 7)
    line([(351,329),(354,128)], "#eefaff", 4)
    poly([(348,49),(380,103),(366,114),(366,137),(350,128),
          (335,140),(333,115),(317,105)], "#78bedd", 9)
    poly([(348,58),(357,111),(350,127),(335,136),(338,111)], "#e1fbff", 0)
    poly([(348,58),(376,102),(363,111),(363,130),(358,111)], "#4395c5", 0)
    line([(348,57),(338,111),(350,127),(363,112)], "#b1e6f5", 4)
    # Frost around the muzzle: strong facets and irregular icicle silhouettes.
    poly([(316,139),(328,149),(336,166),(328,181),(322,216),
          (309,187),(299,196),(304,161)], "#80c8e5", 6)
    poly([(377,145),(389,151),(395,172),(393,199),(383,189),
          (380,218),(370,181),(371,163)], "#88c9dd", 6)
    line([(314,148),(317,175),(322,185),(322,202)], "#e6f9ff", 4)
    line([(380,153),(385,174),(383,189)], "#e1faff", 4)
    rivet(324,239,8)
    rivet(375,239,8)

    # Angle like the other hand-held weapons. Uniform 192px atlas padding.
    art = art.rotate(-34, Image.Resampling.BICUBIC, expand=True)
    art = art.crop(art.getchannel("A").getbbox())
    scale = 154 / max(art.size)
    art = art.resize(tuple(max(1, round(n * scale)) for n in art.size), Image.Resampling.LANCZOS)
    icon = Image.new("RGBA", (192, 192))
    icon.paste(art, ((192 - art.width) // 2, (192 - art.height) // 2))
    return icon
