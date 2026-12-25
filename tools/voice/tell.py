#!/usr/bin/env python3
"""Records the chapters of the history in the natural voices, for the branch `told`.

    node tools/voice/tell.mjs VOICE pieces.json
    python3 tools/voice/tell.py KOKORO VOICE pieces.json OUT [voice …]

KOKORO is the folder that tools/voice/pack.py takes too, VOICE the files of the branch `voice` (.cache/voice-…), OUT a clone of the branch
`told`. These recordings are made once, so they come from the whole model and not from the small one the page uses. A piece that is there
already is left as it is, and one whose text no longer exists is thrown away. Then the new commit goes into `TOLD` in build.py.
Needs onnxruntime, numpy and ffmpeg. An hour of speech takes about 35 minutes on two processors."""

import json, os, subprocess, sys

HZ = 24000
VOICES = ('af_heart', 'am_michael', 'bf_emma', 'bm_george')


def main(kokoro, voice, pieces, out, *voices):
    import numpy as np
    import onnxruntime as ort

    vocab = json.load(open(os.path.join(voice, 'list.json'), encoding='utf-8'))['vocab']
    P = json.load(open(pieces, encoding='utf-8'))
    V = np.load(os.path.join(kokoro, 'voices-v1.0.bin'))
    o = ort.SessionOptions()
    o.intra_op_num_threads = os.cpu_count()
    run = ort.InferenceSession(os.path.join(kokoro, 'kokoro-v1.0.onnx'), o, providers=['CPUExecutionProvider'])
    for who in voices or VOICES:
        d = os.path.join(out, who)
        os.makedirs(d, exist_ok=True)
        for f in os.listdir(d):
            if f[:-4] not in P:
                os.remove(os.path.join(d, f))
        for k, p in P.items():
            to = os.path.join(d, k + '.mp3')
            if os.path.exists(to):
                continue
            parts = []
            for s in p['gb' if who[0] == 'b' else 'us']:
                ids = [vocab[c] for c in s if c in vocab]
                a = run.run(
                    None,
                    {
                        'tokens': np.array([[0, *ids, 0]], dtype=np.int64),
                        'style': V[who][min(len(ids), 509)].reshape(1, 256).astype(np.float32),
                        'speed': np.ones(1, dtype=np.float32),
                    },
                )[0].reshape(-1)
                loud = np.flatnonzero(np.abs(a) > 0.008)
                parts += [a[max(0, loud[0] - 480) : loud[-1] + 1920], np.zeros(int(0.22 * HZ), dtype=np.float32)]
            x = (np.clip(np.concatenate(parts), -1, 1) * 32767).astype('<i2').tobytes()
            subprocess.run(
                [
                    'ffmpeg',
                    '-v',
                    'error',
                    '-y',
                    '-f',
                    's16le',
                    '-ar',
                    str(HZ),
                    '-ac',
                    '1',
                    '-i',
                    '-',
                    '-b:a',
                    '48k',
                    to + '.new.mp3',
                ],
                input=x,
                check=True,
            )
            os.rename(to + '.new.mp3', to)
        n = len(os.listdir(d))
        print(
            who,
            n,
            'pieces',
            round(sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d)) / 1e6, 1),
            'MB',
            flush=True,
        )


if __name__ == '__main__':
    if len(sys.argv) < 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
