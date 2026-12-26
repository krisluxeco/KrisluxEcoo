import crypto from "crypto";

// Proof that our server stored this photo for this order, so a browser cannot attach any other link.
export const photoTicket = (orderId, url) =>
  crypto.createHmac("sha256", process.env.AUTH_SECRET).update(`progress:${orderId}:${url}`).digest("base64url");

export const ticketValid = (orderId, url, ticket) => {
  const expected = Buffer.from(photoTicket(orderId, url));
  const given = Buffer.from(String(ticket || ""));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};
