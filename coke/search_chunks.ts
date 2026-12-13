import * as fs from "fs";

interface EmbeddingItem {
    content: string;
    embedding: number[];
    metadata: any;
}

// Load embeddings
function loadEmbeddings(filePath: string): EmbeddingItem[] {
    const data = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(data);
}

// Better search: look for section numbers and keywords
function searchChunks(query: string, k: number = 5): any[] {
    console.log(`🔍 Searching for: "${query}"`);

    const embeddings = loadEmbeddings("embeddings.json");
    const queryLower = query.toLowerCase();

    const results = embeddings
        .map((item, index) => {
            const contentLower = item.content.toLowerCase();
            let score = 0;

            // Check for exact section number (e.g., "302" or "section 302")
            if (query.match(/^\d+$/)) {
                // If query is just a number like "302"
                if (contentLower.includes(`section ${query}`) ||
                    contentLower.includes(`${query}.`)) {
                    score += 10;
                }
            }

            // Check for keyword matches
            if (contentLower.includes(queryLower)) {
                score += 5;
            }

            // Count how many words from query appear in content
            const queryWords = queryLower.split(" ");
            queryWords.forEach(word => {
                if (word.length > 3 && contentLower.includes(word)) {
                    score += 1;
                }
            });

            return {
                index,
                content: item.content,
                score
            };
        })
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)  // Sort by score (highest first)
        .slice(0, k);

    return results;
}

// MAIN: Test the search
function main() {
    const queries = [
        "302",           // Just the number
        "Section 302",   // Full name
        "murder",        // Keyword
        "379",           // Theft section
        "theft"          // Theft keyword
    ];

    for (const query of queries) {
        const results = searchChunks(query, 3);
        console.log(`\n📌 Query: "${query}"`);
        console.log(`Found ${results.length} chunks\n`);
        results.forEach((r, i) => {
            console.log(`  ${i + 1}. Chunk #${r.index} (score: ${r.score})`);
            console.log(`     "${r.content.substring(0, 100).replace(/\n/g, " ")}..."\n`);
        });
    }
}

main();