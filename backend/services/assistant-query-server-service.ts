import "server-only";

import { z } from "zod";
import type { AdminClient } from "@/backend/services/supabase-admin-service";
import type { AssistantAccess } from "@/backend/services/assistant-policy-server-service";

export const ASSISTANT_INTENTS = [
  "stock_by_sku",
  "price_by_sku",
  "pending_production_by_sku",
  "turtle_reseller_options_under_budget",
  "unknown"
] as const;

export type AssistantIntent = (typeof ASSISTANT_INTENTS)[number];
export type AssistantOutcome =
  | "deterministic_answer"
  | "ai_interpreted_answer"
  | "no_match"
  | "policy_denied"
  | "error";

export type ParsedAssistantQuestion = {
  intent: AssistantIntent;
  sku: string | null;
  productQuery: string | null;
  budget: number | null;
  warehouse: string | null;
};

type ProductRow = {
  id: string;
  product_name: string;
  esteem_sku_code: string | null;
  brand_sku_code: string | null;
  kasa_sku_code: string;
  brand: string;
  category: string | null;
  style: string | null;
  color: string | null;
  size: string | null;
};

const priceLabels: Record<string, string> = {
  mrp: "MRP",
  factory_to_brand_price: "Factory to Brand",
  brand_to_kasa_price: "Brand to KASA",
  db_price: "KASA to DB",
  db_to_reseller_price: "DB to Reseller"
};

