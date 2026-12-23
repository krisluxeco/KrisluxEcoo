const inr = (n) => `₹${(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Prints a plain order summary. The tax invoice is a separate document. */
export function printSummary(o, buyer, estimate, status) {
  const final = o.totalOrderValue > 0;
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><title>Order ${esc(o.buyerOrderCode || o.trackingCode)}</title>
<style>body{font:14px/1.5 Arial,sans-serif;color:#1c1c1a;margin:40px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin:24px 0}th,td{text-align:left;padding:8px 0;border-bottom:1px solid #ccc}.n{text-align:right}</style>
<h1>KrisluxECO order summary</h1><p>${esc(o.buyerOrderCode)}<br>Tracking ID: ${esc(o.trackingCode)}<br>Ordered: ${esc(day(o.createdAt))}<br>Status: ${esc(status)}</p>
<p>${esc(buyer.name)}<br>${esc(buyer.email)}<br>${esc(buyer.phone)}</p>
<table><tr><th>Product</th><th class="n">Quantity</th></tr>${o.items.map((i) => `<tr><td>${esc(i.productName)}</td><td class="n">${esc(i.quantity)}</td></tr>`).join("")}</table>
${final || estimate ? `<p><b>${final ? "Order value" : "Estimated value, before shipping and tax"}: ${esc(inr(final ? o.totalOrderValue : estimate))}</b></p>` : ""}<p>This is a summary, not a tax invoice.</p>`;
  frame.onload = () => {
    frame.contentWindow.onafterprint = () => frame.remove();
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };
  document.body.appendChild(frame);
}
