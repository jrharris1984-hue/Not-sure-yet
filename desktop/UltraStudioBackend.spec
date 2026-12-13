# PyInstaller specification for the local desktop backend.
from pathlib import Path
from PyInstaller.utils.hooks import collect_submodules

root = Path(SPECPATH).parent
backend = root / 'backend'
datas = []
for name in ('seed_workflows', 'wardrobe_set_catalog.json', 'everyday_wardrobe_catalog.json', 'character_vibe_options.json'):
    source = backend / name
    if source.exists(): datas.append((str(source), name))

a = Analysis([str(Path(SPECPATH) / 'backend_entry.py')], pathex=[str(backend), str(Path(SPECPATH))], datas=datas, hiddenimports=collect_submodules('backend'), excludes=['tkinter'])
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, a.binaries, a.datas, name='UltraStudioBackend', console=False)
