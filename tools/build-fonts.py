"""Subset the interface fonts to the characters the game actually uses.

    pip install fonttools brotli
    python tools/build-fonts.py <folder with the source fonts>

The source fonts come from github.com/google/fonts (all SIL OFL 1.1). Run this again
after adding interface text: tests/assets.test.js fails when a character is missing.
"""
import io
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ['index.html', 'game.js', 'campaign.js', 'meta.js', 'render.js', 'screens.js', 'main.js']
# Output name, source file, weight range to keep, Latin only.
FONTS = [
    ('text', 'NotoSansSC.ttf', (500, 900), False),
    ('display', 'QingKe.ttf', None, False),
    ('number', 'SairaCondensed.ttf', None, True),
    ('stencil', 'SairaStencil.ttf', None, True),
]


def main(folder):
    used = {c for name in SOURCES for c in (ROOT / name).read_text('utf8') if ord(c) >= 32}
    ascii_chars = {chr(i) for i in range(32, 127)}
    text = ''.join(sorted(used | ascii_chars))
    (ROOT / 'fonts/charset.txt').write_text(text + '\n', 'utf8')
    for name, source, weights, latin in FONTS:
        font = TTFont(folder / source)
        options = subset.Options(layout_features=['kern', 'locl', 'mark', 'mkmk'], hinting=False,
                                 name_IDs=[0, 1, 2, 4, 6, 13, 14], notdef_outline=True)
        cut = subset.Subsetter(options)
        cut.populate(text=''.join(sorted(ascii_chars)) if latin else text)
        cut.subset(font)
        if weights:
            font = instancer.instantiateVariableFont(font, {'wght': weights})
        # The OFL reserves some original names, so a modified copy carries its own.
        for record in font['name'].names:
            if record.nameID in (1, 4):
                record.string = 'Blood Tide ' + name
            elif record.nameID == 6:
                record.string = 'BloodTide-' + name
        font.flavor = 'woff2'
        out = io.BytesIO()
        font.save(out)
        path = ROOT / 'fonts' / (name + '.woff2')
        path.write_bytes(out.getvalue())
        print(path.name, len(out.getvalue()) // 1024, 'KB')


main(Path(sys.argv[1]))
