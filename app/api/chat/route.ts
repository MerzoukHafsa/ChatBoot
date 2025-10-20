import OpenAI from "openai";
import { searchLegalDocuments } from "@/lib/rag-search";

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY, // Assure-toi que la clé est définie
});

export async function POST(request: Request) {
  try {
    const { message, history } = await request.json();

    if (!message || typeof message !== "string") {
      return Response.json({ error: "Message invalide" }, { status: 400 });
    }

    // Recherche des documents juridiques pertinents
    const searchResults = await searchLegalDocuments(message);
    const sources = searchResults.map((r) => r.source);

    const response = await generateLegalResponse(message, searchResults, history || []);

    const sourcesHeader = Buffer.from(JSON.stringify(sources.slice(0, 3))).toString("base64");

    return Response.json(
      {
        message: response,
        sources: sources.slice(0, 3),
      },
      {
        headers: {
          "X-Sources-Base64": sourcesHeader,
          "Content-Type": "application/json; charset=utf-8",
        },
      },
    );
  } catch (error) {
    console.error("Chat error:", error);
    return Response.json({ error: "Erreur lors du traitement de votre demande" }, { status: 500 });
  }
}

async function generateLegalResponse(
  query: string,
  searchResults: any[],
  history: ConversationMessage[],
): Promise<string> {
  if (searchResults.length === 0) {
    return `Je n'ai pas trouvé d'informations pertinentes dans la base de données juridique marocaine pour votre question: "${query}". 
Veuillez reformuler votre question ou consulter directement les documents juridiques marocains.`;
  }

  const context = searchResults
    .map((result) => `Source: ${result.source}\n${result.content}`)
    .join("\n\n---\n\n");

  const conversationContext = history
    .map((msg) => `${msg.role === "user" ? "Utilisateur" : "Assistant"}: ${msg.content}`)
    .join("\n\n");

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Tu es un assistant juridique expert en droit marocain.
Tu dois répondre aux questions en te basant UNIQUEMENT sur les documents juridiques fournis.
Réponds en français, de manière claire et structurée.

IMPORTANT:
- Commence directement par la réponse (2-3 lignes max)
- Utilise des tirets pour les points clés, les articles pertinents et les conseils pratiques
- Ne pas utiliser de titres markdown comme ### ou **
- Termine par les sources utilisées
- Sois concis et direct, évite les répétitions
- Limite chaque citation d'article à 150 caractères max
- Si l'information n'est pas dans les documents, dis-le clairement
- Utilise le contexte de la conversation précédente pour les questions de suivi`,
        },
        {
          role: "user",
          content: `Historique de la conversation:
${conversationContext || "Aucun historique"}

Question actuelle: ${query}

Documents juridiques pertinents:
${context}

Réponds en suivant le format demandé.`,
        },
      ],
    });

    return completion.choices[0].message?.content || generateBasicResponse(query, searchResults);
  } catch (error) {
    console.error("AI generation error:", error);
    return generateBasicResponse(query, searchResults);
  }
}

function generateBasicResponse(query: string, searchResults: any[]): string {
  let response = `Basé sur la recherche dans la base de données juridique marocaine, voici les informations pertinentes:\n\n`;

  searchResults.forEach((result) => {
    response += `- ${result.content}\n`;
  });

  if (searchResults.length > 0) {
    response += `\nSources : ${searchResults.map((r) => r.source).join(", ")}\n`;
  }

  return response;
}
