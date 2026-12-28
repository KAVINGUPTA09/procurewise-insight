import { request } from "./client";

export type ChatHistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

export type ChatSource = string | Record<string, unknown>;

export type ProcurementChatResponse = {
  answer: string;
  sources?: ChatSource[];
  used_structured_data?: boolean;
};

export function askProcurementChat(
  analysisId: number,
  query: string,
  chatHistory: ChatHistoryMessage[],
): Promise<ProcurementChatResponse> {
  return request<ProcurementChatResponse>("/chat/ask", {
    method: "POST",
    body: {
      query,
      analysis_id: analysisId,
      chat_history: chatHistory,
    },
  });
}
