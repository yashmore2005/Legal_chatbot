import * as fs from "fs";
import fetch from "node-fetch";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { pipeline } from "@xenova/transformers";
import { Document } from "@langchain/core/documents";

const pdfParse = require("pdf-parse");

const pdfUrl = "https://idntqisxqolohgyjvfiy.supabase.co/storage/v1/object/sign/data/indian-penal-code.pdf?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV9mYjQzMmExZS03NWUzLTQxMDgtYjg0YS02MjYxZDIxMWJlZjkiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJkYXRhL2luZGlhbi1wZW5hbC1jb2RlLnBkZiIsImlhdCI6MTc2MjI2MTY5OCwiZXhwIjoxNzkzNzk3Njk4fQ.gxcrKloLDCxfVQUR-9qkhIMPCsEKM81A3TaTSd6MorY";

async function fetchPdfText(url: string): Promise<string> {
    const res = await fetch(url);
    const buffer = Buffer.from(await res.arrayBuffer());
    const parsed = await pdfParse(buffer);
    return parsed.text;
}

async function main() {
    console.log("📄 Fetching IPC PDF...");
    const text = await fetchPdfText(pdfUrl);
    const doc = new Document({ pageContent: text, metadata: { source: "IPC" } });

    console.log("🔹 Splitting text into chunks...");
    const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 500, chunkOverlap: 50 });
    const chunks = await splitter.splitDocuments([doc]);
    console.log(`📦 Created ${chunks.length} chunks`);

    console.log("🧠 Loading local embedding model (all-MiniLM-L6-v2)...");
    const embedder = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");

    const results: any[] = [];
    for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        console.log(`Processing chunk ${i + 1}/${chunks.length}...`);

        const output = await embedder(chunk.pageContent, { pooling: "mean", normalize: true });
        const embedding = Array.from(output.data);

        results.push({
            content: chunk.pageContent,
            embedding,
            metadata: chunk.metadata,
        });
    }

    console.log("💾 Saving embeddings to embeddings.json...");
    fs.writeFileSync("embeddings.json", JSON.stringify(results, null, 2));

    console.log("✅ Done! embeddings.json created successfully.");
    console.log(`📊 Total chunks processed: ${results.length}/${chunks.length}`);
}

main().catch(console.error);
