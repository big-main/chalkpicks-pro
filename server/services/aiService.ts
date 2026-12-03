import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { ENV } from "../_core/env";
import { invokeLLM, type Message } from "../_core/llm";

// Lazy SDK clients — constructing OpenAI with an undefined apiKey throws at
// import time. Because this module is pulled in by the root tRPC router, that
// single missing env var would crash the ENTIRE server at boot instead of
// just failing AI requests. Fail per-call instead.
let _openai: OpenAI | null = null;
function openaiClient(): OpenAI {
  if (!_openai) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error(
        "OPENAI_API_KEY is not configured — AI analysis is unavailable."
      );
    }
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _openai;
}

let _anthropic: Anthropic | null = null;
function anthropicClient(): Anthropic {
  if (!_anthropic) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error(
        "ANTHROPIC_API_KEY is not configured — AI analysis is unavailable."
      );
    }
    _anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return _anthropic;
}

const isGatewayConfigured = () =>
  Boolean(ENV.litellmApiUrl && ENV.litellmApiKey);

async function gatewayText(
  messages: Message[],
  options: { model?: string; maxTokens?: number } = {}
): Promise<string> {
  const response = await invokeLLM({
    messages,
    ...(options.model ? { model: options.model } : {}),
    ...(options.maxTokens ? { maxTokens: options.maxTokens } : {}),
  });
  const content = response.choices[0]?.message.content;
  return typeof content === "string" ? content : JSON.stringify(content ?? "");
}

export interface PickAnalysisInput {
  sport: string;
  matchup: string;
  pickType: "moneyline" | "spread" | "over_under" | "player_prop";
  odds: number;
  reasoning?: string;
}

export interface PickAnalysisOutput {
  title: string;
  confidence: number;
  edge: number;
  analysis: string;
  recommendation: "strong_buy" | "buy" | "hold" | "sell" | "strong_sell";
}

/**
 * Generate AI-powered pick analysis using Claude for deep reasoning
 * and OpenAI for quick summaries
 */
export async function generatePickAnalysis(
  input: PickAnalysisInput
): Promise<PickAnalysisOutput> {
  if (isGatewayConfigured()) {
    const analysisText = await gatewayText([
      {
        role: "user",
        content: `You are an expert sports betting analyst. Analyze this betting opportunity and provide JSON with confidence (0-100), edge (percentage), analysis, and recommendation (strong_buy, buy, hold, sell, strong_sell).\n\nSport: ${input.sport}\nMatchup: ${input.matchup}\nPick Type: ${input.pickType}\nOdds: ${input.odds}\n${input.reasoning ? `Initial Reasoning: ${input.reasoning}` : ""}`,
      },
    ]);

    const parsed: Partial<PickAnalysisOutput> = (() => {
      try {
        return JSON.parse(analysisText) as Partial<PickAnalysisOutput>;
      } catch {
        return { analysis: analysisText };
      }
    })();

    const title = await gatewayText(
      [
        {
          role: "user",
          content: `Generate a concise sports-bet title, maximum 50 characters.\nSport: ${input.sport}\nMatchup: ${input.matchup}\nPick Type: ${input.pickType}\nRecommendation: ${parsed.recommendation ?? "hold"}`,
        },
      ],
      { maxTokens: 50 }
    );

    return {
      title: title.trim() || `${input.sport} Pick`,
      confidence: parsed.confidence || 50,
      edge: parsed.edge || 0,
      analysis: parsed.analysis || "No analysis available",
      recommendation: parsed.recommendation || "hold",
    };
  }

  // Use Claude for detailed analysis
  const claudeResponse = await anthropicClient().messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `You are an expert sports betting analyst. Analyze this betting opportunity and provide:
1. Confidence score (0-100)
2. Edge percentage (expected value)
3. Detailed analysis
4. Recommendation (strong_buy, buy, hold, sell, strong_sell)

Sport: ${input.sport}
Matchup: ${input.matchup}
Pick Type: ${input.pickType}
Odds: ${input.odds}
${input.reasoning ? `Initial Reasoning: ${input.reasoning}` : ""}

Respond in JSON format:
{
  "confidence": <number>,
  "edge": <number>,
  "analysis": "<string>",
  "recommendation": "<string>"
}`,
      },
    ],
  });

  let claudeAnalysis;
  try {
    const content = claudeResponse.content[0];
    if (content.type === "text") {
      claudeAnalysis = JSON.parse(content.text);
    }
  } catch (e) {
    console.error("Failed to parse Claude response", e);
    claudeAnalysis = {
      confidence: 50,
      edge: 0,
      analysis: "Analysis unavailable",
      recommendation: "hold",
    };
  }

  // Use OpenAI for title generation
  const titleResponse = await openaiClient().chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [
      {
        role: "user",
        content: `Generate a concise, catchy title for this sports bet (max 50 chars):
Sport: ${input.sport}
Matchup: ${input.matchup}
Pick Type: ${input.pickType}
Recommendation: ${claudeAnalysis.recommendation}`,
      },
    ],
    max_tokens: 50,
  });

  const title =
    titleResponse.choices[0]?.message?.content || `${input.sport} Pick`;

  return {
    title: title.trim(),
    confidence: claudeAnalysis.confidence || 50,
    edge: claudeAnalysis.edge || 0,
    analysis: claudeAnalysis.analysis || "No analysis available",
    recommendation: claudeAnalysis.recommendation || "hold",
  };
}

