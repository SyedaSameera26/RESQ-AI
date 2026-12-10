"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bot, Send, Sparkles, User } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { queryResqCopilot } from "@/lib/engines";
import { CopilotMessage } from "@/types/resq";
import { Card, PageHeader } from "@/components/ui/Primitives";

const SUGGESTED_QUESTIONS = [
  "Which incident needs the highest priority?",
  "Which supplies are running low?",
  "How many vehicles are available?",
  "Which relief orders await approval?",
  "Explain the recommended resource allocation.",
  "Summarise current emergency operations.",
];

export default function CopilotPage() {
  const { state } = useResq();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: "CPL-INIT",
      role: "assistant",
      content:
        "Hello! I am **RESQ Copilot** (Demo Mode). Ask me about active incident priorities, low-stock alerts, available fleet vehicles, pending approvals, or operational summaries — every answer is derived deterministically from your current demo state.",
      timestamp: new Date().toISOString(),
      citations: [{ label: "Command Centre", href: "/" }],
    },
  ]);

  const askQuestion = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: CopilotMessage = {
      id: `USR-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const reply = queryResqCopilot(trimmed, state);
    const botMsg: CopilotMessage = {
      id: `BOT-${Date.now() + 1}`,
      role: "assistant",
      content: reply.content,
      citations: reply.citations,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="RESQ Copilot"
        subtitle="Operational Q&A grounded strictly in live demo records — never invents unavailable records."
        badge="DEMO COPILOT — RULES-BASED RESPONSES"
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Suggested Prompts */}
        <Card className="p-4 lg:col-span-1 h-fit space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            Suggested Questions
          </div>
          <div className="space-y-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askQuestion(q)}
                className="w-full text-left p-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-xs text-slate-200 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </Card>

        {/* Chat Thread */}
        <Card className="lg:col-span-3 flex flex-col h-[560px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "assistant" && (
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-cyan-400" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-900 border border-slate-800 text-slate-200"
                  }`}
                >
                  <div className="whitespace-pre-line">
                    {m.content.split("**").map((part, idx) =>
                      idx % 2 === 1 ? (
                        <strong key={idx} className="text-white font-semibold">
                          {part}
                        </strong>
                      ) : (
                        <span key={idx}>{part}</span>
                      )
                    )}
                  </div>
                  {m.citations && m.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3 pt-2 border-t border-slate-800">
                      {m.citations.map((c) => (
                        <Link
                          key={c.href + c.label}
                          href={c.href}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px]"
                        >
                          {c.label} →
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                {m.role === "user" && (
                  <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-slate-300" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="p-4 border-t border-slate-800 bg-slate-950/70 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask RESQ Copilot about incidents, stock, fleet, or pending approvals..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
