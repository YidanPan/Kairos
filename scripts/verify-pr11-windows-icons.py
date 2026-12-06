"""Render Windows icon groups directly from PE resources without executing the binaries."""
from ctypes import WINFUNCTYPE, WinDLL, c_size_t, c_void_p, string_at
from ctypes import wintypes
from io import BytesIO
from pathlib import Path
import hashlib
import struct
import sys

from PIL import Image, ImageDraw, ImageFont

kernel = WinDLL("kernel32", use_last_error=True)
callback_type = WINFUNCTYPE(wintypes.BOOL, c_void_p, c_void_p, c_void_p, c_size_t)
kernel.LoadLibraryExW.argtypes = [wintypes.LPCWSTR, c_void_p, wintypes.DWORD]
kernel.LoadLibraryExW.restype = c_void_p
kernel.EnumResourceNamesW.argtypes = [c_void_p, c_void_p, callback_type, c_size_t]
kernel.EnumResourceNamesW.restype = wintypes.BOOL
kernel.FindResourceW.argtypes = [c_void_p, c_void_p, c_void_p]
kernel.FindResourceW.restype = c_void_p
kernel.SizeofResource.argtypes = [c_void_p, c_void_p]
kernel.SizeofResource.restype = wintypes.DWORD
kernel.LoadResource.argtypes = [c_void_p, c_void_p]
kernel.LoadResource.restype = c_void_p
kernel.LockResource.argtypes = [c_void_p]
kernel.LockResource.restype = c_void_p
kernel.FreeLibrary.argtypes = [c_void_p]


def resource(module, name, kind):
    entry = kernel.FindResourceW(module, name, kind)
    assert entry, f"PE resource {kind}/{name} missing"
    address = kernel.LockResource(kernel.LoadResource(module, entry))
    return string_at(address, kernel.SizeofResource(module, entry))


def icon_groups(path):
    flags_load_as_data_and_images = 0x22
    module = kernel.LoadLibraryExW(str(path.resolve()), None, flags_load_as_data_and_images)
    assert module, f"Cannot map PE file {path}"
    groups = []

    @callback_type
    def read_group(handle, kind, name, context):
        groups.append(resource(handle, name, kind))
        return 1

    try:
        assert kernel.EnumResourceNamesW(module, 14, read_group, 0), f"No PE icon groups in {path}"
        icons = []
        for group in groups:
            reserved, kind, frame_count = struct.unpack_from("<HHH", group)
            assert (reserved, kind) == (0, 1)
            frames = {}
            for number in range(frame_count):
                width, height, colors, reserved, planes, bits, length, icon_id = struct.unpack_from(
                    "<BBBBHHIH", group, 6 + number * 14
                )
                frame = resource(module, icon_id, 3)
                directory = struct.pack("<HHHBBBBHHII", 0, 1, 1, width, height, colors, reserved, planes, bits, length, 22)
                icon = Image.open(BytesIO(directory + frame)).convert("RGBA")
                frames[icon.size] = icon
            icons.append(frames)
        return icons
    finally:
        kernel.FreeLibrary(module)


def main():
    output, application, setup, *uninstall = map(Path, sys.argv[1:])
    output.mkdir(parents=True, exist_ok=True)
    source = Image.open("src-tauri/icons/icon.ico").ico
    binaries = [application, setup, *uninstall]
    headings = ["Packaged Kairos EXE", "NSIS setup EXE", "NSIS uninstall EXE"]
    proof = Image.new("RGB", (280 * len(binaries), 270), "#ece9e4")
    draw = ImageDraw.Draw(proof)
    font = ImageFont.load_default(size=18)

    sizes = source.sizes()
    for column, path in enumerate(binaries):
        groups = icon_groups(path)
        assert len(groups) == 1, f"{path} has {len(groups)} icon groups"
        frames = groups[0]
        assert set(frames) == sizes, f"{path} contains unexpected sizes: {set(frames)}"
        for size, frame in frames.items():
            assert frame.tobytes() == source.getimage(size).convert("RGBA").tobytes(), (
                f"{path} resource differs at {size}"
            )
        largest = frames[max(sizes)]
        largest.save(output / ("windows-" + ("app", "setup", "uninstall")[column] + "-icon.png"))
        draw.text((column * 280 + 18, 14), headings[column], font=font, fill="#222222")
        draw.rounded_rectangle((column * 280 + 18, 45, (column + 1) * 280 - 18, 250), radius=12, fill="#f7f5f2")
        resized = largest.resize((160, 160), Image.Resampling.LANCZOS)
        proof.paste(resized, (column * 280 + 60, 65), resized)
        with path.open("rb") as binary:
            digest = hashlib.file_digest(binary, "sha256").hexdigest()
        print(f"{path.name}: verifies {sorted(sizes)}; SHA-256 {digest}")

    proof.save(output / "windows-built-icons.png")


if __name__ == "__main__":
    main()

