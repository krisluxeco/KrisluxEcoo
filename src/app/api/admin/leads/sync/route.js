import { requireAdmin } from "@/lib/adminAuth";
import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Lead from "@/models/Lead.model";

const day = (d) => `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;

/** Brings in the last 7 days of IndiaMART leads. Only real leads are ever saved. */
export async function POST() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const key = process.env.INDIAMART_API_KEY;
  if (!key || key.startsWith("your_")) {
    return NextResponse.json({ success: false, error: "IndiaMART is not connected yet. Add INDIAMART_API_KEY to the website settings (.env)." }, { status: 400 });
  }

  try {
    const now = new Date();
    const url = `https://mapi.indiamart.com/wservce/crm/crmListing/v2/?glusr_crm_key=${encodeURIComponent(key)}&start_time=${day(new Date(now - 7 * 86400000))}&end_time=${day(now)}`;
    const data = await fetch(url, { signal: AbortSignal.timeout(20000) }).then((r) => r.json());
    if (!Array.isArray(data?.RESPONSE)) {
      // IndiaMART answers this way when there are no leads, the key is wrong or it is asked too often.
      return NextResponse.json({ success: false, error: `IndiaMART sent no leads${data?.MESSAGE ? `: ${String(data.MESSAGE).slice(0, 200)}` : "."}` }, { status: 502 });
    }

    await connectDb();
    let added = 0;
    for (const lead of data.RESPONSE) {
      if (!lead.UNIQUE_QUERY_ID) continue;
      const externalLeadId = `im_${lead.UNIQUE_QUERY_ID}`;
      const saved = await Lead.updateOne(
        { externalLeadId },
        {
          $setOnInsert: {
            source: "indiamart",
            buyerName: lead.SENDER_NAME || "Name not given",
            companyName: lead.SENDER_COMPANY || "",
            email: lead.SENDER_EMAIL || "",
            phone: lead.SENDER_MOBILE || "",
            city: lead.SENDER_CITY || "",
            state: lead.SENDER_STATE || "",
            country: lead.SENDER_COUNTRY_ISO || "IN",
            subject: lead.SUBJECT || "IndiaMART enquiry",
            queryMessage: lead.QUERY_MESSAGE || "",
            status: "new",
          },
        },
        { upsert: true }
      );
      added += saved.upsertedCount;
    }
    return NextResponse.json({ success: true, message: added ? `${added} new lead${added > 1 ? "s" : ""} added` : "No new leads" });
  } catch (error) {
    console.error("IndiaMART sync error:", error.message);
    return NextResponse.json({ success: false, error: "Could not reach IndiaMART. Try again in a few minutes." }, { status: 502 });
  }
}
