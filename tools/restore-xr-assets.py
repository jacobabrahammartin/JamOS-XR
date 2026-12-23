"""Restore exact authored manifest assets; never substitute or overwrite models."""
import hashlib
import json
import re
import struct
import sys
import zipfile
from pathlib import Path
from urllib.parse import unquote

root = Path(__file__).resolve().parents[1]
manifest = root / 'site/src/xr/assets/JamOSXRAssetManifest.js'
sources = re.findall(r"src:\s*'([^']+)'", manifest.read_text())
report = {'restored': [], 'pending': []}
with zipfile.ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None, 'Corrupt archive'
    for source in sources:
        relative = unquote(source).removeprefix('./').lstrip('/')
        assert relative.startswith('assets/xr/') and '..' not in Path(relative).parts
        destination = root / 'site' / relative
        if relative not in archive.namelist():
            report['pending'].append(relative)
            continue
        data = archive.read(relative)
        magic, version, length = struct.unpack_from('<4sII', data)
        assert (magic, version, length) == (b'glTF', 2, len(data)), relative
        json_length, json_kind = struct.unpack_from('<II', data, 12)
        assert json_kind == 0x4E4F534A, relative
        document = json.loads(data[20:20 + json_length])
        assert document.get('meshes'), relative
        external = [entry['uri'] for group in ('buffers', 'images') for entry in document.get(group, []) if 'uri' in entry and not entry['uri'].startswith('data:')]
        assert not external, f'Unrestored GLB dependencies: {relative}: {external}'
        if destination.exists():
            assert destination.read_bytes() == data, f'Existing model differs: {relative}'
        else:
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
        report['restored'].append({'path': relative, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'meshes': len(document['meshes'])})
print(json.dumps(report, indent=2))
