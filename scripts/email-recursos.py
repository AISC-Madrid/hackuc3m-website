"""Genera las imágenes del email de preinscripción en public/email/.

- cabecera.png: banda de damasco con lis, la moneda del isotipo y el wordmark «HackUC3M’27».
- floron.png y remate.png: viñetas entintadas sobre papel.

Los clientes de correo no tienen mask, webp fiable ni fuentes web, así que todo se hornea a 2x.
Necesita Pillow y una compilación previa de Next (`npm run dev` o `build`), de cuya caché toma
Cinzel y Corinthia. Uso, desde la raíz: python scripts/email-recursos.py
"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
OUT = RAIZ / "public/email"
CREAM, INK, PLUM, PLUM_DEEP = "#f3f0df", "#2c1425", "#7e3a6b", "#652f56"
ESC = 2  # a 2x para pantallas retina


def fuente(familia):
    """La woff2 más completa de la familia en la caché de next/font."""
    candidatas = []
    for f in (RAIZ / ".next").rglob("*.woff2"):
        try:
            if ImageFont.truetype(str(f), 10).getname()[0] == familia:
                candidatas.append(f)
        except OSError:
            pass
    if not candidatas:
        raise SystemExit(f"No encuentro {familia} en .next: arranca `npm run dev` una vez.")
    return str(max(candidatas, key=lambda f: f.stat().st_size))


def entintar(ruta, color, ancho):
    a = Image.open(ruta).convert("RGBA").getchannel("A")
    a = a.resize((ancho * ESC, round(a.height * ancho * ESC / a.width)), Image.LANCZOS)
    lienzo = Image.new("RGB", a.size, CREAM)
    lienzo.paste(Image.new("RGB", a.size, color), mask=a)
    return lienzo


def cabecera():
    w, h = 600 * ESC, 150 * ESC
    fondo = Image.new("RGBA", (w, h))
    lis = Image.open(RAIZ / "public/grabados/tramas/lis-damasco.png").convert("RGBA")
    for x in range(0, w, lis.width):
        for y in range(0, h, lis.height):
            fondo.paste(lis, (x, y))

    # Moneda: gofrado.webp es una máscara (alfa = tinta). Cara crema opaca y líneas en damasco.
    D = 116 * ESC
    mascara = Image.open(RAIZ / "public/logos/gofrado.webp").getchannel("A").resize((D, D), Image.LANCZOS)
    disco = Image.new("L", (D * 4, D * 4), 0)
    ImageDraw.Draw(disco).ellipse((6, 6, D * 4 - 6, D * 4 - 6), fill=255)
    disco = disco.resize((D, D), Image.LANCZOS)
    moneda = Image.new("RGBA", (D, D), CREAM)
    moneda.putalpha(disco)
    tinta = Image.new("RGBA", (D, D), PLUM_DEEP)
    tinta.putalpha(ImageChops.multiply(mascara, disco))
    moneda.alpha_composite(tinta)

    # Wordmark como en el hero: Cinzel 700 con 0,02em de espaciado y «’27» en Corinthia a 1,2em.
    tam = 50 * ESC
    cinzel = ImageFont.truetype(fuente("Cinzel"), tam)
    cinzel.set_variation_by_axes([700])
    corinthia = ImageFont.truetype(fuente("Corinthia"), int(tam * 1.2))
    hueco = 18 * ESC
    ancho = D + hueco + sum(cinzel.getlength(c) + 0.02 * tam for c in "HackUC3M") + 0.04 * tam + corinthia.getlength("’27")
    x_fin = (w - ancho) / 2
    texto = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dibujo = ImageDraw.Draw(texto)
    x, cy = x_fin + D + hueco, h // 2
    for letra in "HackUC3M":
        dibujo.text((x, cy), letra, font=cinzel, fill=CREAM, anchor="lm")
        x += cinzel.getlength(letra) + 0.02 * tam
    dibujo.text((x + 0.04 * tam, cy + 0.06 * tam), "’27", font=corinthia, fill=CREAM, anchor="lm")

    lienzo = fondo.copy()
    lienzo.alpha_composite(texto)
    lienzo.alpha_composite(moneda, (round(x_fin), (h - D) // 2))
    # 32 colores sin tramado: la banda es plana y así pesa una fracción del PNG a color completo.
    lienzo.convert("RGB").quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
        OUT / "cabecera.png", optimize=True)

OUT.mkdir(parents=True, exist_ok=True)
cabecera()
entintar(RAIZ / "public/grabados/vinetas/floron.png", PLUM, 150).save(OUT / "floron.png", optimize=True)
entintar(RAIZ / "public/grabados/vinetas/remate.png", INK, 64).save(OUT / "remate.png", optimize=True)
for f in sorted(OUT.iterdir()):
    print(f.name, f.stat().st_size // 1024, "KB")
