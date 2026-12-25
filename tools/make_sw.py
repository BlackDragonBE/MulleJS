"""
Write the service worker of a web root, and the table of its files.

    python tools/make_sw.py <root> <game id> [--exclude <folder>]

It writes `files.json` (`{"<path>": ["<hash>", <bytes>]}`, for the offline download) and `sw.js` (tools/sw.template.js
with the game id and the same table). Run it last: a later change of a file gives it a wrong hash.
"""
import argparse
import hashlib
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('root', type=Path)
    parser.add_argument('id')
    parser.add_argument('--exclude', help='folder below the root that belongs to another worker')
    args = parser.parse_args()
    files = {}
    for path in sorted(args.root.rglob('*')):
        name = path.relative_to(args.root).as_posix()
        if not path.is_file() or name in ('sw.js', 'files.json') or name.endswith(('.map', '.array.json')):
            continue
        if args.exclude and name.startswith(args.exclude.rstrip('/') + '/'):
            continue
        data = path.read_bytes()
        files[name] = [hashlib.sha256(data).hexdigest()[:10], len(data)]
    if 'index.html' not in files:
        raise SystemExit(f'no index.html in {args.root}')
    table = json.dumps(files, separators=(',', ':'))
    (args.root / 'files.json').write_text(table, encoding='utf-8')
    template = (Path(__file__).parent / 'sw.template.js').read_text(encoding='utf-8')
    (args.root / 'sw.js').write_text(template.replace('__ID__', args.id).replace('__FILES__', table), encoding='utf-8')
    print(f'{args.id}: {len(files)} files, {sum(size for _, size in files.values()) / 1e6:.0f} MB')


if __name__ == '__main__':
    main()
