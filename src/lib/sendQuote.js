/** Saves a quote request. Throws a readable error unless the server confirms it was saved. */
export async function sendQuote(payload) {
  let res;
  try {
    res = await fetch("/api/user/send-quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.message || "Your request was not saved. Please try again.");
  return data;
}
