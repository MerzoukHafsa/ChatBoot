interface LegalDocument {
  doc: string
  livre?: string
  partie?: string
  chapitre: string
  section?: string
  article: string
  contenu: string
  pages?: string
  index?: string
}

interface SearchResult {
  content: string
  source: string
  score: number
}

let documentsCache: LegalDocument[] | null = null

async function loadDocuments(): Promise<LegalDocument[]> {
  if (documentsCache) return documentsCache

  try {
    // Load all three CSV files
    const [cgiData, loiData, igocData] = await Promise.all([
      fetch(
        "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Code_General_Des_Impots_Articles-UQD9Rh8LeyrN8cNFsZxA9eqdNMwzGI.csv",
      ).then((r) => r.text()),
      fetch(
        "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/loi_articles-zal8YWUjlqn7VZNAsRKawjPK6ATrRw.csv",
      ).then((r) => r.text()),
      fetch(
        "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/IGOC_2024_articles_corrigee2-yNpNmCMiOCNILGS4CdYrG1KwBfnx5H.csv",
      ).then((r) => r.text()),
    ])

    const documents: LegalDocument[] = []

    // Parse CGI
    documents.push(...parseCSV(cgiData, "Code Général des Impôts"))

    // Parse Loi
    documents.push(...parseCSV(loiData, "Loi"))

    // Parse IGOC
    documents.push(...parseCSV(igocData, "IGOC 2024"))

    documentsCache = documents
    return documents
  } catch (error) {
    console.error("Error loading documents:", error)
    return []
  }
}

function parseCSV(csv: string, docType: string): LegalDocument[] {
  const lines = csv.split("\n")
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase())
  const documents: LegalDocument[] = []

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue

    const values = parseCSVLine(lines[i])
    const doc: LegalDocument = {
      doc: docType,
      chapitre: values[headers.indexOf("chapitre")] || values[headers.indexOf("titre")] || "",
      article: values[headers.indexOf("article")] || "",
      contenu: values[headers.indexOf("contenu")] || "",
      livre: values[headers.indexOf("livre")] || undefined,
      partie: values[headers.indexOf("partie")] || undefined,
      section: values[headers.indexOf("section")] || undefined,
      pages: values[headers.indexOf("pages")] || undefined,
      index: values[headers.indexOf("index")] || undefined,
    }

    if (doc.article && doc.contenu) {
      documents.push(doc)
    }
  }

  return documents
}

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ""
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]

    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === "," && !inQuotes) {
      result.push(current.trim().replace(/^"|"$/g, ""))
      current = ""
    } else {
      current += char
    }
  }

  result.push(current.trim().replace(/^"|"$/g, ""))
  return result
}

function calculateRelevance(query: string, document: LegalDocument): number {
  const queryLower = query.toLowerCase()
  const contentLower = document.contenu.toLowerCase()
  const articleLower = document.article.toLowerCase()
  const chapterLower = document.chapitre.toLowerCase()

  let score = 0

  // Exact phrase match (highest priority)
  if (contentLower.includes(queryLower)) score += 20

  // Article title match
  if (articleLower.includes(queryLower)) score += 15

  // Chapter/section match
  if (chapterLower.includes(queryLower)) score += 10

  // Word matches with better weighting
  const queryWords = queryLower.split(/\s+/).filter((w) => w.length > 2)
  queryWords.forEach((word) => {
    // Count occurrences in content
    const contentMatches = (contentLower.match(new RegExp(`\\b${word}\\b`, "g")) || []).length
    score += contentMatches * 3

    // Bonus for matches in article title
    if (articleLower.includes(word)) score += 5
  })

  // Bonus for documents that are more specific (shorter content = more focused)
  if (document.contenu.length < 500) score += 2
  if (document.contenu.length < 200) score += 3

  return score
}

export async function searchLegalDocuments(query: string, limit = 5): Promise<SearchResult[]> {
  const documents = await loadDocuments()

  const scored = documents
    .map((doc) => ({
      doc,
      score: calculateRelevance(query, doc),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  return scored.map((item) => ({
    content: `${item.doc.doc} - ${item.doc.article}\n${item.doc.contenu}`,
    source: `${item.doc.article} (${item.doc.doc})`,
    score: item.score,
  }))
}
