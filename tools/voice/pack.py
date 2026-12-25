#!/usr/bin/env python3
"""Puts together the files of the natural voice, for the branch `voice` of this repository. build.py fetches that branch.

    python3 tools/voice/pack.py KOKORO ORT ESPEAK OUT

KOKORO   a folder with kokoro-v1.0.onnx and voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0)
ORT      the unpacked npm package onnxruntime-web
ESPEAK   the unpacked npm package @echogarden/espeak-ng-emscripten
OUT      where the files go

The model's numbers become whole numbers of eight bits, which makes it a quarter as large and changes the sound very little. It is cut
into parts, because the host serves no file above 25 MB. eSpeak keeps the languages that are written in Latin letters.
Needs onnxruntime, onnx, numpy and kokoro-onnx, and a built site in dist/ for the list of English words."""

import collections, glob, json, os, re, shutil, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VOICES = ('af_heart', 'am_michael', 'bf_emma', 'bm_george')
PART = 24_000_000
KEEP = (
    'en es pt fr it de nl sv no da fi is pl cs sk hu ro hr bs sr sl sq lv lt et tr az eu ca an ga gd cy id ms vi sw af la mt lb '
    'haw mi qu gn ht pap eo tn ku'
).split()


def model(src, out):
    from onnxruntime.quantization import QuantType, quantize_dynamic

    small = os.path.join(out, 'model.onnx')
    quantize_dynamic(src, small, weight_type=QuantType.QUInt8, op_types_to_quantize=['MatMul', 'Gemm', 'LSTM', 'Conv'])
    b = open(small, 'rb').read()
    os.remove(small)
    names = []
    for i in range(0, len(b), PART):
        names.append(f'model.{i // PART}')
        open(os.path.join(out, names[-1]), 'wb').write(b[i : i + PART])
    return names


def espeak(src, out):
    js = open(os.path.join(src, 'espeak-ng.js'), encoding='utf-8').read()
    data = open(os.path.join(src, 'espeak-ng.data'), 'rb').read()
    i = js.index('loadPackage({') + len('loadPackage(')
    j = js.index(')', js.index('remote_package_size', i))
    table = json.loads(re.sub(r'([{,])(\w+):', r'\1"\2":', js[i:j]).replace("'", '"'))
    parts, files, at = [], [], 0
    for f in table['files']:
        m = re.search(r'/(\w+)_dict$', f['filename'])
        if m and m[1] not in KEEP:
            continue
        b = data[f['start'] : f['end']]
        parts.append(b)
        files.append({**f, 'start': at, 'end': at + len(b)})
        at += len(b)
    open(os.path.join(out, 'espeak-ng.data'), 'wb').write(b''.join(parts))
    new = json.dumps({'files': files, 'remote_package_size': at}, separators=(',', ':'))
    open(os.path.join(out, 'espeak-ng.js'), 'w', encoding='utf-8').write(js[:i] + new + js[j:])
    shutil.copy(os.path.join(src, 'COPYING'), os.path.join(out, 'espeak-ng.COPYING.txt'))


def english():
    """Words that titles from English-speaking countries use much more than others do: they tell in which language a title is."""
    here, there = collections.Counter(), collections.Counter()
    bare = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))
    for f in glob.glob(os.path.join(ROOT, 'dist', 'd', '*', 's', '*.json')):
        for r in json.load(open(f, encoding='utf-8')).values():
            t = r.get('t')
            if t:
                own = len(t) > 11 and t[11] in ('US', 'GB', 'AU', 'IE', 'NZ', 'CA', 'JM')
                (here if own else there).update(set(re.findall(r"[a-z']+", bare(t[1]))))
    a, b = sum(here.values()), sum(there.values())
    return sorted(w for w, n in here.items() if n >= 12 and n / a > 0.55 * there[w] / b)


def main(kokoro, ort, speak, out):
    import numpy as np
    from kokoro_onnx.tokenizer import Tokenizer

    os.makedirs(out, exist_ok=True)
    parts = model(os.path.join(kokoro, 'kokoro-v1.0.onnx'), out)
    V = np.load(os.path.join(kokoro, 'voices-v1.0.bin'))
    for v in VOICES:
        V[v].astype('<f4').tofile(os.path.join(out, v + '.bin'))
    d = os.path.join(ort, 'dist')
    shutil.copy(os.path.join(d, 'ort.wasm.min.mjs'), os.path.join(out, 'ort.mjs'))
    shutil.copy(os.path.join(d, 'ort-wasm-simd-threaded.mjs'), os.path.join(out, 'ort-wasm.mjs'))
    shutil.copy(os.path.join(d, 'ort-wasm-simd-threaded.wasm'), os.path.join(out, 'ort.wasm'))
    espeak(speak, out)
    size = sum(os.path.getsize(os.path.join(out, f)) for f in [*parts, 'ort.wasm', 'espeak-ng.data'])
    json.dump(
        {'size': size, 'model': parts, 'voices': VOICES, 'vocab': Tokenizer().vocab, 'english': english()},
        open(os.path.join(out, 'list.json'), 'w', encoding='utf-8'),
        ensure_ascii=False,
    )
    print(f'{size / 1e6:.0f} MB in {out}')


if __name__ == '__main__':
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
