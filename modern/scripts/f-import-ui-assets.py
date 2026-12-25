"""Verify the pinned GPT preview and extract its raster assets without changing IDs."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import struct
from zipfile import ZipFile

PIN = '7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0'
ROOT = 'akimono-standard-050330-ui/'
SCENE = re.compile(r'preview-assets/shop-c/(?:characters/c-s(?:[0-9]|1[01])|props/(?:garbage|gold|mailbox|newspaper)|scene/shop-c-(?:background|counter-front))\.png')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def dimensions(data, name):
    if name.endswith('.png') and data[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR':
        return struct.unpack('>II', data[16:24])
    if name.endswith('.gif') and data[:6] in (b'GIF87a', b'GIF89a'):
        return struct.unpack('<HH', data[6:10])
    raise ValueError('unsupported raster: ' + name)


def inspect(archive):
    with archive.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != PIN:
            raise ValueError('preview SHA-256 mismatch')
    with ZipFile(archive) as z:
        names = z.namelist()
        if len(names) != len(set(names)):
            raise ValueError('duplicate archive member')
        inventory = json.loads(z.read(ROOT + 'image-inventory.json'))
        coverage = json.loads(z.read(ROOT + 'coverage.json'))
        assets = {}
        for name, entry in inventory.items():
            if not re.fullmatch(r'(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:png|gif)', name):
                raise ValueError('invalid image path: ' + name)
            path = 'image/' + name
            data = z.read(ROOT + path)
            if digest(data) != entry['sha256'] or dimensions(data, path) != (entry['width'], entry['height']):
                raise ValueError('image mismatch: ' + path)
            assets[path] = data
        for path in names:
            if path.startswith(ROOT) and SCENE.fullmatch(path[len(ROOT):]):
                name = path[len(ROOT):]
                data = z.read(path)
                dimensions(data, name)
                assets[name] = data
        for n in range(1, 80):
            if dimensions(assets[f'image/item-no-{n}.png'], '.png') != (32, 32):
                raise ValueError('item size mismatch')
        for n in range(1, 26):
            if dimensions(assets[f'image/kao/kao{n}.png'], '.png') != (48, 48):
                raise ValueError('portrait size mismatch')
        for name in ('logo.gif', 'bg.gif', 'mark.png', 'wall.png', 'preview-assets/map/grass.png'):
            data = z.read(ROOT + name)
            dimensions(data, name)
            assets[name] = data
        if len(inventory) != 275 or len(coverage) != 64 or len(assets) != 298:
            raise ValueError('preview count mismatch')
        for name in coverage:
            member = 'index.html' if name == 'home' else name + '.html'
            if ROOT + member not in names:
                raise ValueError('missing HTML: ' + member)
        return assets


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--private-output', type=Path, help='new directory outside the repository')
    mode.add_argument('--repo-output', action='store_true', help='import the approved pinned GPT rasters into modern/local-ui/assets')
    args = parser.parse_args()
    assets = inspect(args.archive)
    repo = Path(__file__).resolve().parents[2]
    if args.repo_output:
        parent = repo / 'modern' / 'local-ui'
        if parent.resolve() != parent or not parent.is_dir():
            raise ValueError('invalid local-ui directory')
        output = parent / 'assets'
    elif args.private_output:
        output = args.private_output.resolve()
        if output.is_relative_to(repo):
            raise ValueError('private output must be outside repository')
    else:
        output = None
    if output is not None:
        output.mkdir(mode=0o755 if args.repo_output else 0o700, parents=False, exist_ok=False)
        for name, data in sorted(assets.items()):
            target = output.joinpath(*PurePosixPath(name).parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('xb') as stream:
                stream.write(data)
        if args.repo_output:
            manifest = {
                'sourceArchiveSha256': PIN,
                'provenance': 'User-confirmed GPT-generated web images, approved for this project',
                'assets': {
                    name: {'sha256': digest(data), 'width': dimensions(data, name)[0],
                           'height': dimensions(data, name)[1]}
                    for name, data in sorted(assets.items())
                },
            }
            with (output / 'manifest.json').open('x', encoding='utf-8') as stream:
                json.dump(manifest, stream, ensure_ascii=False, indent=2)
                stream.write('\n')
    print(f'PIN verified: 275 inventory images, 18 scene images, 4 root images, 1 map image; {len(assets)} raster files; 64 page records')


if __name__ == '__main__':
    main()
