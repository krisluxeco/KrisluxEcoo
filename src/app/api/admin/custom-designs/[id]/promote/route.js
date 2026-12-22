import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import CustomDesign from "@/models/customDesign.model";
import Quote from "@/models/quote.model";
import { auth } from "@/auth";
import { STAGE_INFO } from "@/lib/trackingStages";

const parseQtyNumber = (qtyStr) => {
  if (!qtyStr || typeof qtyStr !== "string") return 1;
  const match = qtyStr.match(/\d+/);
  return match ? Math.max(1, parseInt(match[0], 10)) : 1;
};

export async function POST(req, { params }) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    await connectDb();

    const customReq = await CustomDesign.findById(id);
    if (!customReq) {
      return NextResponse.json({ error: "Custom design request not found" }, { status: 404 });
    }

    if (customReq.linkedQuoteId) {
      const existingQuote = await Quote.findById(customReq.linkedQuoteId).lean();
      if (existingQuote) {
        return NextResponse.json({
          message: "Already in supply chain",
          quote: existingQuote,
          request: customReq,
        });
      }
    }

    const trackingCode = await Quote.generateUniqueCode();
    const targetDays = customReq.maxPrepDays || customReq.minPrepDays || 14;
    const targetCompletionDate = new Date(Date.now() + targetDays * 24 * 60 * 60 * 1000);

    const productLabel = customReq.productName || customReq.category || "Bespoke Custom Commission";
    const quote = await Quote.create({
      customerDetails: {
        companyName: "Bespoke Custom Commission",
        contactPerson: customReq.name,
        email: customReq.email,
        phone: customReq.phone || "Not provided",
      },
      items: [
        {
          productName: productLabel,
          category: customReq.category || "",
          material: customReq.material || "",
          prepDayRange: customReq.prepDayRange || "",
          quantity: parseQtyNumber(customReq.quantity),
        },
      ],
      additionalInfo: customReq.description,
      customizationFileUrl: customReq.imageUrl || "",
      status: "Approved",
      source: "custom_design",
      customDesignId: customReq._id,
      trackingCode,
      targetCompletionDate,
      currentStage: "order_received",
      stageHistory: [
        {
          stage: "order_received",
          title: STAGE_INFO.order_received.title,
          note: `Promoted from Custom Design request (${customReq.prepDayRange || "custom timeline"})`,
          actor: "admin",
        },
      ],
    });

    customReq.linkedQuoteId = quote._id;
    if (customReq.status === "Pending") {
      customReq.status = "Reviewed";
    }
    await customReq.save();

    return NextResponse.json(
      {
        message: "Sent to Supply Chain (Production)",
        quote,
        request: customReq,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error promoting custom design to supply chain:", error);
    return NextResponse.json(
      { error: "Failed to send custom design to supply chain" },
      { status: 500 }
    );
  }
}
