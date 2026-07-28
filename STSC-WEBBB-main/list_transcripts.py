import json
import glob
import os

paths = glob.glob("/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/*/logs/transcript_full.jsonl") + \
        glob.glob("/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/*/.system_generated/logs/transcript_full.jsonl")

print("Found transcript files:", len(paths))
for path in paths:
    print(path)
