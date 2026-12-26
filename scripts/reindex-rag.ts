import 'dotenv/config';
import { reindexSaathiKnowledgeBase } from '../server/saathiRag.ts';

async function main() {
  console.log('[Saathi RAG] Building knowledge base and generating embeddings...');
  const summary = await reindexSaathiKnowledgeBase();
  console.log('[Saathi RAG] Re-index complete:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(
    '[Saathi RAG] Re-index failed:',
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
