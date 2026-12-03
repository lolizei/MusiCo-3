"""Inspect source ZIP names without extracting private content or logging paths."""
import pathlib
import re
import stat
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as archive:
    for info in archive.infolist():
        parts = info.filename.replace('\\', '/').lower().split('/')
        forbidden = {'.git', '.local-tools', 'local-state', 'local-backups', 'save-backups', 'saves', 'userdata', 'crashdumps'}
        unsafe = (info.filename.startswith(('/', '\\')) or '..' in parts or
                  bool(re.match(r'^[a-zA-Z]:', info.filename)) or
                  stat.S_ISLNK(info.external_attr >> 16) or
                  any(p in forbidden or p == '.env' or p.startswith('.env.') and p != '.env.example' or p.startswith('owner-provided-') or
                      re.match(r'^(loginusers|config)\.vdf$|^ssfn\w*$|.*\.(log|dmp|trace|bak|orig)$', p)
                      for p in parts) or
                  any(p == 'cloud' and i + 1 < len(parts) and parts[i + 1] == 'users'
                      for i, p in enumerate(parts)))
        if unsafe:
            sys.exit('Source archive contains an unsafe path; review it locally.')