function findSku(question: string) {
  const explicit = question.match(/\b(?:sku|style|product)\s*(?:code|id)?\s*(?:is|:|#)?\s*([a-z0-9][a-z0-9._/-]{2,})\b/i);
  if (explicit?.[1] && /[0-9._/-]/.test(explicit[1])) return explicit[1].toUpperCase();

  const hasSkuCue = /\bsku\b/i.test(question);
  if (!hasSkuCue) return null;
  const tail = question.split(/\bsku\b/i).at(-1)?.trim() ?? "";
  const token = tail.match(/^([a-z0-9][a-z0-9._/-]{2,})\b/i)?.[1];
  if (!token || token.toLowerCase() === "code" || !/[0-9._/-]/.test(token)) return null;
  return token.toUpperCase();
}

function parseBudget(question: string): number | null {
  const match = question.match(/(?:₹|rs\.?|rupees?\s*)\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b|\b(\d[\d,]*(?:\.\d+)?)\s*(k)\s*(?:budget|under|options|inr|rupees?)\b/i)
    ?? question.match(/\b(?:budget|under|within)\s*(?:of\s*)?(?:₹|rs\.?\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k)?\b/i);
  if (!match) return null;
  const raw = (match[1] ?? match[3] ?? "").replaceAll(",", "");
  const value = Number(raw);
  const isThousands = Boolean(match[2] ?? match[4]);
  return Number.isFinite(value) && value > 0 ? value * (isThousands ? 1000 : 1) : null;
}

export function parseDeterministically(question: string): ParsedAssistantQuestion | null {
  const normalized = question.toLowerCase();
  const budget = parseBudget(question);
  const sku = findSku(question);

  if (/\bturtle\b/.test(normalized) && budget !== null) {
    return { intent: "turtle_reseller_options_under_budget", sku: null, budget, warehouse: null };
  }

  let intent: AssistantIntent | null = null;
  if (/\b(production|manufacturing|factory po|pending po|in production|expected production)\b/.test(normalized)) {
    intent = "pending_production_by_sku";
  } else if (/\b(price|pricing|mrp|reseller price|db price|rate|cost)\b/.test(normalized)) {
    intent = "price_by_sku";
  } else if (/\b(stock|available|quantity|qty|soh|inventory)\b/.test(normalized)) {
    intent = "stock_by_sku";
  }

  if (!intent) return null;
  if (!sku) {
    const isEmptySkuPrompt = /\bsku\s*(?:code)?\s*[?.!,]*$/i.test(question);
    if (!isEmptySkuPrompt) return null;
  }
  const warehouse = question.match(/\b(?:at|in|from)\s+([a-z0-9][a-z0-9 .'-]{1,40}?)(?=\s+(?:warehouse|stock|available|quantity|qty|for|of)\b|[?.!,]|$)/i)?.[1]?.trim() ?? null;
  return { intent, sku, productQuery: null, budget, warehouse };
}

const parseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    intent: { type: "string", enum: ASSISTANT_INTENTS },
    sku: { type: ["string", "null"] },
    product_query: { type: ["string", "null"] },
    budget: { type: ["number", "null"] },
    warehouse: { type: ["string", "null"] }
  },
  required: ["intent", "sku", "product_query", "budget", "warehouse"]
};

const parsedQuestionSchema = z.object({
  intent: z.enum(ASSISTANT_INTENTS),
  sku: z.string().trim().max(80).nullable(),
  product_query: z.string().trim().max(120).nullable(),
  budget: z.number().finite().positive().max(1_000_000_000).nullable(),
  warehouse: z.string().trim().max(100).nullable()
});

function responseMessage(body: unknown): { content: string | null; finishReason: string | null; refusal: string | null } {
  if (!body || typeof body !== "object") return { content: null, finishReason: null, refusal: null };
  const choices = (body as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
    return { content: null, finishReason: null, refusal: null };
  }
  const choice = choices[0] as { finish_reason?: unknown; message?: { content?: unknown; refusal?: unknown } };
  return {
    content: typeof choice.message?.content === "string" ? choice.message.content : null,
    finishReason: typeof choice.finish_reason === "string" ? choice.finish_reason : null,
    refusal: typeof choice.message?.refusal === "string" ? choice.message.refusal : null
  };
}

export async function parseWithAi(question: string): Promise<ParsedAssistantQuestion> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("The AI assistant is not configured yet. Add OPENROUTER_API_KEY on the server.");
  const model = process.env.OPENROUTER_MODEL || "openrouter/free";
  if (model !== "openrouter/free" && !model.endsWith(":free")) {
    throw new Error("The AI assistant is configured for a paid model. Use openrouter/free or a model ID ending in :free.");
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      model,
      max_tokens: 140,
      provider: {
        require_parameters: true,
        data_collection: "deny",
        zdr: true
      },
      messages: [
        {
          role: "system",
          content: [
            "Classify the user's question for a read-only inventory assistant.",
            "Return only the requested structured fields. Never answer the business question.",
            "Supported intents: stock_by_sku, price_by_sku, pending_production_by_sku, turtle_reseller_options_under_budget, unknown.",
            "Never invent a SKU, product name, budget, or warehouse. Use null when it is not explicit.",
            "For stock, price, or production questions that name a product instead of giving a SKU, put only the named brand, style, colour, or product terms into product_query. Exclude the question and intent words.",
            "Only use turtle_reseller_options_under_budget for Turtle brand options and an explicit budget."
          ].join(" ")
        },
        { role: "user", content: question }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "stock_question",
          strict: true,
          schema: parseSchema
        }
      }
    })
  });

  if (!response.ok) {
    throw new Error(`OpenRouter request failed with status ${response.status}; no free model endpoint may support the current structured-output and privacy settings.`);
  }
  const body = await response.json() as unknown;
  const message = responseMessage(body);
  if (message.refusal) throw new Error("The AI assistant could not interpret that question.");
  if (message.finishReason === "length") throw new Error("The AI assistant's interpretation was incomplete. Try a shorter question.");
  if (!message.content) throw new Error("The AI assistant returned no interpretation.");

  let decoded: unknown;
  try {
    decoded = JSON.parse(message.content);
  } catch {
    throw new Error("The AI assistant returned an invalid interpretation.");
  }
  const parsedResult = parsedQuestionSchema.safeParse(decoded);
  if (!parsedResult.success) throw new Error("The AI assistant returned an unsupported interpretation.");
  const parsed = parsedResult.data;
  const sku = parsed.sku && /^[A-Z0-9][A-Z0-9._/-]{2,79}$/.test(parsed.sku.toUpperCase()) && /[0-9._/-]/.test(parsed.sku)
    ? parsed.sku.toUpperCase()
    : null;
  const productQuery = parsed.product_query?.replace(/[\u0000-\u001f]/g, "").trim() || null;
  return {
    intent: parsed.intent,
    sku,
    productQuery,
    budget: parsed.budget,
    warehouse: parsed.warehouse
  };
}

