"""Build the 1200x630 link-preview images in public/og from the project covers.

Run after adding or changing a cover: python scripts/generate_og_images.py
The page metadata plugin (scripts/page-meta.js) picks up public/og/<page folder name>.jpg.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
COVERS = ROOT / "assets" / "images" / "v2-work" / "covers"
STORECRAFT = ROOT / "ecommerce demo gallery" / "e-commerce demo media assets" / "Revenue_Leak_Audit.webp"
OUTPUT = ROOT / "public" / "og"
SIZE = (1200, 630)
# Covers whose subject reaches the top edge: shown whole on their own background colour,
# because a centre crop would cut the part that explains the picture.
SHOW_WHOLE = {"aboutface-chatbot", "beautiful-md", "clear-skin", "retrieval-analytics"}


def edge_colour(image: Image.Image, x: int) -> tuple[int, ...]:
    return image.crop((x, 0, x + 1, image.height)).resize((1, 1), Image.Resampling.BOX).getpixel((0, 0))


def fit(image: Image.Image, whole: bool) -> Image.Image:
    width, height = SIZE
    ratios = (width / image.width, height / image.height)
    scale = min(ratios) if whole else max(ratios)
    image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
    left, top = (width - image.width) // 2, (height - image.height) // 2
    canvas = Image.new("RGB", SIZE, edge_colour(image, 0))
    if left > 0:
        canvas.paste(edge_colour(image, image.width - 1), (width // 2, 0, width, height))
    canvas.paste(image, (left, top))
    return canvas


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    sources = {path.name.removesuffix("-poster.webp"): path for path in COVERS.glob("*-poster.webp")}
    sources["storecraft"] = STORECRAFT
    for name, path in sorted(sources.items()):
        with Image.open(path) as image:
            fit(image.convert("RGB"), name in SHOW_WHOLE).save(OUTPUT / f"{name}.jpg", quality=84, optimize=True, progressive=True)


if __name__ == "__main__":
    main()
