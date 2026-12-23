import { NextResponse } from "next/server";

/** `error` and `message` carry the same text: existing screens read one or the other. */
export const fail = (message, status = 400, extra = {}) => NextResponse.json({ error: message, message, ...extra }, { status });

/** Business-rule errors reach the user; anything else is logged and kept generic. */
export const handleError = (err, context) => {
  if (err?.name === "RuleError") return fail(err.message, err.status);
  if (err instanceof SyntaxError) return fail("Invalid request.", 400);
  console.error(`${context}:`, err);
  return fail("Something went wrong. Please try again.", 500);
};
