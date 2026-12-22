"""Targeted E4 restoration of the original source art, without touching other cuts."""
from pathlib import Path
import random

import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter


def clean_title(path: Path) -> None:
    """Key burgundy/gold artwork away from the cool purple wall matte."""
    with Image.open(path) as original:
        image = original.convert('RGBA')
    rgb = np.asarray(image).astype(np.int16)
    # The painted dark-red outline remains redder than the blue-violet wall.
    foreground = (rgb[:, :, 0] - rgb[:, :, 2] > 4) & (rgb[:, :, 3] > 32)
    foreground = ndimage.binary_fill_holes(ndimage.binary_closing(foreground, iterations=2))
    labels, _ = ndimage.label(foreground)
    sizes = np.bincount(labels.ravel())
    foreground &= sizes[labels] > 100
    mask = Image.fromarray(foreground.astype(np.uint8) * 255)
    draw = ImageDraw.Draw(mask)
    # Two source decoration fragments run behind the skulls, not the logo.
    for outline in (
        [(0, 332), (14, 328), (19, 331), (27, 332), (38, 330), (38, 348), (0, 348)],
        [(879, 330), (888, 328), (897, 325), (908, 326), (908, 348), (879, 348)],
        [(810, 318), (817, 315), (826, 321), (835, 333), (817, 340)],
        [(55, 321), (60, 315), (74, 321), (76, 329), (55, 334)],
        [(14, 320), (21, 322), (24, 326), (26, 331), (15, 334)],
        [(891, 327), (896, 319), (897, 316), (908, 322), (908, 332)],
        [(831, 314), (834, 313), (838, 319), (835, 329), (828, 330)],
    ):
        draw.polygon(outline, fill=0)
    # Keep dimensions/letter scale and remove invisible RGB wall pixels too.
    mask = mask.filter(ImageFilter.GaussianBlur(0.65))
    image.putalpha(mask)
    # Zero RGB in fully transparent pixels for reproducible, more compact PNGs.
    result = np.asarray(image).copy()
    result[result[:, :, 3] == 0] = 0
    Image.fromarray(result).save(path, optimize=True)


