import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bot, BrainCircuit, GitBranch, Mail, ShieldAlert, SlidersHorizontal } from "lucide-react";

import { askCopilot, getAgentPipeline, getExplainability, getNegotiation, getRiskAnalysis, runWhatIf } from "@/api/b2b";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";

export const Route = createFileRoute("/intelligence/$analysisId")({ component: IntelligencePage });

const defaults = { price: 35, delivery: 20, compliance: 25, warranty: 10, past_rating: 10 };

/* -------------------------------------------------------------
   Zero-Dependency Custom Markdown & Table Parser
   ------------------------------------------------------------- */
function formatBold(text: string) {
  if (!text) return "";
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function CopilotResponseViewer({ text }: { text: string }) {
  if (!text) return null;

  // Check if response contains table format (| col1 | col2 |)
  if (text.includes("|")) {
    const rawParts = text.split(/(?:\|\|\s*|(?<=\|)\s*\n)/);
    const beforeTable: string[] = [];
    const tableRows: string[][] = [];
    const afterTable: string[] = [];
    let isParsingTable = false;
    let finishedTable = false;

    rawParts.forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;

      const cells = trimmed
        .split("|")
        .map((c) => c.trim())
        .filter((c) => c.length > 0 && !c.match(/^[-:\s]+$/));

      if (cells.length >= 2) {
        isParsingTable = true;
        tableRows.push(cells);
      } else if (!isParsingTable) {
        beforeTable.push(trimmed.replace(/^[:\s|]+|[:\s|]+$/g, ""));
      } else {
        finishedTable = true;
        afterTable.push(trimmed.replace(/^[:\s|]+|[:\s|]+$/g, ""));
      }
    });

    if (tableRows.length >= 2) {
      const headers = tableRows[0];
      const rows = tableRows.slice(1);

      return (
        <div className="space-y-4 text-xs sm:text-sm leading-relaxed">
          {beforeTable.length > 0 && (
            <p className="text-muted-foreground leading-relaxed">
              {formatBold(beforeTable.join(" "))}
            </p>
          )}

          <div className="overflow-x-auto rounded-xl border border-border/80 bg-background/60 shadow-sm">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-muted/70 border-b border-border text-primary font-semibold">
                <tr>
                  {headers.map((h, i) => (
                    <th key={i} className="p-3 font-semibold uppercase tracking-wider text-primary">
                      {formatBold(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-muted/30 transition-colors">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="p-3 text-muted-foreground align-top leading-relaxed">
                        {formatBold(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {afterTable.length > 0 && (
            <p className="text-muted-foreground leading-relaxed">
              {formatBold(afterTable.join(" "))}
            </p>
          )}
        </div>
      );
    }
  }

  // Fallback for regular text or numbered lists
  const normalized = text
    .replace(/\s+(\d+\.\s+\*\*)/g, "\n\n$1")
    .replace(/\s+(\d+\.\s+)/g, "\n\n$1");

  const paragraphs = normalized.split("\n\n").filter((p) => p.trim().length > 0);

  return (
    <div className="space-y-3 text-xs sm:text-sm leading-relaxed">
      {paragraphs.map((para, pIdx) => {
        const isListItem = /^\d+\.\s+/.test(para.trim());

        if (isListItem) {
          const match = para.match(/^(\d+\.)\s+(.*)/s);
          const num = match ? match[1] : "";
          const content = match ? match[2] : para;

          return (
            <div
              key={pIdx}
              className="flex items-start gap-3 rounded-lg border border-border/60 bg-background/50 p-3"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {num.replace(".", "")}
              </span>
              <div className="min-w-0 flex-1 text-muted-foreground">
                {formatBold(content)}
              </div>
            </div>
          );
        }

        return (
          <p key={pIdx} className="text-muted-foreground">
            {formatBold(para)}
          </p>
        );
      })}
    </div>
  );
}

function IntelligencePage() {
  const { analysisId } = Route.useParams();
  const [weights, setWeights] = useState(defaults);
  const [question, setQuestion] = useState("Why was the winning vendor selected?");
  const risk = useQuery({ queryKey: ["risk", analysisId], queryFn: () => getRiskAnalysis(analysisId) });
  const explain = useQuery({ queryKey: ["explain", analysisId], queryFn: () => getExplainability(analysisId) });
  const negotiation = useQuery({ queryKey: ["negotiation", analysisId], queryFn: () => getNegotiation(analysisId) });
  const pipeline = useQuery({ queryKey: ["pipeline", analysisId], queryFn: () => getAgentPipeline(analysisId) });
  const whatIf = useMutation({ mutationFn: () => runWhatIf(analysisId, weights) });
  const copilot = useMutation({ mutationFn: () => askCopilot(analysisId, question) });

  return (
    <AppShell
      title={`Decision Intelligence #${analysisId}`}
      description="What-if simulation, explainable scoring, risk signals and AI copilot"
    >
      <div className="grid gap-6 xl:grid-cols-2">
        {/* What-if scoring simulator */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="size-5" /> What-if scoring simulator
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {Object.entries(weights).map(([key, value]) => (
              <div key={key}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="capitalize">{key.replace("_", " ")}</span>
                  <span>{value}%</span>
                </div>
                <Slider
                  value={[value]}
                  max={100}
                  step={1}
                  onValueChange={([v]) => setWeights((w) => ({ ...w, [key]: v ?? 0 }))}
                />
              </div>
            ))}
            <Button onClick={() => whatIf.mutate()} disabled={whatIf.isPending}>
              {whatIf.isPending ? "Simulating..." : "Simulate ranking"}
            </Button>
            {whatIf.data && (
              <div className="rounded-lg border p-3 text-sm bg-muted/20">
                <p>Simulated winner: <b>{whatIf.data.best_vendor}</b></p>
                <p>Winner changed: <b>{whatIf.data.winner_changed ? "Yes" : "No"}</b></p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ProcureMind Copilot */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="size-5 text-primary" /> ProcureMind Copilot
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="min-h-24 w-full rounded-lg border bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              placeholder="Ask why a vendor won, why another lost, or what the main risk is..."
            />
            <Button onClick={() => copilot.mutate()} disabled={copilot.isPending}>
              {copilot.isPending ? "Analyzing..." : "Ask analysis"}
            </Button>

            {copilot.data?.answer && (
              <div className="rounded-xl border border-border/70 bg-background/50 p-4 max-h-[380px] overflow-y-auto">
                <CopilotResponseViewer text={copilot.data.answer} />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Risk & fraud signals */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5" /> Risk & fraud signals
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{risk.data?.note}</p>
            {(risk.data?.flags ?? []).map((f, i) => (
              <div key={i} className="rounded-lg border p-3 bg-muted/20">
                <div className="flex justify-between gap-3">
                  <b className="text-sm">{f.vendor}</b>
                  <span className="text-xs uppercase font-semibold text-amber-500">{f.severity}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{f.message}</p>
              </div>
            ))}
            {risk.data && risk.data.risk_count === 0 && (
              <p className="text-sm text-muted-foreground">No rule-based risk flags found.</p>
            )}
          </CardContent>
        </Card>

        {/* Negotiation AI */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="size-5" /> Negotiation AI
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-medium text-foreground">{negotiation.data?.vendor}</p>
            <ul className="space-y-2 text-sm">
              {(negotiation.data?.suggestions ?? []).map((s) => (
                <li key={s} className="text-muted-foreground">• {s}</li>
              ))}
            </ul>
            {negotiation.data?.email_draft && (
              <pre className="whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-xs font-mono text-muted-foreground">
                {negotiation.data.email_draft}
              </pre>
            )}
          </CardContent>
        </Card>

        {/* Visible agent pipeline */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="size-5" /> Visible agent pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-7">
              {(pipeline.data?.pipeline ?? []).map((step, index) => (
                <div key={step.id} className="relative rounded-xl border p-3 bg-muted/10">
                  <p className="text-xs text-primary font-semibold">0{index + 1}</p>
                  <p className="mt-1 text-sm font-semibold">{step.name}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{step.output}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Explainable AI score drivers */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BrainCircuit className="size-5" /> Explainable AI score drivers
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {(explain.data?.vendors ?? []).map((v: any) => (
              <div key={v.vendor_name} className="rounded-xl border p-4 bg-muted/10">
                <div className="flex justify-between font-semibold">
                  <b>{v.vendor_name}</b>
                  <span className="text-primary">#{v.rank}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Final score: <b className="text-foreground">{v.final_score}</b>
                </p>
                <div className="mt-3 space-y-2">
                  {(v.contributions ?? []).map((c: any) => (
                    <div key={c.factor} className="flex justify-between text-xs text-muted-foreground">
                      <span>{c.label} ({c.weight_percent}%)</span>
                      <span className="font-medium text-foreground">{c.contribution}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
