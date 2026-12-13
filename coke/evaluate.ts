import * as fs from "fs";

interface TestCase {
    id: number;
    query: string;
    gold_chunk_ids: number[];
    gold_answer: string;
    generated_answer?: string;  // NEW: Add generated answer
    cited_chunk_ids?: number[];  // NEW: Chunks the model cited
}

interface EmbeddingItem {
    content: string;
    embedding: number[];
    metadata: any;
}

// Load files
function loadEmbeddings(): EmbeddingItem[] {
    return JSON.parse(fs.readFileSync("embeddings.json", "utf-8"));
}

function loadTestData(): TestCase[] {
    return JSON.parse(fs.readFileSync("test_data.json", "utf-8"));
}

// Search function
function searchChunks(query: string, k: number = 5): number[] {
    const embeddings = loadEmbeddings();
    const queryLower = query.toLowerCase();

    const results = embeddings
        .map((item, index) => {
            const contentLower = item.content.toLowerCase();
            let score = 0;

            if (query.match(/^\d+$/)) {
                if (contentLower.includes(`section ${query}`) ||
                    contentLower.includes(`${query}.`)) {
                    score += 10;
                }
            }

            if (contentLower.includes(queryLower)) {
                score += 5;
            }

            const queryWords = queryLower.split(" ");
            queryWords.forEach(word => {
                if (word.length > 3 && contentLower.includes(word)) {
                    score += 1;
                }
            });

            return { index, score };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, k)
        .map(item => item.index);

    return results;
}

// A. RETRIEVAL METRICS
function recallAtK(retrieved: number[], gold: number[], k: number): number {
    const topK = retrieved.slice(0, k);
    const hasMatch = gold.some(id => topK.includes(id));
    return hasMatch ? 1 : 0;
}

function reciprocalRank(retrieved: number[], gold: number[]): number {
    for (let i = 0; i < retrieved.length; i++) {
        if (gold.includes(retrieved[i])) {
            return 1 / (i + 1);
        }
    }
    return 0;
}

// B. GENERATION METRICS

// B1. Citation Precision
function citationPrecision(cited: number[], gold: number[]): number {
    if (cited.length === 0) return 0;
    const correct = cited.filter(id => gold.includes(id)).length;
    return correct / cited.length;
}

// B2. Citation Recall
function citationRecall(cited: number[], gold: number[]): number {
    if (gold.length === 0) return 0;
    const correct = cited.filter(id => gold.includes(id)).length;
    return correct / gold.length;
}

// B3. Citation F1
function citationF1(precision: number, recall: number): number {
    if (precision + recall === 0) return 0;
    return 2 * (precision * recall) / (precision + recall);
}

// B4. Unigram Overlap (simple BLEU-like)
function unigramOverlap(generated: string, gold: string): number {
    const genTokens = generated.toLowerCase().split(/\s+/);
    const goldTokens = gold.toLowerCase().split(/\s+/);

    const goldSet = new Set(goldTokens);
    let matches = 0;

    genTokens.forEach(token => {
        if (goldSet.has(token)) matches++;
    });

    return genTokens.length > 0 ? matches / genTokens.length : 0;
}

// B5. Hallucination Detection (simple rule-based)
function detectHallucination(generated: string, retrievedChunks: string[]): boolean {
    const genLower = generated.toLowerCase();

    // Extract section numbers from generated answer
    const sectionMatches = genLower.match(/section\s+(\d+)/g) || [];

    if (sectionMatches.length === 0) return false;

    // Check if all mentioned sections exist in retrieved chunks
    const retrievedText = retrievedChunks.join(" ").toLowerCase();

    for (const match of sectionMatches) {
        if (!retrievedText.includes(match)) {
            return true;  // Hallucination detected!
        }
    }

    return false;
}

// Main evaluation
function main() {
    console.log("📊 COMPLETE RAG EVALUATION FOR IPC LEGAL ASSISTANT");
    console.log("=".repeat(70) + "\n");

    const testCases = loadTestData();
    const embeddings = loadEmbeddings();

    const results = {
        // A. Retrieval metrics
        recall_at_1: [] as number[],
        recall_at_3: [] as number[],
        recall_at_5: [] as number[],
        mrr: [] as number[],

        // B. Generation metrics
        citation_precision: [] as number[],
        citation_recall: [] as number[],
        citation_f1: [] as number[],
        unigram_overlap: [] as number[],
        hallucinations: 0
    };

    testCases.forEach(test => {
        console.log(`\n${"─".repeat(70)}`);
        console.log(`Query ${test.id}: "${test.query}"`);
        console.log(`${"─".repeat(70)}`);

        // Retrieve chunks
        const retrieved = searchChunks(test.query, 5);
        console.log(`Gold chunks:      [${test.gold_chunk_ids.join(", ")}]`);
        console.log(`Retrieved chunks: [${retrieved.join(", ")}]`);

        // A. Retrieval metrics
        const r1 = recallAtK(retrieved, test.gold_chunk_ids, 1);
        const r3 = recallAtK(retrieved, test.gold_chunk_ids, 3);
        const r5 = recallAtK(retrieved, test.gold_chunk_ids, 5);
        const mrr = reciprocalRank(retrieved, test.gold_chunk_ids);

        console.log(`\n📍 A. Retrieval Quality:`);
        console.log(`   Recall@1: ${r1} | Recall@3: ${r3} | Recall@5: ${r5} | MRR: ${mrr.toFixed(3)}`);

        results.recall_at_1.push(r1);
        results.recall_at_3.push(r3);
        results.recall_at_5.push(r5);
        results.mrr.push(mrr);

        // B. Generation metrics (if available)
        if (test.generated_answer && test.cited_chunk_ids) {
            const citPrec = citationPrecision(test.cited_chunk_ids, test.gold_chunk_ids);
            const citRec = citationRecall(test.cited_chunk_ids, test.gold_chunk_ids);
            const citF1 = citationF1(citPrec, citRec);
            const overlap = unigramOverlap(test.generated_answer, test.gold_answer);

            const retrievedTexts = retrieved.map(id => embeddings[id].content);
            const hasHallucination = detectHallucination(test.generated_answer, retrievedTexts);

            console.log(`\n📝 B. Generation Quality:`);
            console.log(`   Cited chunks: [${test.cited_chunk_ids.join(", ")}]`);
            console.log(`   Citation Precision: ${citPrec.toFixed(3)}`);
            console.log(`   Citation Recall: ${citRec.toFixed(3)}`);
            console.log(`   Citation F1: ${citF1.toFixed(3)}`);
            console.log(`   Unigram Overlap: ${overlap.toFixed(3)}`);
            console.log(`   Hallucination: ${hasHallucination ? "⚠️ YES" : "✅ NO"}`);

            results.citation_precision.push(citPrec);
            results.citation_recall.push(citRec);
            results.citation_f1.push(citF1);
            results.unigram_overlap.push(overlap);
            if (hasHallucination) results.hallucinations++;
        } else {
            console.log(`\n📝 B. Generation Quality: ⚠️ No generated answer provided`);
        }
    });

    // Calculate averages
    const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    console.log("\n" + "=".repeat(70));
    console.log("📈 FINAL AGGREGATE METRICS");
    console.log("=".repeat(70));

    console.log("\nA. Retrieval Quality:");
    console.log(`   Recall@1:  ${(avg(results.recall_at_1) * 100).toFixed(1)}%`);
    console.log(`   Recall@3:  ${(avg(results.recall_at_3) * 100).toFixed(1)}%`);
    console.log(`   Recall@5:  ${(avg(results.recall_at_5) * 100).toFixed(1)}%`);
    console.log(`   MRR:       ${avg(results.mrr).toFixed(3)}`);

    if (results.citation_precision.length > 0) {
        console.log("\nB. Generation Quality:");
        console.log(`   Citation Precision: ${avg(results.citation_precision).toFixed(3)}`);
        console.log(`   Citation Recall:    ${avg(results.citation_recall).toFixed(3)}`);
        console.log(`   Citation F1:        ${avg(results.citation_f1).toFixed(3)}`);
        console.log(`   Unigram Overlap:    ${avg(results.unigram_overlap).toFixed(3)}`);
        console.log(`   Hallucinations:     ${results.hallucinations}/${testCases.length} queries`);
    }

    console.log("=".repeat(70));

    // Save complete results
    const finalResults = {
        timestamp: new Date().toISOString(),
        retrieval_metrics: {
            "Recall@1": `${(avg(results.recall_at_1) * 100).toFixed(1)}%`,
            "Recall@3": `${(avg(results.recall_at_3) * 100).toFixed(1)}%`,
            "Recall@5": `${(avg(results.recall_at_5) * 100).toFixed(1)}%`,
            "MRR": avg(results.mrr).toFixed(3)
        },
        generation_metrics: results.citation_precision.length > 0 ? {
            "Citation Precision": avg(results.citation_precision).toFixed(3),
            "Citation Recall": avg(results.citation_recall).toFixed(3),
            "Citation F1": avg(results.citation_f1).toFixed(3),
            "Unigram Overlap": avg(results.unigram_overlap).toFixed(3),
            "Hallucinations": `${results.hallucinations}/${testCases.length}`
        } : "Not evaluated (no generated answers provided)",
        test_cases: testCases.length
    };

    fs.writeFileSync("complete_evaluation_results.json", JSON.stringify(finalResults, null, 2));
    console.log("\n✅ Complete results saved to complete_evaluation_results.json\n");
}

main();