/**
 * Generate betting insights using multi-model approach
 */
export async function generateBettingInsights(
  context: string
): Promise<string> {
  if (isGatewayConfigured()) {
    return gatewayText(
      [
        {
          role: "system",
          content:
            "You are a sports betting expert providing concise, actionable insights.",
        },
        { role: "user", content: context },
      ],
      { maxTokens: 500 }
    );
  }

  const response = await openaiClient().chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [
      {
        role: "system",
        content:
          "You are a sports betting expert providing concise, actionable insights.",
      },
      {
        role: "user",
        content: context,
      },
    ],
    max_tokens: 500,
  });

  return response.choices[0]?.message?.content || "No insights available";
}

/**
 * Analyze steam moves (sharp money movement)
 */
export async function analyzeSteamMove(
  sport: string,
  matchup: string,
  lineMovement: string
): Promise<{ isSharpMove: boolean; confidence: number; analysis: string }> {
  if (isGatewayConfigured()) {
    const text = await gatewayText(
      [
        {
          role: "user",
          content: `Analyze if this is a steam move (sharp money movement) and respond with JSON containing isSharpMove (boolean), confidence (0-100), and analysis.\nSport: ${sport}\nMatchup: ${matchup}\nLine Movement: ${lineMovement}`,
        },
      ],
      { maxTokens: 512 }
    );
    try {
      return JSON.parse(text) as {
        isSharpMove: boolean;
        confidence: number;
        analysis: string;
      };
    } catch {
      return {
        isSharpMove: false,
        confidence: 0,
        analysis: "Analysis unavailable",
      };
    }
  }

  const response = await anthropicClient().messages.create({
    model: "claude-3-haiku-20240307",
    max_tokens: 512,
    messages: [
      {
        role: "user",
        content: `Analyze if this is a "steam move" (sharp money movement):
Sport: ${sport}
Matchup: ${matchup}
Line Movement: ${lineMovement}

Respond in JSON:
{
  "isSharpMove": <boolean>,
  "confidence": <number 0-100>,
  "analysis": "<string>"
}`,
      },
    ],
  });

  try {
    const content = response.content[0];
    if (content.type === "text") {
      return JSON.parse(content.text);
    }
  } catch (e) {
    console.error("Failed to parse steam move analysis", e);
  }

  return {
    isSharpMove: false,
    confidence: 0,
    analysis: "Analysis unavailable",
  };
}

/**
 * Calculate expected value using AI reasoning
 */
export async function calculateExpectedValue(
  odds: number,
  winProbability: number,
  aiAnalysis?: string
): Promise<{ ev: number; recommendation: string }> {
  // American odds to decimal conversion
  const decimalOdds = odds > 0 ? odds / 100 + 1 : 100 / Math.abs(odds) + 1;

  // Basic EV calculation
  const ev = winProbability * decimalOdds - 1;

  if (isGatewayConfigured()) {
    const recommendation = await gatewayText(
      [
        {
          role: "user",
          content: `Given these betting parameters:\n- Odds: ${odds}\n- Win Probability: ${winProbability * 100}%\n- Expected Value: ${(ev * 100).toFixed(2)}%\n${aiAnalysis ? `- AI Analysis: ${aiAnalysis}` : ""}\n\nRespond with one word: STRONG_BUY, BUY, HOLD, SELL, or STRONG_SELL`,
        },
      ],
      { maxTokens: 20 }
    );
    return { ev, recommendation: recommendation.toUpperCase() || "HOLD" };
  }

  // Use AI to refine recommendation
  const response = await openaiClient().chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [
      {
        role: "user",
        content: `Given these betting parameters:
- Odds: ${odds}
- Win Probability: ${winProbability * 100}%
- Expected Value: ${(ev * 100).toFixed(2)}%
${aiAnalysis ? `- AI Analysis: ${aiAnalysis}` : ""}

Should we take this bet? Respond with one word: STRONG_BUY, BUY, HOLD, SELL, or STRONG_SELL`,
      },
    ],
    max_tokens: 20,
  });

  const recommendation =
    response.choices[0]?.message?.content?.toUpperCase() || "HOLD";

  return { ev, recommendation };
}
