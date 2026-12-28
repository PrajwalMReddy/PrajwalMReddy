"""
Makes speech-voices/, the Kannada voice the Library reads aloud with (src/utils/speech/speech.worker.js).

It is Meta's MMS voice as converted by onnx-community. In that file 12 steps of the text encoder add their
padding on one side only, so it fails on every text; here they get it on both sides, as in Meta's own model.
The licence (CC BY-NC 4.0) is for non-commercial use. The folder is not in git, and deploys need a copy.

    pip install onnx
    python scripts/build-voices.py
"""
import os
import urllib.request

import onnx

SOURCE = 'https://huggingface.co/onnx-community/mms-tts-kan-ONNX/resolve/main/'
FOLDER = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'speech-voices', 'mms-tts-kan')
MODEL = 'onnx/model_quantized.onnx'

os.makedirs(os.path.join(FOLDER, 'onnx'), exist_ok=True)
for name in ['config.json', 'tokenizer.json', 'tokenizer_config.json', MODEL]:
    urllib.request.urlretrieve(SOURCE + name, os.path.join(FOLDER, name))

path = os.path.join(FOLDER, MODEL)
model = onnx.load(path)
fixed = 0
for node in model.graph.node:
    if 'text_encoder' in node.name and 'feed_forward' in node.name:
        for attribute in node.attribute:
            if attribute.name == 'pads' and list(attribute.ints) == [1, 0]:
                attribute.ints[:] = [1, 1]
                fixed += 1
if fixed != 12:
    raise SystemExit(f'Expected 12 steps to put right, found {fixed}: the published file has changed')
onnx.save(model, path)
print('Saved', FOLDER)
