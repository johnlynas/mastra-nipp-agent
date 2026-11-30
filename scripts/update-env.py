"""Update nipp-management-agent/.env: port 3001->3002, append RAG section (idempotent)."""
import re
from pathlib import Path

p = Path("/Users/johnlynas/dev/nipp-management-agent/.env")
text = p.read_text()

# Port: agent now runs on 3002 (portal :3000, MCP :4112, this agent :3002)
text = re.sub(r"(?m)^PORT=3001\s*$", "PORT=3002", text)

rag_block = """
# ── RAG: NI property legislation ────────────────────────────────────
# Embedding model served by Ollama (no "ollama/" prefix; added in code)
EMBEDDING_MODEL=nomic-embed-text
# Must match the embedding model's output dimension
EMBEDDING_DIMENSIONS=768
# Vector index name inside mastra.db
RAG_INDEX_NAME=ni_legislation
# Pre-chunked legislation corpus (JSONL: {text, metadata})
LEGISLATION_SOURCE_PATH=/Users/johnlynas/agent_training/ni_legislation_chunks.jsonl
# LLM reranker over retrieved candidates (true/false)
RERANKER_ENABLED=true
# Final number of chunks returned after reranking
RERANKER_TOP_K=5
# LibSQL database file for agent storage + vector index (default: <project>/mastra.db)
# MASTRA_DB_URL=file:/Users/johnlynas/dev/nipp-management-agent/mastra.db
"""

if "EMBEDDING_MODEL" not in text:
    text = text.rstrip("\n") + "\n" + rag_block
    p.write_text(text)
    print("appended RAG section")
else:
    p.write_text(text)
    print("RAG section already present")

print("PORT line now:", [l for l in text.splitlines() if l.startswith("PORT=")])