def clean_berry(path: Path) -> None:
    """Isolate the red-hood profile without the baked-in blue/gold card."""
    with Image.open(path) as original:
        image = original.convert('RGBA')
    rgb = np.asarray(image).astype(np.int16)
    fg = (rgb[:, :, 0] - rgb[:, :, 2] > -2) & (rgb[:, :, 3] > 128)
    fg = ndimage.binary_fill_holes(ndimage.binary_closing(fg, iterations=2))
    labels, _ = ndimage.label(fg)
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    mask = Image.fromarray((labels == sizes.argmax()).astype(np.uint8) * 255)
    mask = mask.filter(ImageFilter.GaussianBlur(0.55))
    image.putalpha(mask)
    crop = image.crop(mask.getbbox())
    crop.thumbnail((168, 168), Image.Resampling.LANCZOS)
    # Upscale the antialiased source crop to a uniform optical margin.
    scale = 168 / max(crop.size)
    crop = crop.resize(tuple(round(x * scale) for x in crop.size), Image.Resampling.LANCZOS)
    avatar = Image.new('RGBA', (192, 192))
    avatar.alpha_composite(crop, ((192-crop.width)//2, (192-crop.height)//2))
    avatar.save(path, optimize=True)
    for size in (32, 48, 192):
        avatar.resize((size, size), Image.Resampling.LANCZOS).save(path.parent / f'favicon-{size}.png', optimize=True)


def repair_camp(bg: Image.Image) -> None:
    """Continue the center arch, cobblestone floor and the two stone dais tiers.

    The source is a composed menu mock-up; the missing center was covered by
    UI labels/hero and cannot be recovered directly. Reconstruct the occluded
    masonry with restrained, source-matched lines and feather into the intact
    background. The active hero, controls and logo are still separate layers.
    """
    width, height = bg.size
    scale = width / 1360
    rng = random.Random(48729)
    def p(points): return [(round(x*scale), round(y*scale)) for x,y in points]
    def bbox(x0,y0,x1,y1): return tuple(round(v*scale) for v in (x0,y0,x1,y1))
    def poly(draw, points, fill, edge=None, weight=1):
        draw.polygon(p(points), fill=fill)
        if edge: draw.line(p([*points,points[0]]), fill=edge, width=max(1,round(scale*weight)), joint='curve')
    def line(draw, points, fill, weight=1): draw.line(p(points), fill=fill, width=max(1,round(scale*weight)), joint='curve')
    def ellipse(draw, bounds, fill, edge=None, weight=1):
        draw.ellipse(bbox(*bounds), fill=fill, outline=edge, width=max(1,round(scale*weight)))
    def mix(color, amount): return tuple(max(0,min(255,c+amount)) for c in color)
    def paste_overlay(layer, outline, blur):
        matte=Image.new('L',bg.size)
        ImageDraw.Draw(matte).polygon(p(outline),fill=255)
        bg.paste(layer, (0,0), matte.filter(ImageFilter.GaussianBlur(blur*scale)))

    # Subtle violet blockwork in the shaded central alcove. The stone courses
    # recede toward the floor; faint seams/edge highlights survive darkening.
    wall = Image.new('RGB', bg.size, '#3c2643')
    draw = ImageDraw.Draw(wall)
    for row in range(12):
        top = -14 + row*43
        for column in range(10):
            x = 340 + column*76 - ((row%2)*37)
            n = rng.randint(-7,8)
            tone = mix((58,36,64), n + round(4*(1-abs(x-680)/360)))
            corners=[(x+2,top+3),(x+69,top+1),(x+75,top+6),(x+74,top+38),(x+69,top+41),(x+3,top+40),(x-1,top+34)]
            poly(draw,corners,tone,'#2d1c35',1.8)
            line(draw,[(x+6,top+5),(x+39,top+4),(x+66,top+6)],mix(tone,8),1.2)
            if rng.random()<0.38:
                xk=x+rng.randint(10,55)
                line(draw,[(xk,top+8),(xk+3,top+15),(xk+1,top+22),(xk+8,top+29)],mix(tone,-11),0.9)
            if rng.random()<0.55:
                for _ in range(3):
                    qx=x+rng.randrange(9,65); qy=top+rng.randrange(7,36)
                    ellipse(draw,(qx,qy,qx+rng.randint(1,4),qy+1),mix(tone,rng.choice([-8,5])))
    # An arch-shaped, soft diffuse central glow unifies the blockwork and the
    # surviving lantern light without consuming the high-contrast logo area.
    yy,xx=np.ogrid[:height,:width]
    light=((1-np.minimum(1,((xx/scale-680)/308)**2+((yy/scale-105)/345)**2))*0.7)
    texture=np.asarray(wall).astype(np.float32)
    texture+=light[:,:,None]*np.array([12,3,13],dtype=np.float32)
    wall=Image.fromarray(np.uint8(np.clip(texture,0,255)))
    paste_overlay(wall,[(424,-16),(936,-16),(953,216),(862,279),(856,441),(746,473),(586,476),(531,251),(430,233)],18)

    # Match the stone floor below the wall, behind the platform.
    floor = Image.new('RGB', bg.size, '#5e364e')
    d=ImageDraw.Draw(floor)
    seams=[407,426,454,489,534,584,640,700]
    for i,(y0,y1) in enumerate(zip(seams,seams[1:])):
        # Perspective fan: larger stones approach the camera.
        for j in range(-9,10):
            far=29+(y0-400)*0.43; near=29+(y1-400)*0.43
            a=j+(0.5 if i%2 else 0)
            vertices=[(680+a*far+2,y0+2),(680+(a+1)*far-2,y0+1),
                      (680+(a+1)*near-3,y1-2),(680+a*near+3,y1-1)]
            color=mix((95,51,75),rng.randint(-12,10)+(i-3)*2)
            poly(d,vertices,color,'#3b253a',2)
            line(d,[vertices[0],vertices[1]],mix(color,12),1.5)
            if rng.random()<.30:
                mx=(vertices[2][0]+vertices[3][0])/2
                line(d,[(mx,y1-3),(mx-5,(y0+y1)/2),(mx+8,(y0+y1)/2-5)],mix(color,-18),1.25)
    paste_overlay(floor,[(534,409),(846,409),(853,493),(779,505),(571,494)],13)

    # Repair the missing front faces of the round platform. Reuse the original
    # profile curvature at the sides, continuing the mortar seams in shade.
    lower=floor.copy(); d=ImageDraw.Draw(lower)
    # Back/top surface of lower tier, then curved vertical face.
    ellipse(d,(385,493,975,619),'#946477','#4f2c42',2.2)
    ellipse(d,(386,526,975,637),'#523047','#321d34',2.6)
    ellipse(d,(386,506,975,606),'#956d85','#4b2c43',2.3)
    # The center face is visible under the upper tier. Volumetric shade and
    # irregular mortar line lengths follow the shallow curved silhouette.
    for x, bend in [(480,7),(560,14),(650,18),(739,15),(825,9),(902,0)]:
        line(d,[(x,591+bend),(x-2,618+bend)],'#291e32',2)
        line(d,[(x+2,594+bend),(x+1,617+bend)],'#77516a',1)
    for x, tall in [(499,8),(589,13),(675,17),(762,12),(848,7)]:
        line(d,[(x,566+tall),(x-4,588+tall)],'#614359',1.8)
        line(d,[(x+2,567+tall),(x-1,586+tall)],'#b18699',1)
    # Raised upper tier face; its top already survives in the source.
    ellipse(d,(438,479,922,575),'#824f68','#43253b',2.5)
    ellipse(d,(438,471,922,545),'#ba8896','#4b2f45',2.2)
    for x,bend in [(504,1),(573,12),(648,17),(725,13),(795,8),(862,0)]:
        line(d,[(x,529+bend),(x+1,551+bend)],'#3e2940',2)
        line(d,[(x+3,531+bend),(x+4,550+bend)],'#a06b87',1)
    # Keep the intact dais top, sides, spills and skulls; blend only where
    # the old launch-label trapezoid obscured the stonework below the top.
    paste_overlay(lower,[(486,536),(863,535),(894,680),(464,680)],7)
