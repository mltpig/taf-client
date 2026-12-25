"""Inspect VFXSmith sprite sheet exports offline. Never import into Creator.

python3 inspect_zip.py [--out EMPTY_DIRECTORY] one.zip [two.zip ...]
The JSON summary lists zero-based frame indices for the exported beat times.
Source fields are declarations. Only knownArchive indicates a byte-for-byte
match to a ZIP digest in the project's existing source manifest.
"""

import argparse
import bisect
import hashlib
import io
import json
import math
from pathlib import Path, PurePosixPath
import re
import stat
import struct
import sys
import zipfile
import zlib


MODU = Path(__file__).resolve().parent.parent.parent
MIB = 1024 * 1024
MAX_ZIP = 40 * MIB
MAX_PNG = 32 * MIB
MAX_JSON = 2 * MIB
MAX_OUTPUT = 128 * MIB
MAX_PIXELS = 4096 * 4096


def check(condition, message):
    if not condition:
        raise ValueError(message)


def number(value):
    return type(value) in (float, int) and math.isfinite(value)


def read_pair(data):
    """Read two bounded members, never extract ZIP paths or follow links."""
    # Limit the central directory before ZipFile allocates one object per entry.
    end = data.rfind(b'PK\x05\x06', max(0, len(data) - 65557))
    check(0 <= end <= len(data) - 22, 'missing ZIP directory')
    count, size = struct.unpack_from('<HI', data, end + 10)
    check(2 <= count <= 32 and size <= 65536, 'oversized or unsupported ZIP directory')
    pair, seen = {}, set()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        check(len(entries) == count, 'ZIP entry count mismatch')
        check(sum(e.file_size for e in entries) <= 36 * MIB, 'ZIP contents exceed 36 MiB')
        for entry in entries:
            name = entry.orig_filename
            parts = (name[:-1] if name.endswith('/') else name).split('/')
            check(name == entry.filename and not re.search(r'[\\:\x00-\x1f]', name)
                  and all(p not in ('', '.', '..') for p in parts),
                  'unsafe ZIP path')
            check(name.casefold() not in seen, 'duplicate ZIP member')
            seen.add(name.casefold())
            kind = stat.S_IFMT(entry.external_attr >> 16)
            check(not kind or kind == (stat.S_IFDIR if entry.is_dir() else stat.S_IFREG),
                  'ZIP contains a link or special file')
            check(not entry.flag_bits & 1 and entry.compress_type in
                  (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED), 'encrypted or unsupported ZIP member')
            check(entry.file_size <= 256 * max(1, entry.compress_size), 'excessive compression ratio')
            if entry.is_dir():
                continue
            path = PurePosixPath(name)
            ext = path.suffix.lower()
            limit = {'.png': MAX_PNG, '.json': MAX_JSON}.get(ext, MIB)
            check(entry.file_size <= limit, 'oversized ZIP member')
            with archive.open(entry) as src:
                blob = src.read(limit + 1)
            check(len(blob) == entry.file_size, 'truncated ZIP member')
            if ext in ('.png', '.json'):
                check(ext not in pair, 'expected exactly one sprite sheet and one JSON')
                pair[ext] = path, blob
    check(len(pair) == 2, 'missing PNG or JSON')
    image, png = pair['.png']
    meta, raw = pair['.json']
    check(image.parent == meta.parent, 'PNG and JSON must share a directory')
    return image.name, png, meta.name, raw


