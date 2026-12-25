# The natural voice

The files with which the site lets a listener's own device speak between the songs. `build.py` on the other branches copies them into the
site. They were put together by `tools/voice/pack.py`, which says from what.

| File | What | From | Licence |
| :- | :- | :- | :- |
| `model.0` to `model.3` | Kokoro 82M v1.0, its numbers rounded to eight bits, in four parts | hexgrad/Kokoro-82M, through thewh1teagle/kokoro-onnx | Apache 2.0 |
| `af_heart.bin`, `am_michael.bin`, `bf_emma.bin`, `bm_george.bin` | Four of its voices | the same | Apache 2.0 |
| `*.mp3` | One sentence in each of them | made with the files above | |
| `ort.mjs`, `ort-wasm.mjs`, `ort.wasm` | ONNX Runtime Web 1.31.1, which runs the model | microsoft/onnxruntime | MIT |
| `espeak-ng.js`, `espeak-ng.data` | eSpeak NG, which knows how words are read; of its languages those written in Latin letters | echogarden-project/espeak-ng, npm package @echogarden/espeak-ng-emscripten 0.3.5 | GPL 3.0, see `espeak-ng.COPYING.txt` |
| `list.json` | What is here, the signs the model reads, and words that tell an English title | `tools/voice/pack.py` | |
