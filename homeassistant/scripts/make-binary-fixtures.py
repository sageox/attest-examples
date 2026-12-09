#!/usr/bin/env python3
"""Generate the binary fixtures under tests/bdd/acceptance/fixtures/.

    python3 scripts/make-binary-fixtures.py

Every byte comes from the arithmetic below (standard library only), so the
files have no outside source; NOTICE.md lists them. Output is deterministic:
running it again rewrites identical files.

The scenarios only need files a browser and Home Assistant accept: an image
that decodes, and a sound that plays for a few seconds. Media players in the
suite report the 8 seconds, so keep the tones that long.
"""
import math
import pathlib
import struct
import wave
import zlib

FIXTURES = pathlib.Path(__file__).resolve().parent.parent / "tests" / "bdd" / "acceptance" / "fixtures"
SAMPLE_RATE = 8000
SECONDS = 8


def tone(name, notes):
    """8-bit mono PCM: the notes in turn, each fading out, repeated to fill the length."""
    frames = bytearray()
    note_frames = SAMPLE_RATE // 2
    for i in range(SAMPLE_RATE * SECONDS):
        hertz = notes[(i // note_frames) % len(notes)]
        fade = 1 - (i % note_frames) / note_frames
        frames.append(128 + round(48 * fade * math.sin(2 * math.pi * hertz * i / SAMPLE_RATE)))
    with wave.open(str(FIXTURES / name), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(1)
        out.setframerate(SAMPLE_RATE)
        out.writeframes(bytes(frames))


def png(name, width, height, pixel):
    """An 8-bit RGB PNG whose pixels come from pixel(x, y) -> (r, g, b)."""
    rows = b"".join(b"\x00" + bytes(channel for x in range(width) for channel in pixel(x, y)) for y in range(height))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    (FIXTURES / name).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def house(x, y):
    """Sky, a lawn, and a block with a roof: a picture, not a photograph."""
    if y >= 70:
        return (88, 140, 84)
    if 50 <= x < 110 and 40 <= y < 70:
        return (70, 60, 50) if 74 <= x < 86 and y >= 52 else (214, 196, 160)
    if 20 <= y < 40 and abs(x - 80) <= (y - 20) * 2:
        return (150, 70, 60)
    return (150, 190, 230)


def test_card(x, y):
    bars = [(255, 255, 255), (255, 255, 0), (0, 255, 255), (0, 255, 0), (255, 0, 255), (255, 0, 0), (0, 0, 255), (0, 0, 0)]
    return bars[x * len(bars) // 160]


def portrait(x, y):
    """A plain avatar: a head and shoulders in one color on another."""
    head = (x - 48) ** 2 + (y - 38) ** 2 <= 18**2
    shoulders = (x - 48) ** 2 + (y - 104) ** 2 <= 40**2
    return (245, 245, 245) if head or shoulders else (60, 110, 170)


tone("doorbell-chime.wav", [660, 520])
tone("morning-chime.wav", [440, 550, 660, 880])
png("house-front.png", 160, 90, house)
png("harness-test-card.png", 160, 90, test_card)
png("profile-picture.png", 96, 96, portrait)