def png_size(data):
    """Validate non-interlaced RGBA8, CRCs and bounded scanline expansion."""
    check(data.startswith(b'\x89PNG\r\n\x1a\n'), 'invalid PNG signature')
    pos, chunks, decoded = 8, 0, 0
    stream = zlib.decompressobj()
    while pos + 12 <= len(data):
        length, tag = struct.unpack_from('>I4s', data, pos)
        end = pos + length + 8
        chunks += 1
        check(end + 4 <= len(data) and chunks <= 16384, 'invalid PNG chunk')
        check(zlib.crc32(data[pos + 4:end]) == struct.unpack_from('>I', data, end)[0],
              'PNG CRC mismatch')
        if chunks == 1:
            check(tag == b'IHDR' and length == 13, 'bad PNG header')
            w, h, depth, mode, comp, filt, interlace = struct.unpack_from('>IIBBBBB', data, pos + 8)
            check(0 < w <= 8192 and 0 < h <= 8192 and w * h <= MAX_PIXELS,
                  'invalid or oversized PNG dimensions')
            check((depth, mode, comp, filt, interlace) == (8, 6, 0, 0, 0), 'expected RGBA8 PNG')
            stride = 4 * w + 1
            expected = stride * h
        elif tag == b'IDAT':
            block = stream.decompress(data[pos + 8:end], expected - decoded + 1)
            check(not stream.unused_data and len(block) <= expected - decoded, 'excess PNG data')
            check(all(b <= 4 for b in block[(-decoded) % stride::stride]), 'bad PNG row filter')
            decoded += len(block)
        elif tag == b'IEND':
            check(length == 0 and end + 4 == len(data) and stream.eof and decoded == expected,
                  'invalid PNG end or scanline length')
            return [w, h]
        else:
            check(tag in (b'pHYs', b'sRGB', b'gAMA', b'cHRM', b'tIME'), 'unsupported PNG chunk')
        pos = end + 4
    raise ValueError('truncated PNG')


def unique_fields(pairs):
    obj = dict(pairs)
    check(len(obj) == len(pairs), 'duplicate JSON key')
    return obj


