"""Narrowly repair the E4 combat atlas without touching menu hero art or journal boss portraits."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "docs/art-bible"
OUT = ROOT / "public/assets"


def trace(text):
    return [tuple(map(int, point.split(','))) for point in text.split()]


def mask_atlas(image, contour, holes=(), scale=1, feather=0.8, parts=()):
    mask = Image.new('L', image.size)
    draw = ImageDraw.Draw(mask)
    for outline in (contour, *parts):
        draw.polygon([(x*scale, y*scale) for x,y in trace(outline)], fill=255)
    for hole in holes:
        draw.polygon([(x*scale, y*scale) for x,y in trace(hole)], fill=0)
    image = image.convert('RGBA')
    image.putalpha(mask.filter(ImageFilter.GaussianBlur(feather)))
    return image


# Measured on 1360px-wide proofs of the source sheets, not the framed portrait
# crop. The larger proof boxes recover horns, broom, worm scales and wings
# that reach beyond the original cards. Negative spaces are traced as holes.
CUTOUTS = {
    3: ((565,150,795,390),
        "11,157 17,139 25,127 31,122 36,112 45,105 49,93 53,89 52,80 47,85 40,81 33,92 32,81 25,87 23,80 18,87 17,77 10,82 26,65 42,58 54,54 53,47 58,48 62,59 59,66 66,75 78,76 76,60 77,51 72,45 73,40 77,37 82,35 87,37 93,35 97,40 97,35 97,31 94,30 93,26 98,25 105,26 107,29 106,33 104,35 106,39 113,40 123,43 130,45 134,31 139,22 145,18 151,18 161,22 168,29 170,38 169,45 165,48 159,45 150,33 143,46 137,52 140,56 143,53 149,52 154,54 157,58 154,65 160,66 162,74 168,65 174,57 178,46 184,49 186,56 192,57 202,60 214,69 219,77 215,79 211,77 206,84 202,79 195,84 193,78 186,83 183,76 179,82 191,89 198,95 196,101 201,108 194,116 189,119 201,125 207,135 211,143 212,156 218,164 216,176 212,182 203,188 196,190 190,186 188,190 182,192 176,189 175,184 179,176 175,172 180,165 176,162 175,153 175,148 172,140 167,137 166,147 168,156 165,161 168,167 170,177 173,183 174,190 178,202 179,210 175,215 181,220 186,227 184,231 179,232 173,227 174,232 169,235 163,232 161,228 158,233 153,235 148,231 145,228 143,229 138,223 135,221 137,215 142,211 142,200 138,189 132,176 122,183 116,184 104,182 102,188 99,196 97,210 97,218 92,221 89,226 82,230 75,231 68,229 67,230 61,231 55,228 49,227 48,222 53,216 57,214 60,210 57,203 58,196 61,189 63,183 67,171 71,163 70,155 71,149 65,150 60,156 58,162 53,163 49,166 53,171 53,177 50,185 46,188 42,185 40,180 37,184 37,190 32,194 27,194 21,191 15,188 12,181 13,175 10,174 9,166",
        ("79,152 82,157 78,162 76,167 73,162 74,157", "163,139 166,150 169,156 170,148 168,141")),
    10: ((1067,452,1337,682),
        "12,69 16,61 20,53 28,51 30,46 34,55 38,50 42,45 43,54 50,47 58,45 57,52 53,57 55,62 48,71 58,76 66,85 64,97 57,104 67,111 75,115 84,114 92,121 96,122 99,126 110,130 111,117 106,113 103,110 100,103 99,97 92,109 95,95 87,101 93,89 89,91 91,80 85,84 79,84 76,81 68,80 67,76 80,72 98,68 100,56 105,45 113,33 126,27 136,21 145,23 154,30 164,36 169,34 171,42 174,46 169,44 163,43 155,43 151,39 142,38 145,49 150,59 156,69 170,74 175,76 174,79 167,82 158,79 151,79 158,83 169,87 173,85 180,87 178,90 184,96 176,97 171,94 165,96 157,91 160,101 165,106 162,109 157,107 158,116 165,119 170,122 171,126 176,126 181,131 176,135 171,132 168,132 171,138 176,142 177,151 175,155 170,161 163,161 176,165 185,166 191,170 199,166 210,163 221,165 232,162 229,167 250,167 246,169 260,175 255,175 265,183 258,182 264,189 259,189 260,193 250,191 259,203 250,200 252,205 239,199 246,207 236,204 240,213 226,207 229,212 218,208 216,204 210,205 204,197 197,193 193,188 187,181 179,178 171,175 166,181 163,187 165,193 161,198 156,200 152,206 146,216 141,216 137,213 135,207 140,201 142,194 145,189 145,186 140,187 136,186 133,184 131,178 122,176 117,186 109,193 102,196 95,194 92,191 96,186 101,182 104,176 104,171 98,177 95,173 96,167 100,160 104,151 105,146 99,141 93,138 89,133 85,133 81,137 82,143 77,145 76,137 73,132 71,124 59,119 47,112 39,106 29,99 22,92 20,85 15,79",
        ("134,92 138,93 143,96 142,101 137,101",)),
    16: ((55,434,269,690),
        "50,232 64,225 73,223 84,209 84,201 80,196 76,187 67,186 62,184 62,177 55,170 48,162 44,162 40,174 39,167 42,158 37,145 36,138 35,130 30,137 25,143 25,136 30,125 33,114 35,104 29,105 24,107 27,98 32,91 36,88 39,78 39,71 30,72 24,72 26,67 33,63 50,60 56,48 64,42 57,40 50,39 56,35 79,33 85,29 93,25 101,20 109,17 118,11 132,6 146,6 156,5 168,8 180,13 185,20 189,29 190,36 192,46 194,54 195,59 194,63 188,52 184,50 185,60 182,64 179,58 176,49 176,44 172,52 171,59 166,63 165,72 168,77 172,80 175,87 179,80 181,87 181,95 186,94 189,86 188,94 188,106 183,110 184,120 180,124 176,126 176,139 178,149 176,154 172,158 168,155 168,149 171,142 171,128 165,130 159,129 155,126 152,130 152,144 155,151 155,158 152,164 149,161 148,148 148,129 139,125 138,132 136,139 132,138 133,129 129,126 123,123 116,128 110,138 111,145 119,150 123,157 118,156 114,154 119,165 118,171 125,177 130,177 138,182 143,188 146,193 154,190 161,188 160,195 157,200 149,198 153,206 158,214 163,221 169,223 166,232 165,235 156,239 146,236 140,239 130,239 119,236 110,233 100,235 92,234 82,236 76,238 67,237 61,236",
        ()),
    19: ((806,432,1069,690),
        "18,11 27,16 42,27 59,39 78,47 92,56 102,64 103,57 98,48 103,42 104,36 113,32 115,20 120,36 126,36 130,12 135,36 141,40 146,23 146,36 156,42 160,52 157,60 166,55 177,46 193,40 214,25 232,14 241,10 239,22 245,21 245,27 236,39 232,43 241,39 243,42 236,52 228,57 221,60 230,57 232,60 222,68 214,71 221,71 224,75 214,78 206,79 213,82 216,86 208,90 201,88 196,90 210,98 220,108 234,119 249,130 258,140 260,146 250,143 239,139 231,134 244,151 242,157 232,150 220,138 211,130 226,149 220,151 212,147 201,137 194,127 204,143 197,143 187,134 182,125 183,137 176,136 171,131 168,121 164,128 158,126 156,119 151,119 152,128 158,137 169,148 178,151 184,161 188,161 194,168 200,176 204,173 207,180 207,187 215,190 221,197 217,201 224,209 236,229 234,235 218,218 216,223 209,210 205,201 200,198 194,193 191,187 186,183 183,174 175,169 170,161 166,161 160,158 156,152 151,146 152,156 160,171 168,193 175,212 169,229 161,232 163,211 154,195 150,184 146,181 147,195 143,211 146,230 141,243 136,252 130,246 127,238 124,244 120,245 118,240 118,225 115,217 113,198 109,182 103,197 100,214 101,229 97,234 91,226 90,214 94,197 93,190 84,205 80,217 78,229 73,225 73,212 77,199 82,180 90,163 96,151 89,154 84,160 80,161 76,168 71,170 64,180 65,185 58,190 59,198 52,200 49,197 42,210 39,218 34,217 27,230 23,235 24,228 35,206 36,198 33,194 38,190 45,182 48,174 54,173 58,179 68,169 76,159 79,153 83,145 82,139 87,126 85,118 80,124 73,132 70,130 65,135 60,135 57,131 50,139 45,141 44,137 35,146 29,147 30,143 23,151 20,154 15,157 15,152 22,139 9,150 2,155 1,151 12,139 23,129 33,116 44,108 52,97 65,89 57,89 50,85 46,81 48,78 37,80 32,77 36,72 27,71 25,67 29,64 22,60 21,55 27,51 20,47 18,42 22,39 15,36 14,31 19,29 14,22 17,20",
        ("75,148 70,156 64,161 60,164 59,160 64,151 70,143", "200,150 211,158 215,164 211,168 205,162", "99,72 103,66 107,65 111,67 106,73 103,78",)),
    20: ((1087,428,1309,690),
        "34,5 42,12 47,20 51,29 52,37 60,41 63,38 64,33 70,38 73,40 74,35 71,29 70,22 71,17 77,24 85,31 90,39 97,39 99,31 102,22 100,10 103,6 105,4 108,12 108,18 112,22 119,39 126,36 134,26 136,13 139,15 139,24 143,32 147,31 150,26 157,22 157,19 160,17 159,26 156,33 154,40 158,41 163,36 164,28 170,19 174,10 182,4 178,15 174,24 175,31 178,37 174,51 168,60 160,65 156,72 160,82 161,93 161,105 157,118 153,126 149,129 160,131 167,136 171,143 175,151 178,166 182,183 185,191 191,205 195,214 195,226 193,235 188,240 182,241 177,237 175,231 176,221 169,216 170,225 166,233 163,239 159,245 153,248 145,248 138,246 134,247 127,244 123,240 123,232 119,225 119,216 114,213 111,219 103,219 101,224 96,225 93,229 95,236 91,242 86,245 76,245 69,243 63,245 56,243 51,238 51,231 54,223 53,218 49,220 44,218 40,222 38,230 32,236 26,236 22,232 21,225 25,217 26,208 28,197 33,185 37,174 37,163 40,156 44,147 45,141 49,133 46,126 42,121 40,113 38,102 39,94 36,82 38,73 34,68 28,59 29,53 26,47 25,35 28,25 33,18 35,13",
        ("101,219 106,223 111,222 116,219 117,228 115,231 103,231 98,228",)),
}


# Full-resolution proof traces for the two closest-to-frame silhouettes. They
# preserve the thin contours of the boots, broom straw, horn tips and crown.
def proof_half(text):
    return ' '.join(f'{round(x/2)},{round(y/2)}' for x,y in trace(text))


CUTOUTS[10] = ((1060,448,1338,684), proof_half(
    "23,177 25,161 33,150 48,143 61,145 63,137 68,141 74,130 81,131 84,111 93,103 113,99 104,108 104,117 97,130 95,143 105,151 108,158 130,167 144,185 148,199 140,214 133,220 150,233 165,245 175,245 183,251 187,248 191,252 198,259 220,270 217,260 219,246 208,240 206,231 204,216 195,232 196,220 180,226 184,212 188,198 185,195 179,205 180,194 186,180 194,174 192,168 183,169 175,163 170,167 162,165 145,153 147,141 169,131 193,127 211,124 226,120 232,99 248,82 263,65 281,58 294,53 310,55 323,64 331,69 346,64 353,70 360,88 352,82 344,80 338,91 323,95 314,85 305,80 305,102 308,119 321,137 342,146 358,157 363,163 352,169 335,169 319,165 326,175 355,185 361,180 369,182 373,193 382,197 373,198 363,192 354,196 338,190 342,200 352,208 362,212 374,208 385,213 378,217 365,217 354,222 352,231 342,226 347,240 363,251 370,249 369,258 380,259 390,265 390,271 383,276 375,270 373,266 366,266 368,277 364,286 369,298 370,310 363,325 357,329 350,334 366,343 380,350 390,352 395,343 402,347 404,338 416,335 425,329 423,340 440,338 456,338 473,332 467,342 496,340 511,337 499,349 529,347 519,355 540,370 530,370 535,376 521,375 540,389 525,389 533,403 516,398 532,414 512,410 515,421 492,418 507,433 490,427 481,421 481,430 456,425 464,440 444,430 437,420 419,417 406,406 392,392 384,380 379,373 365,371 347,365 343,380 339,388 342,397 347,401 354,407 353,417 347,426 337,434 323,439 309,442 302,435 299,426 304,421 314,413 311,403 318,394 315,384 307,378 300,373 291,379 278,371 276,377 275,390 267,405 255,413 243,416 232,414 221,410 214,402 215,393 224,387 235,386 244,388 246,376 243,366 231,365 225,361 218,365 215,360 221,342 216,326 219,311 208,323 204,316 199,303 194,300 195,289 188,282 179,281 174,280 167,276 161,270 160,262 156,257 148,250 125,235 105,243 96,251 87,261 82,259 83,247 69,243 56,234 44,224 35,208 30,198 22,187"
), ())
CUTOUTS[20] = ((1080,425,1315,694), proof_half(
    "103,27 115,30 126,41 131,55 131,65 125,80 121,94 132,91 146,94 158,104 169,112 175,105 165,81 158,56 154,43 163,46 173,56 175,62 185,61 183,42 191,40 195,49 192,61 200,69 210,52 215,39 210,31 218,18 226,31 220,40 228,57 240,74 249,67 255,51 251,44 259,35 265,44 263,57 267,67 276,58 281,40 290,33 290,47 282,85 280,94 290,102 302,93 317,87 327,88 324,75 318,63 320,48 327,36 342,23 354,18 343,32 338,46 345,66 358,90 364,111 363,128 357,137 362,146 352,154 350,163 342,172 334,174 340,204 343,230 337,244 346,252 347,261 356,267 367,279 376,302 378,329 381,347 390,371 407,401 421,429 424,451 420,461 408,479 395,487 387,485 389,463 382,449 370,437 364,427 357,443 348,448 341,440 330,454 332,474 341,486 346,499 338,508 326,513 311,516 298,513 287,514 273,508 263,500 259,486 259,470 256,457 252,451 246,448 239,454 230,449 224,447 217,451 213,457 207,461 207,475 204,490 196,502 182,507 163,508 149,507 134,502 122,498 116,490 117,480 123,468 128,450 130,440 119,441 112,434 106,444 99,448 94,449 88,461 86,477 78,477 66,467 60,454 61,438 69,419 79,398 81,382 88,363 90,345 101,329 115,315 126,306 130,292 134,282 125,271 119,254 114,234 116,218 111,201 115,185 121,172 108,164 101,149 104,137 95,125 90,111 89,98 92,81 101,66 108,49 106,36"
), ())

# Preserve both complete ornate sword blades. The blade contours are measured
# on a wider proof (801,428), translated to the chosen 806,432 crop.
EXTRA = {19: tuple(' '.join(f'{round(x/2-5)},{round(y/2-4)}' for x,y in trace(points)) for points in (
    "181,325 174,337 164,347 151,361 147,369 141,369 135,362 134,351 127,356 125,369 118,379 113,376 111,365 107,374 105,386 112,391 104,405 97,411 97,421 82,448 64,483 94,458 113,439 127,423 134,420 134,409 142,399 148,397 154,388 152,379 148,377 161,362 172,349 186,333",
    "360,325 368,337 381,351 393,365 398,373 403,370 407,363 407,352 414,359 414,372 423,381 428,378 429,366 433,378 435,385 429,392 438,405 445,413 445,422 462,448 482,483 454,459 436,442 421,425 414,420 413,409 404,400 397,398 391,389 392,380 396,377 383,362 371,349 355,333",
))}


def remove_satan_beams(image, contour):
    """Repair the two static laser trails using the neighbouring and mirrored
    painted face/robe. Work inside the combat mask, so outside-card tones can
    never migrate onto the recovered body edge.
    """
    rgb = np.asarray(image.convert('RGB')).astype(np.float32)
    original = rgb.copy()
    h,w,_=rgb.shape
    yy,xx=np.mgrid[:h,:w]
    inside=np.asarray(mask_atlas(image, contour, scale=2).getchannel('A'))>128
    fields=[]
    for ax,ay,bx,by,radius in [(81.5,94.7,8.5,145,11),(126,93,8.5,200,12.5)]:
        ax,ay,bx,by,radius=[x*2 for x in (ax,ay,bx,by,radius)]
        length=np.hypot(bx-ax,by-ay);tx=(bx-ax)/length;ty=(by-ay)/length;nx=-ty;ny=tx
        longitudinal=(xx-ax)*tx+(yy-ay)*ty
        cross=(xx-ax)*nx+(yy-ay)*ny
        area=(longitudinal>=-radius*.65)&(longitudinal<=length+radius*.4)&(np.abs(cross)<radius)
        fields.append((cross,area,nx,ny,radius))
    damaged=fields[0][1]|fields[1][1]
    healthy=inside&~damaged
    _,indices=ndimage.distance_transform_edt(~healthy,return_indices=True)
    nearest=original[indices[0],indices[1]]
    reflected_x=np.clip(np.rint(470-xx).astype(int),0,w-1)
    reflected=original[yy,reflected_x]
    reflect_ok=healthy[yy,reflected_x]
    for cross,area,nx,ny,radius in fields:
        def sample(offset):
            sx=np.clip(np.rint(xx+offset*nx).astype(int),0,w-1)
            sy=np.clip(np.rint(yy+offset*ny).astype(int),0,h-1)
            return original[sy,sx],healthy[sy,sx]
        left,left_ok=sample(radius+3-cross);right,right_ok=sample(-radius-3-cross)
        mix=np.clip((cross+radius)/(2*radius),0,1)[...,None]
        repaired=left*mix+right*(1-mix)
        repaired=np.where((left_ok&~right_ok)[...,None],left,repaired)
        repaired=np.where((right_ok&~left_ok)[...,None],right,repaired)
        repaired=np.where((~left_ok&~right_ok)[...,None],nearest,repaired)
        # The eyes and mouth are approximately mirrored around the central
        # gingerbread seam. Use painted texture, not an external background.
        mirror=(xx<145)&reflect_ok
        repaired=np.where(mirror[...,None],repaired*.62+reflected*.38,repaired)
        # The mouth/nose are shifted left of the forehead seam; use that
        # separate centre to reconstruct the obscured lip and tooth geometry.
        centre=np.where(yy<218,200,214)
        mx=np.clip((centre*2-xx).astype(int),0,w-1)
        mouth=(xx>142)&(xx<280)&(yy>192)&(yy<283)&healthy[yy,mx]
        repaired=np.where(mouth[...,None],repaired*.12+original[yy,mx]*.88,repaired)
        violet=(original[:,:,0]>150)&(original[:,:,2]>original[:,:,1]+10)
        core=(original[:,:,0]>220)&(original[:,:,1]>155)&(original[:,:,2]>180)
        opacity=np.minimum(1,np.maximum(0,(radius-np.abs(cross))/(radius*.20)))*(area&inside&(violet|core))
        rgb=rgb*(1-opacity[...,None])+repaired*opacity[...,None]
    repaired=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    # The second source beam covers the centre of the snout as well as teeth.
    # Reconnect the original grin contour at its intact corners. The compact
    # paths below reconstruct only that obscured patch in the source palette.
    draw=ImageDraw.Draw(repaired)
    def curve(start, segments):
        x,y=start; points=[start]
        for ax,ay,bx,by,cx,cy in segments:
            for i in range(1,21):
                t=i/20; u=1-t
                points.append((round(u**3*x+3*u*u*t*ax+3*u*t*t*bx+t**3*cx),
                               round(u**3*y+3*u*u*t*ay+3*u*t*t*by+t**3*cy)))
            x,y=cx,cy
        return points
    def fill(start, segs, color):
        draw.polygon(curve(start,segs),fill=color)
    # The snout has the same dark edge, warm icing and asymmetrical grin.
    fill((147,212),[(152,196,169,192,185,194),(201,191,217,201,222,205),
        (242,205,272,205,275,226),(283,250,257,280,220,286),
        (190,288,153,272,145,245),(141,231,141,219,147,212)],'#4c2827')
    fill((150,213),[(160,198,174,197,186,198),(202,197,209,204,217,209),
        (241,207,269,210,271,229),(276,251,251,276,219,281),
        (190,283,157,267,149,244),(145,229,145,220,150,213)],'#c98967')
    fill((154,213),[(168,201,182,201,190,202),(205,201,214,208,218,210),
        (236,209,257,210,265,219),(269,229,259,235,255,234),
        (211,243,173,241,151,226),(149,220,150,216,154,213)],'#e2aa82')
    fill((153,223),[(172,213,181,228,202,229),(226,231,246,222,263,218),
        (261,243,246,267,225,273),(201,281,177,270,163,247),
        (158,240,154,231,153,223)],'#3e2124')
    fill((175,262),[(187,255,200,253,211,256),(225,254,239,250,244,253),
        (233,265,220,274,201,273),(189,271,180,268,175,262)],'#9b4650')
    # Upper and lower teeth individually, so the restored mouth is not a
    # smooth smear where the laser used to cross the original drawing.
    for tooth in (
        [(159,225),(171,224),(169,239)],[(173,226),(185,229),(180,241)],
        [(188,229),(201,230),(196,249)],[(207,230),(220,229),(215,243)],
        [(224,229),(237,226),(232,246)],[(241,225),(253,222),(245,237)],
        [(172,252),(182,250),(185,264)],[(184,265),(189,254),(197,271)],
        [(201,274),(208,263),(216,274)],[(220,273),(228,262),(233,270)],
        [(235,268),(242,252),(246,259)],
    ):
        draw.polygon(tooth,fill='#f9dfb1',outline='#603c35',width=2)
    fill((180,202),[(184,197,198,197,206,200),(213,203,213,207,207,211),
        (200,216,193,215,186,210),(179,208,178,205,180,202)],'#482b28')
    draw.ellipse((185,200,200,204),fill='#b77365')
    for cx,cy in [(81.5,94.7),(126,93)]:
        x,y=round(cx*2),round(cy*2)
        draw.ellipse((x-8,y-11,x+8,y+11),fill='#611d42')
        draw.ellipse((x-5,y-7,x+5,y+7),fill='#ff86b0')
        draw.ellipse((x+1,y-4,x+4,y-1),fill='#ffe3dc')
    return repaired


def produce_boss_cutouts():
    for number,(box,contour,holes) in CUTOUTS.items():
        file=ART/f"fobossok_{1 if number<11 else 2}.jpg"
        with Image.open(file) as original:
            tile=original.convert('RGB').crop(tuple(v*2 for v in box))
        if number==20:
            tile=remove_satan_beams(tile,contour)
        cutout=mask_atlas(tile,contour,holes,scale=2,parts=EXTRA.get(number,()))
        # True transparent border on every side, with no rectangular clipping.
        alpha=cutout.getchannel('A')
        bbox=alpha.point(lambda x:255 if x>20 else 0).getbbox()
        cutout=cutout.crop(bbox)
        # Erase invisible RGB to reduce payload and eliminate edge fringing.
        arr=np.array(cutout);arr[arr[:,:,3]==0,:3]=0
        cutout=Image.fromarray(arr)
        cutout.thumbnail((312,312),Image.Resampling.LANCZOS)
        canvas=Image.new('RGBA',(cutout.width+12,cutout.height+12))
        canvas.paste(cutout,(6,6))
        canvas.save(OUT/'bosses'/f'{number}_combat.png',optimize=True)


def remove_masked(image, polygon):
    alpha=image.getchannel('A')
    mask=Image.new('L',image.size,255)
    ImageDraw.Draw(mask).polygon(trace(polygon),fill=0)
    mask=mask.filter(ImageFilter.GaussianBlur(.65))
    alpha=np.minimum(np.asarray(alpha),np.asarray(mask)).astype(np.uint8)
    rgba=np.array(image);rgba[:,:,3]=alpha;rgba[alpha==0,:3]=0
    return Image.fromarray(rgba)


def combat_heroes():
    """Keep the source view dimensions/rig joints; remove only discharged projectiles."""
    for id in (6,9):
        source=OUT/'characters'/f'{id}-action.png'
        with Image.open(source) as image:
            image=image.convert('RGBA')
            if id==6:
                # Separate flying arrow and its horizontal streak. Bow arm and string remain.
                image=remove_masked(image,'261,79 383,57 383,117 261,117 260,104 259,100 260,95')
                image=remove_masked(image,'0,0 13,0 13,233 0,233')
            else:
                # Keep the metallic needle; clear airborne drops ahead of it and its green spray.
                image=remove_masked(image,'293,43 383,43 383,146 309,146 290,116 295,96 311,91 335,83 350,78 356,77 356,74 345,76 328,83 308,89 293,92')
            image.save(OUT/'characters'/f'{id}-action-combat.png',optimize=True)


def repair_enemy_sprite(number, image):
    if number==18:
        # The banner's isolated red and black pixels are above the nurse's head.
        alpha=np.asarray(image.getchannel('A'))
        labels,_=ndimage.label(alpha>64)
        sizes=np.bincount(labels.ravel())
        largest=np.argmax(sizes[1:])+1
        keep=labels==largest
        keep=ndimage.binary_dilation(keep,iterations=3)
        rgba=np.array(image);rgba[~keep]=0
        return Image.fromarray(rgba)
    if number==31:
        # The muzzle's metal ring is retained. The ray-shaped orange flash is not.
        image=remove_masked(image,'0,0 61,0 61,119 64,124 63,130 63,138 67,140 62,147 60,153 60,183 0,183')
        rgba=np.array(image)
        yy,xx=np.mgrid[:image.height,:image.width]
        # Remove residual painted warm light from the metallic muzzle rim,
        # without altering the cherub's skin, halo or the rest of the gun.
        area=(xx<74)&(yy>120)&(yy<145)&(rgba[:,:,3]>0)
        gray=np.rint(rgba[:,:,:3].astype(float)@np.array([.30,.59,.11]))
        for channel,offset in enumerate((5,1,-2)):
            rgba[:,:,channel][area]=np.uint8(np.clip(gray+offset,0,255))[area]
        return Image.fromarray(rgba)
    # Transparent soft margin prevents the source silhouette being clipped by
    # its output canvas. Preserve the subject's proportions and appearance.
    image.thumbnail((232,232),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(image.width+8,image.height+8))
    canvas.paste(image,(4,4))
    return canvas
