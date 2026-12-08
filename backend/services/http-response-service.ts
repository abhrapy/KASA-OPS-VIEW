import "server-only";

import { NextResponse } from "next/server";

const PRIVATE_NO_STORE = "private, no-store";

export function reportServerError(context: string, error: unknown) {
  console.error(JSON.stringify({
    event: "api_error",
    context,
    errorType: error instanceof Error ? error.name : typeof error
  }));
}

export function privateNoStoreJson(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", PRIVATE_NO_STORE);
  return NextResponse.json(body, { ...init, headers });
}