def describe(raw, image, size):
    doc = json.loads(raw.decode('utf-8-sig'), object_pairs_hook=unique_fields)
    frames, meta = doc['frames'], doc['meta']
    fx = meta['pixelfx']
    key = fx['id']
    check(re.fullmatch(r'[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_-]{1,100}', key), 'invalid effect ID')
    smith = re.fullmatch(r'smith/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}', key)
    source = (f'https://vfxsmith.com/effects/{key}/' if smith else
              f'https://github.com/patch-gg/pixelfx/blob/main/src/fx/{key}.js')
    check(meta['app'].rstrip('/') in ('https://vfxsmith.com', 'https://www.vfxsmith.com')
          and fx['source'] == source,
          'source URL or effect ID mismatch')
    check(meta['image'] == image and meta['format'] == 'RGBA8888'
          and meta['size'] == dict(w=size[0], h=size[1]), 'PNG and JSON mismatch')
    w, h = fx['frameSize']
    cols, n, fps = fx['columns'], fx['frames'], fx['fps']
    check(all(type(i) is int and i > 0 for i in (w, h, cols, n))
          and isinstance(frames, list) and n == len(frames) <= 4096, 'invalid frame dimensions or count')
    rows = (n + cols - 1) // cols
    check([w * cols, h * rows] == size, 'frame grid exceeds or disagrees with PNG')
    px, py = fx['pivot']
    check(number(px) and number(py) and 0 <= px <= w and 0 <= py <= h, 'pivot outside frame')
    check(number(fps) and 0 < fps <= 1000, 'invalid FPS')
    tag = key.split('/')[1]
    if smith:
        tag = re.sub('[^a-z0-9]+', '-', fx['name'].lower()).strip('-')
        check(tag and image.startswith(tag + '-v'), 'invalid Smith frame tag')
    check(meta['frameTags'] == [{'name': tag, 'from': 0, 'to': n-1, 'direction': 'forward'}],
          'frame tag or source name mismatch')
    ends, elapsed = [], 0
    for i, frame in enumerate(frames):
        rect = frame['frame']
        check(frame['rotated'] is False and frame['trimmed'] is False
              and all(type(v) is int for v in rect.values())
              and rect == dict(x=(i % cols) * w, y=(i // cols) * h, w=w, h=h)
              and frame['sourceSize'] == dict(w=w, h=h)
              and frame['spriteSourceSize'] == dict(x=0, y=0, w=w, h=h)
              and frame['filename'].endswith(' ' + str(i)), f'bad bounds or order at frame {i}')
        duration = frame['duration']
        check(type(duration) is int and duration > 0, f'bad duration at frame {i}')
        elapsed += duration
        check(abs(elapsed - (i+1) * 1000 / fps) <= 1, f'FPS mismatch at frame {i}')
        ends.append(elapsed)
    beats = fx.get('beatSeconds', [])
    check(isinstance(beats, list) and len(beats) <= 4096
          and all(number(b) and 0 <= b * 1000 <= elapsed + 1 for b in beats), 'invalid beat times')
    check(isinstance(fx['name'], str) and 0 < len(fx['name']) <= 256 and fx['name'].isprintable()
          and isinstance(fx.get('loop', False), bool), 'invalid effect name or loop')
    return dict(id=key, name=fx['name'], app=meta['app'], source=fx['source'], sheetSize=size,
                frameSize=[w, h], pivot=[px, py], columns=cols, rows=rows, frames=n, fps=fps,
                durationMs=elapsed, loop=fx.get('loop', False), beatSeconds=beats,
                beatFrames=[min(n - 1, bisect.bisect_right(ends, round(b * 1000))) for b in beats])


def inspect(path, known):
    check(path.is_file() and path.stat().st_size <= MAX_ZIP, 'expected a ZIP up to 40 MiB')
    with path.open('rb') as f:
        data = f.read(MAX_ZIP + 1)
    check(len(data) <= MAX_ZIP, 'ZIP exceeds 40 MiB')
    image, png, metadata, raw = read_pair(data)
    item = describe(raw, image, png_size(png))
    sha = hashlib.sha256(data).hexdigest()
    ref = known.get(item['id'].split('/')[1], {})
    item.update(zip=path.name, sha256=sha, knownArchive=sha == ref.get('sha256'),
                png=image, json=metadata)
    return item, png, raw


def destination(path):
    check(not path.is_symlink(), 'output cannot be a symlink')
    target = path.resolve()
    parts = [part.casefold() for part in target.parts]
    check(not {'assets', 'colour-proof'}.intersection(parts), 'protected assets or archive path')
    for folder in ('vfxsmith', 'ink-ensemble/freehand', 'ink-duet/art', 'hand-runtime/art'):
        base = (MODU / folder).resolve()
        check(parts[:len(base.parts)] != [p.casefold() for p in base.parts], 'protected archive path')
    check(not target.exists() or (target.is_dir() and not any(target.iterdir())),
          'output directory must be empty or new')
    return target


def save(out, report, pairs):
    out = destination(out)
    out.mkdir(parents=True, exist_ok=True)
    for i, (item, pair) in enumerate(zip(report['items'], pairs), 1):
        # Use only generated directory names and verified basenames. Keep
        # meta.image valid, even when several ZIPs use the same inner names.
        directory = out / f"{i:03d}-{item['id'].split('/')[1]}"
        directory.mkdir()
        for key, blob in zip(('png', 'json'), pair):
            with (directory / item[key]).open('xb') as f:
                f.write(blob)
        item['directory'] = directory.name
    with (out / 'manifest.json').open('x', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zips', nargs='+', type=Path, metavar='ZIP')
    parser.add_argument('--out', type=Path, help='new or empty folder for manifest.json and original PNG/JSON pairs')
    args = parser.parse_args()
    manifest = MODU / 'vfxsmith/sources.json'
    known = json.loads(manifest.read_text(encoding='utf-8')) if manifest.is_file() else {}
    items, errors, pairs = [], [], []
    retained = 0
    for path in args.zips:
        try:
            item, png, raw = inspect(path, known)
            if args.out:
                retained += len(png) + len(raw)
                check(retained <= MAX_OUTPUT, 'combined output exceeds 128 MiB')
                pairs.append((png, raw))
            items.append(item)
        except (ValueError, OSError, KeyError, TypeError, AttributeError, OverflowError, RecursionError,
                RuntimeError, EOFError, zipfile.BadZipFile, zlib.error, struct.error) as exc:
            errors.append(dict(zip=path.name, error=str(exc)))
    report = dict(ok=not errors, count=len(items), frames=sum(i['frames'] for i in items),
                  items=items, errors=errors)
    if args.out and report['ok']:
        try:
            save(args.out, report, pairs)
        except (ValueError, OSError, RuntimeError) as exc:
            report['ok'] = False
            errors.append(dict(output=str(args.out), error=str(exc)))
    json.dump(report, sys.stdout, ensure_ascii=False, indent=2)
    print()
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
