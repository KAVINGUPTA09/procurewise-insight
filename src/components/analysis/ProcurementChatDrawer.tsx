import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  LoaderCircle,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";

import {
  askProcurementChat,
  type ChatHistoryMessage,
  type ChatSource,
  type ProcurementChatResponse,
} from "@/api/chat";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

type ChatEntry = ChatHistoryMessage & {
  id: number;
  error?: string | undefined;
  response?: ProcurementChatResponse;
};

type DisplaySource = {
  label: string;
  evidence?: string;
};

const STARTER_PROMPTS = [
  "Compare delivery days, warranty, and payment terms across all vendors.",
  "Why does this analysis require manual review?",
  "What are the payment terms and penalty clauses?",
];

function getStringField(
  source: Record<string, unknown>,
  fields: string[],
): string | undefined {
  for (const field of fields) {
    const value = source[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function toDisplaySources(sources: ChatSource[] | undefined): DisplaySource[] {
  return (sources ?? []).map((source, index) => {
    if (typeof source === "string") {
      return { label: source };
    }

    const label =
      getStringField(source, [
        "source",
        "file_name",
        "filename",
        "title",
        "name",
        "document",
      ]) ?? `Source ${index + 1}`;
    const evidence = getStringField(source, [
        "snippet",
        "context",
        "content",
        "text",
        "quote",
      ]);

    return evidence ? { label, evidence } : { label };
  });
}

function InlineMarkdown({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);

  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code key={index} className="rounded bg-muted px-1 py-0.5 text-xs">
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return <em key={index}>{part.slice(1, -1)}</em>;
        }
        return part;
      })}
    </>
  );
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableDivider(line: string): boolean {
  const cells = tableCells(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function MarkdownMessage({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index]?.trim() ?? "";
    if (!line) {
      index += 1;
      continue;
    }

    const divider = lines[index + 1];
    if (line.startsWith("|") && divider !== undefined && isTableDivider(divider)) {
      const headers = tableCells(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && lines[index]?.trim().startsWith("|")) {
        rows.push(tableCells(lines[index] ?? ""));
        index += 1;
      }
      blocks.push(
        <div key={`table-${index}`} className="overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-muted/70">
              <tr>
                {headers.map((header, cellIndex) => (
                  <th key={cellIndex} className="whitespace-nowrap px-3 py-2 font-semibold">
                    <InlineMarkdown text={header} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-t">
                  {headers.map((_, cellIndex) => (
                    <td key={cellIndex} className="px-3 py-2 align-top">
                      <InlineMarkdown text={row[cellIndex] ?? ""} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^#{1,3}\s/.test(line)) {
      const heading = line.replace(/^#{1,3}\s+/, "");
      blocks.push(
        <p key={`heading-${index}`} className="font-semibold text-foreground">
          <InlineMarkdown text={heading} />
        </p>,
      );
      index += 1;
      continue;
    }

    if (/^([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items: string[] = [];
      while (index < lines.length && /^([-*]|\d+\.)\s+/.test(lines[index]?.trim() ?? "")) {
        items.push((lines[index]?.trim() ?? "").replace(/^([-*]|\d+\.)\s+/, ""));
        index += 1;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List
          key={`list-${index}`}
          className={ordered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}
        >
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>
              <InlineMarkdown text={item} />
            </li>
          ))}
        </List>,
      );
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length) {
      const nextLine = lines[index]?.trim();
      const nextDivider = lines[index + 1];
      if (
        !nextLine ||
        /^#{1,3}\s|^([-*]|\d+\.)\s+/.test(nextLine) ||
        (nextLine.startsWith("|") &&
          nextDivider !== undefined &&
          isTableDivider(nextDivider))
      ) {
        break;
      }
      paragraph.push(nextLine);
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`}>
        {paragraph.map((part, partIndex) => (
          <span key={partIndex}>
            {partIndex > 0 && <br />}
            <InlineMarkdown text={part} />
          </span>
        ))}
      </p>,
    );
  }

  return <div className="space-y-3 break-words leading-6">{blocks}</div>;
}

function getResponsePayload(response: ProcurementChatResponse): {
  answer: string;
  sources: DisplaySource[];
  usedStructuredData: boolean;
} {
  if (typeof response.answer !== "string" || !response.answer.trim()) {
    throw new Error("The Copilot response did not include an answer.");
  }

  return {
    answer: response.answer,
    sources: toDisplaySources(response.sources),
    usedStructuredData: response.used_structured_data === true,
  };
}

function ChatMessageView({
  message,
  onRetry,
  retryDisabled,
}: {
  message: ChatEntry;
  onRetry: (messageId: number) => void;
  retryDisabled: boolean;
}) {
  const isUser = message.role === "user";
  const payload = isUser || message.error || !message.response
    ? undefined
    : getResponsePayload(message.response);

  return (
    <div className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
          isUser ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
        }`}
      >
        {isUser ? <MessageCircle className="size-4" /> : <Bot className="size-4" />}
      </div>
      <div
        className={`min-w-0 max-w-[88%] space-y-2 rounded-2xl px-4 py-3 text-sm ${
          isUser
            ? "rounded-tr-sm bg-primary text-primary-foreground"
            : "rounded-tl-sm border bg-card text-card-foreground"
        }`}
      >
        {payload ? (
          <>
            <MarkdownMessage text={payload.answer} />
            {payload.usedStructuredData &&
              !payload.answer.trim().toLowerCase().includes("no relevant information found in documents.") && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-400">
                <Check className="size-3" /> Live DB Scores
              </span>
            )}
            {payload.sources.length > 0 && (
              <div className="space-y-2 border-t pt-2">
                <p className="text-[11px] font-medium text-muted-foreground">Sources</p>
                <div className="flex flex-wrap gap-1.5">
                  {payload.sources.map((source, index) => (
                    <span
                      key={`${source.label}-${index}`}
                      className="max-w-full truncate rounded-full border bg-muted/50 px-2 py-1 text-[11px] text-muted-foreground"
                    >
                      {source.label}
                    </span>
                  ))}
                </div>
                {payload.sources.some((source) => source.evidence) && (
                  <details className="group rounded-lg border bg-background/40 p-2.5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium">
                      View evidence
                      <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground">
                      {payload.sources.map(
                        (source, index) =>
                          source.evidence && (
                            <blockquote key={index} className="border-l-2 border-primary/50 pl-2.5">
                              <span className="mb-1 block font-medium text-foreground">{source.label}</span>
                              {source.evidence}
                            </blockquote>
                          ),
                      )}
                    </div>
                  </details>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="whitespace-pre-wrap">{message.content}</p>
        )}
        {message.error && (
          <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <p className="text-destructive">{message.error}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onRetry(message.id)}
              disabled={retryDisabled}
            >
              <RotateCcw className="size-3.5" /> Retry
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProcurementChatDrawer({ analysisId }: { analysisId: string }) {
  const numericAnalysisId = Number(analysisId);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [isWaking, setIsWaking] = useState(false);
  const nextId = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isPending, isWaking]);

  async function submitQuestion(
    query: string,
    history: ChatHistoryMessage[],
    existingMessageId?: number,
  ) {
    if (isPending || !Number.isInteger(numericAnalysisId) || numericAnalysisId <= 0) return;

    const messageId = existingMessageId ?? ++nextId.current;
    setIsPending(true);
    setIsWaking(false);
    if (existingMessageId !== undefined) {
      setMessages((current) =>
        current.map((message) =>
          message.id === existingMessageId ? { ...message, error: undefined } : message,
        ),
      );
    } else {
      setMessages((current) => [...current, { id: messageId, role: "user", content: query }]);
    }

    const wakeTimer = window.setTimeout(() => setIsWaking(true), 5000);
    try {
      const response = await askProcurementChat(numericAnalysisId, query, history);
      const parsed = getResponsePayload(response);
      setMessages((current) => [
        ...current,
        {
          id: ++nextId.current,
          role: "assistant",
          content: parsed.answer,
          response: {
            answer: parsed.answer,
            ...(response.sources !== undefined ? { sources: response.sources } : {}),
            used_structured_data: parsed.usedStructuredData,
          },
        },
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The Copilot request failed.";
      setMessages((current) =>
        current.map((entry) => (entry.id === messageId ? { ...entry, error: message } : entry)),
      );
    } finally {
      window.clearTimeout(wakeTimer);
      setIsPending(false);
      setIsWaking(false);
    }
  }

  function getHistory(entries: ChatEntry[]): ChatHistoryMessage[] {
    return entries
      .filter((entry) => !entry.error)
      .map(({ role, content }) => ({ role, content }));
  }

  function handleSend(query = draft) {
    const trimmed = query.trim();
    if (!trimmed || isPending) return;
    setDraft("");
    void submitQuestion(trimmed, getHistory(messages));
  }

  function handleRetry(messageId: number) {
    const messageIndex = messages.findIndex((message) => message.id === messageId);
    const failedMessage = messages[messageIndex];
    if (!failedMessage || failedMessage.role !== "user" || !failedMessage.error) return;
    void submitQuestion(
      failedMessage.content,
      getHistory(messages.slice(0, messageIndex)),
      messageId,
    );
  }

  function clearChat() {
    setMessages([]);
    setDraft("");
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline">
          <Sparkles className="size-4" /> Ask Copilot
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex h-full w-full max-w-none flex-col gap-0 overflow-hidden p-0 sm:w-[min(100vw,32rem)] sm:max-w-[32rem]"
      >
        <SheetHeader className="border-b px-5 py-5 pr-14 text-left">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Bot className="size-5" />
            </div>
            <div>
              <SheetTitle className="text-base">Procurement Copilot</SheetTitle>
              <SheetDescription className="mt-0.5">Analysis #{analysisId}</SheetDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute right-12 top-4"
            onClick={clearChat}
            disabled={messages.length === 0 || isPending}
          >
            <Trash2 className="size-4" /> Clear Chat
          </Button>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-5">
          {messages.length === 0 ? (
            <div className="flex min-h-full flex-col justify-center gap-5">
              <div className="space-y-2 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Sparkles className="size-6" />
                </div>
                <h3 className="font-semibold">How can I help with this analysis?</h3>
                <p className="text-sm text-muted-foreground">
                  Ask about vendor comparisons, terms, scores, or review decisions.
                </p>
              </div>
              <div className="space-y-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    disabled={isPending}
                    className="w-full rounded-xl border bg-card/60 px-3.5 py-3 text-left text-sm transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <ChatMessageView
                key={message.id}
                message={message}
                onRetry={handleRetry}
                retryDisabled={isPending}
              />
            ))
          )}
          {isPending && (
            <div className="flex gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Bot className="size-4" />
              </div>
              <div className="space-y-2 rounded-2xl rounded-tl-sm border bg-card px-4 py-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin" /> Thinking…
                </div>
                {isWaking && (
                  <p className="text-xs text-muted-foreground">
                    Waking up server, this may take up to ~50s...
                  </p>
                )}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          className="border-t bg-background/80 p-4 sm:p-5"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <div className="flex items-end gap-2 rounded-2xl border bg-card p-2 focus-within:ring-2 focus-within:ring-ring/40">
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleSend();
                }
              }}
              aria-label="Message the procurement copilot"
              placeholder="Ask a question about this analysis..."
              rows={2}
              className="max-h-36 min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
              disabled={isPending}
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              disabled={isPending || !draft.trim() || !Number.isInteger(numericAnalysisId)}
            >
              <Send className="size-4" />
            </Button>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            Enter to send · Shift+Enter for a new line
          </p>
        </form>
      </SheetContent>
    </Sheet>
  );
}
