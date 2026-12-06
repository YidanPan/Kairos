"""Export the Kairos desktop icons from the editable SVG using the locked Tauri CLI."""

import argparse
import copy
import struct
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "src-tauri" / "icons"
MASTER = ICONS / "kairos-icon.svg"
SVG = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG)
WINDOWS_SIZES = (32, 16, 24, 48, 64, 128, 256)
MAC_CHUNKS = {
    b"icp4": 16, b"icp5": 32, b"icp6": 64, b"ic07": 128, b"ic08": 256,
    b"ic09": 512, b"ic10": 1024, b"ic11": 32, b"ic12": 64,
    b"ic13": 256, b"ic14": 512,
}
PREVIEW_SIZES = (1024, 256, 128, 64, 32, 16)
SMALL_MARKS = {
    16: ([5, 9, 13, 17, 21, 25], 37, 22, 10),
    24: ([3, 6, 9, 12, 15, 18, 21, 24], 28, 20, 6),
    32: ([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26], 22, 13, 5),
}


def source_for(master, platform, size):
    source = copy.deepcopy(master)
    if platform == "macos":
        # Keep the artwork inside the macOS icon grid, with one rounded tile.
        tile_size = 0.875 if size == 16 else 824 / 1024
        x, y, width, height = map(float, source.attrib["viewBox"].split())
        inset = (width / tile_size - width) / 2
        source.set("viewBox", f"{x - inset} {y - inset} {width + 2 * inset} {height + 2 * inset}")

    if size in SMALL_MARKS:
        keep, tick_width, letter_width, extension = SMALL_MARKS[size]
        group = source.find(f".//{{{SVG}}}g[@id='ticks']")
        letter = source.find(f".//{{{SVG}}}path[@id='letter']")
        group.set("stroke-width", str(tick_width))
        letter.set("stroke", letter.attrib["fill"])
        letter.set("stroke-width", str(letter_width))
        letter.set("stroke-linejoin", "round")
        for index, mark in enumerate(list(group)):
            if index not in keep:
                group.remove(mark)
            else:
                x1, y1, x2, y2 = map(float, mark.attrib["d"][1:].split())
                dx = (x2 - x1) * extension / 30
                dy = (y2 - y1) * extension / 30
                mark.set("d", f"M{x1 - dx:.2f} {y1 - dy:.2f} {x2 + dx:.2f} {y2 + dy:.2f}")
                if size == 16:
                    channels = bytes.fromhex(mark.attrib["stroke"][1:])
                    copper = (216, 174, 144)
                    blended = [round(value * 0.74 + tint * 0.26) for value, tint in zip(channels, copper)]
                    mark.set("stroke", "#" + bytes(blended).hex())
    return source


def render(master, platform, size, scratch):
    path = scratch / f"{platform}-{size}.svg"
    ET.ElementTree(source_for(master, platform, size)).write(path, encoding="utf-8")
    output = scratch / f"{platform}-{size}"
    subprocess.run(
        ["node", ROOT / "node_modules/@tauri-apps/cli/tauri.js", "icon",
         path, "--output", output, "--png", str(size)],
        cwd=ROOT, check=True,
    )
    png = output / f"{size}x{size}.png"
    with Image.open(png) as image:
        if image.size != (size, size) or image.mode != "RGBA" or image.getpixel((0, 0))[3] != 0:
            raise ValueError(f"Expected a transparent {size}px RGBA PNG: {platform}")
    return png


def write_ico(path, renders):
    directory = bytearray(struct.pack("<HHH", 0, 1, len(WINDOWS_SIZES)))
    data = bytearray()
    start = 6 + len(WINDOWS_SIZES) * 16
    for size in WINDOWS_SIZES:
        png = renders[size].read_bytes()
        dimension = size % 256
        directory += struct.pack("<BBBBHHII", dimension, dimension, 0, 0, 1, 32, len(png), start + len(data))
        data += png
    path.write_bytes(directory + data)


def write_icns(path, renders):
    data = bytearray()
    for kind, size in MAC_CHUNKS.items():
        png = renders[size].read_bytes()
        data += struct.pack(">4sI", kind, len(png) + 8) + png
    path.write_bytes(struct.pack(">4sI", b"icns", len(data) + 8) + data)


def write_preview(path, windows, macos):
    sheet = Image.new("RGB", (1000, 440), "#efebe6")
    draw = ImageDraw.Draw(sheet)
    draw.text((28, 20), "KAIROS / DESKTOP ICONS", fill="#252322", font_size=22)
    draw.text((28, 52), "Each tile is displayed at 120 px. Use the export dimensions shown below.", fill="#544b44", font_size=14)
    for row, (name, renders) in enumerate((("Windows", windows), ("macOS", macos))):
        top = 98 + row * 164
        draw.text((28, top + 55), name, fill="#252322", font_size=15)
        for column, size in enumerate(PREVIEW_SIZES):
            left = 137 + column * 137
            with Image.open(renders[size]) as image:
                resample = Image.Resampling.NEAREST if size <= 64 else Image.Resampling.LANCZOS
                tile = image.resize((120, 120), resample)
                sheet.paste(tile, (left, top), tile)
            draw.text((left + 60, top + 132), f"{size} px", anchor="mt", fill="#544b44", font_size=14)
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ICONS)
    parser.add_argument("--preview", type=Path, default=ROOT / "src-tauri/target/app-icon-preview.png")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    master = ET.parse(MASTER).getroot()
    with TemporaryDirectory(prefix="kairos-icons-") as directory:
        scratch = Path(directory)
        windows = {size: render(master, "windows", size, scratch) for size in sorted(set(WINDOWS_SIZES) | {1024})}
        macos = {size: render(master, "macos", size, scratch) for size in sorted(set(MAC_CHUNKS.values()))}
        write_ico(args.output / "icon.ico", windows)
        write_icns(args.output / "icon.icns", macos)
        for filename, renders, size in (
            ("icon.png", windows, 1024),
            ("32x32.png", windows, 32),
            ("128x128.png", windows, 128),
            ("128x128@2x.png", windows, 256),
            ("icon-macos.png", macos, 32),
        ):
            (args.output / filename).write_bytes(renders[size].read_bytes())
        write_preview(args.preview, windows, macos)


if __name__ == "__main__":
    main()