async function loadProductsBySku(client: AdminClient, sku: string): Promise<ProductRow[]> {
  const [kasa, esteem, brand] = await Promise.all([
    client.from("product_master").select("id,product_name,esteem_sku_code,brand_sku_code,kasa_sku_code,brand,category,style,color,size").eq("kasa_sku_code", sku).limit(60),
    client.from("product_master").select("id,product_name,esteem_sku_code,brand_sku_code,kasa_sku_code,brand,category,style,color,size").eq("esteem_sku_code", sku).limit(60),
    client.from("product_master").select("id,product_name,esteem_sku_code,brand_sku_code,kasa_sku_code,brand,category,style,color,size").eq("brand_sku_code", sku).limit(60)
  ]);
  const error = kasa.error ?? esteem.error ?? brand.error;
  if (error) throw error;
  const rows = [...(kasa.data ?? []), ...(esteem.data ?? []), ...(brand.data ?? [])] as ProductRow[];
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}

async function loadProductsByName(client: AdminClient, productQuery: string): Promise<ProductRow[]> {
  const terms = [...new Set(productQuery.toLowerCase().match(/[a-z0-9]+/g) ?? [])]
    .filter((term) => term.length > 1)
    .slice(0, 8);
  if (terms.length === 0) return [];

  let query = client
    .from("product_master")
    .select("id,product_name,esteem_sku_code,brand_sku_code,kasa_sku_code,brand,category,style,color,size")
    .limit(60);
  for (const term of terms) {
    query = query.ilike("product_name", `%${term}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as ProductRow[];
}

async function resolveQuestionProducts(client: AdminClient, sku: string | null, productQuery: string | null) {
  if (sku) return loadProductsBySku(client, sku);
  if (productQuery) return loadProductsByName(client, productQuery);
  return [];
}

async function loadPricesForQuestion(client: AdminClient, products: ProductRow[], access: AssistantAccess) {
  if (products.length === 0) return [];
  const productIds = products.map((product) => product.id);
  const queries = [
    access.canViewMrp ? client.from("product_master").select("id,mrp").in("id", productIds) : null,
    access.canViewFactoryToBrandPrice ? client.from("product_master").select("id,factory_to_brand_price").in("id", productIds) : null,
    access.canViewBrandToKasaPrice ? client.from("product_master").select("id,brand_to_kasa_price").in("id", productIds) : null,
    access.canViewDbPrice ? client.from("product_master").select("id,db_price").in("id", productIds) : null,
    access.canViewDbToResellerPrice ? client.from("product_master").select("id,db_to_reseller_price").in("id", productIds) : null
  ].filter((query): query is NonNullable<typeof query> => query !== null);
  const results = await Promise.all(queries);
  const error = results.find((result) => result.error)?.error;
  if (error) throw error;

  const visiblePrices = new Map<string, Record<string, number | null>>();
  for (const result of results) {
    for (const row of result.data ?? []) {
      const current = visiblePrices.get(row.id) ?? {};
      for (const [key, value] of Object.entries(row)) {
        if (key !== "id" && (typeof value === "number" || value === null)) current[key] = value;
      }
      visiblePrices.set(row.id, current);
    }
  }
  return products.map((product) => ({ ...product, ...(visiblePrices.get(product.id) ?? {}) })) as Array<Record<string, string | number | null>>;
}

function productLabel(product: ProductRow) {
  const details = [product.brand, product.style, product.color, product.size].filter(Boolean).join(" · ");
  return `${product.kasa_sku_code}${details ? ` (${details})` : ""}`;
}

function hasAnyPriceAccess(access: AssistantAccess) {
  return access.canViewMrp || access.canViewFactoryToBrandPrice || access.canViewBrandToKasaPrice || access.canViewDbPrice || access.canViewDbToResellerPrice;
}

export type AssistantAnswer = {
  answer: string;
  intent: AssistantIntent;
  outcome: AssistantOutcome;
};

function denied(intent: AssistantIntent): AssistantAnswer {
  return {
    intent,
    outcome: "policy_denied",
    answer: "Your assistant access policy does not allow that information. Ask an administrator to review your access."
  };
}

function noMatch(intent: AssistantIntent, message = "Product data is not available currently for that SKU. Check the SKU code and try again."): AssistantAnswer {
  return { intent, outcome: "no_match", answer: message };
}

export async function answerAssistantQuestion(
  client: AdminClient,
  access: AssistantAccess,
  parsed: ParsedAssistantQuestion,
  outcome: "deterministic_answer" | "ai_interpreted_answer"
): Promise<AssistantAnswer> {
  const { intent, sku, productQuery, budget } = parsed;
  const productRequest = sku ?? productQuery;

  if (intent === "unknown") return noMatch(intent, "I can only answer KASA Ops questions about stock, prices, pending production, and Turtle reseller options.");

  if (intent === "stock_by_sku") {
    if (access.warehouses.length === 0) return denied(intent);
    if (!productRequest) return noMatch(intent, "Please include a SKU code or product name so I can look up available stock.");
    const products = await resolveQuestionProducts(client, sku, productQuery);
    if (products.length === 0) return noMatch(intent, `Product data is not available currently for ${sku ? `SKU ${sku}` : productQuery}.`);
    let query = client
      .from("warehouse_stock")
      .select("product_id,warehouse_id,warehouse_name,available,blocked,size")
      .in("product_id", products.map((product) => product.id))
      .eq("is_physical", true)
      .in("warehouse_id", access.allowedWarehouseIds);
    if (parsed.warehouse) {
      const selected = access.warehouses.find((warehouse) => warehouse.name.toLowerCase() === parsed.warehouse?.toLowerCase() || warehouse.code.toLowerCase() === parsed.warehouse?.toLowerCase());
      if (!selected) return denied(intent);
      query = query.eq("warehouse_id", selected.id);
    }
    const { data: stock, error } = await query.order("warehouse_name", { ascending: true }).order("size", { ascending: true });
    if (error) throw error;
    const productById = new Map(products.map((product) => [product.id, product]));
    const lines = (stock ?? []).map((row) => `${productById.get(row.product_id)?.kasa_sku_code ?? productRequest} · ${row.warehouse_name} · ${row.size ?? "One size"}: ${row.available} available${row.blocked > 0 ? ` (${row.blocked} blocked)` : ""}`);
    return {
      intent,
      outcome,
      answer: lines.length ? `${productRequest} available stock:\n${lines.join("\n")}` : `Stock data is not available currently for ${sku ? `SKU ${sku}` : productQuery} in your visible warehouses.`
    };
  }

  if (intent === "price_by_sku") {
    if (!hasAnyPriceAccess(access)) return denied(intent);
    if (!productRequest) return noMatch(intent, "Please include a SKU code or product name so I can look up permitted price details.");
    const matchedProducts = await resolveQuestionProducts(client, sku, productQuery);
    if (matchedProducts.length === 0) return noMatch(intent, `Product data is not available currently for ${sku ? `SKU ${sku}` : productQuery}.`);
    const products = await loadPricesForQuestion(client, matchedProducts, access);
    const lines = products.map((product) => {
      const pairs = [
        ["mrp", access.canViewMrp],
        ["factory_to_brand_price", access.canViewFactoryToBrandPrice],
        ["brand_to_kasa_price", access.canViewBrandToKasaPrice],
        ["db_price", access.canViewDbPrice],
        ["db_to_reseller_price", access.canViewDbToResellerPrice]
      ] as const;
      const prices = pairs
        .filter(([field, allowed]) => allowed && product[field] !== null && product[field] !== undefined)
        .map(([field]) => `${priceLabels[field]} ₹${Number(product[field]).toLocaleString("en-IN")}`);
      const label = [product.kasa_sku_code, product.brand, product.style, product.color, product.size].filter(Boolean).join(" · ");
      return `${label}${prices.length ? `: ${prices.join(" · ")}` : ": Price data is not available currently."}`;
    });
    return { intent, outcome, answer: lines.join("\n") };
  }

  if (intent === "pending_production_by_sku") {
    if (!access.canViewPendingProduction) return denied(intent);
    if (!productRequest) return noMatch(intent, "Please include a SKU code or product name so I can look up pending production.");
    const products = await resolveQuestionProducts(client, sku, productQuery);
    if (products.length === 0) return noMatch(intent, `Product data is not available currently for ${sku ? `SKU ${sku}` : productQuery}.`);
    const { data, error } = await client
      .from("production_batch_availability")
      .select("product_id,pending_qty,reserved_qty,available_qty,earliest_expected_date,pending_batch_count")
      .in("product_id", products.map((product) => product.id));
    if (error) throw error;
    const byProduct = new Map((data ?? []).map((row) => [row.product_id, row]));
    const lines = products.map((product) => {
      const batch = byProduct.get(product.id);
      if (!batch) return `${productLabel(product)}: Production data is not available currently.`;
      return `${productLabel(product)}: ${batch.pending_qty ?? 0} pending, ${batch.available_qty ?? 0} unreserved${batch.earliest_expected_date ? `; earliest expected ${batch.earliest_expected_date}` : ""}`;
    });
    return { intent, outcome, answer: lines.join("\n") };
  }

  if (intent === "turtle_reseller_options_under_budget") {
    if (!access.canViewDbToResellerPrice) return denied(intent);
    if (!budget) return noMatch(intent, "Please include a budget, for example: Turtle reseller options under ₹5,000.");
    const selection = access.canViewMrp
      ? "id,kasa_sku_code,brand,category,style,color,size,mrp,db_to_reseller_price"
      : "id,kasa_sku_code,brand,category,style,color,size,db_to_reseller_price";
    const { data: rawProducts, error } = await client
      .from("product_master")
      .select(selection)
      .ilike("brand", "%turtle%")
      .lte("db_to_reseller_price", budget)
      .not("db_to_reseller_price", "is", null)
      .order("db_to_reseller_price", { ascending: true })
      .limit(30);
    if (error) throw error;
    const products = (rawProducts ?? []) as Array<{ id: string; kasa_sku_code: string; brand: string; category: string | null; style: string | null; color: string | null; size: string | null; mrp?: number | null; db_to_reseller_price: number | null }>;
    if (!products.length) {
      const { count, error: priceDataError } = await client
        .from("product_master")
        .select("id", { count: "exact", head: true })
        .ilike("brand", "%turtle%")
        .not("db_to_reseller_price", "is", null);
      if (priceDataError) throw priceDataError;
      if (!count) return noMatch(intent, "Turtle reseller price data is not available currently.");
      return noMatch(intent, `No Turtle SKUs with recorded reseller prices are within ₹${budget.toLocaleString("en-IN")} per SKU.`);
    }

    const lines = products.map((product) => {
      const label = [product.kasa_sku_code, product.style, product.color, product.size].filter(Boolean).join(" · ");
      const mrp = "mrp" in product && product.mrp !== null ? ` · MRP ₹${Number(product.mrp).toLocaleString("en-IN")}` : "";
      return `${label} · Reseller ₹${Number(product.db_to_reseller_price).toLocaleString("en-IN")}${mrp}`;
    });

    if (access.warehouses.length > 0) {
      const productIds = products.map((product) => product.id);
      const { data: stock, error: stockError } = await client
        .from("warehouse_stock")
        .select("product_id,warehouse_name,available")
        .in("product_id", productIds)
        .eq("is_physical", true)
        .in("warehouse_id", access.allowedWarehouseIds);
      if (stockError) throw stockError;
      const stockByProduct = new Map<string, string[]>();
      for (const row of stock ?? []) {
        if (row.available <= 0) continue;
        const current = stockByProduct.get(row.product_id) ?? [];
        current.push(`${row.warehouse_name}: ${row.available}`);
        stockByProduct.set(row.product_id, current);
      }
      products.forEach((product, index) => {
        const visibleStock = stockByProduct.get(product.id) ?? [];
        lines[index] += visibleStock.length ? ` · Available at ${visibleStock.join(", ")}` : " · No available stock in your visible warehouses";
      });
    }

    return { intent, outcome, answer: `Turtle reseller options up to ₹${budget.toLocaleString("en-IN")} per SKU:\n${lines.join("\n")}` };
  }

  return noMatch("unknown");
}

export async function recordAssistantOutcome(
  client: AdminClient,
  userId: string,
  intent: AssistantIntent,
  outcome: AssistantOutcome
) {
  const { error } = await client.from("assistant_intent_outcomes").insert({ user_id: userId, intent, outcome });
  if (error) throw error;
}

export function classifyQuestion(question: string) {
  return parseDeterministically(question);
}

