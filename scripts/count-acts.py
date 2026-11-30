import json, collections, os, sys

path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "data", "ni_legislation_chunks.jsonl")
acts = collections.Counter()
total_chars = 0
with open(path) as f:
    for line in f:
        d = json.loads(line)
        acts[d["metadata"]["act"]] += 1
        total_chars += len(d["text"])
print(f"total chunks: {sum(acts.values())}, total chars: {total_chars}")
for a, c in acts.most_common():
    print(c, a)
