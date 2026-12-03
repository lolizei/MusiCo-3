"""Extract a local release ZIP portably, refusing paths outside the target."""
import pathlib
import sys
import zipfile

archive, destination = map(pathlib.Path, sys.argv[1:])
destination = destination.resolve()
with zipfile.ZipFile(archive) as source:
    for entry in source.infolist():
        name = pathlib.PurePosixPath(entry.filename.replace('\\', '/'))
        if name.is_absolute() or '..' in name.parts or ':' in entry.filename:
            raise ValueError('Unsafe archive path')
    source.extractall(destination)
