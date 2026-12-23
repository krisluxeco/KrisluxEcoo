import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import "@/models/product.model"; // registers the model for populate
import { auth } from "@/auth";
import { publicHistory } from "@/lib/supplyChain";

// Listed one by one so workshop identity, PO code, seal and vendor price can never slip through.
const BUYER_FIELDS =
  "customerDetails items additionalInfo customizationFileUrl status source customDesignId adminNotes formalQuoteUrl trackingCode buyerOrderCode totalOrderValue invoiceNumber buyerVerifiedAt dppActivated disputeFrozen targetCompletionDate currentStage stageHistory carrierDetails createdAt updatedAt";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    await connectDb();
    const quotes = await Quote.find({ userId: session.user.id })
      .select(BUYER_FIELDS)
      .populate("items.productId")
      .sort({ createdAt: -1 })
      .lean();
    await Quote.ensureTrackingCodes(quotes);
    for (const q of quotes) q.stageHistory = publicHistory(q.stageHistory);

    return NextResponse.json({ quotes }, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch user quotes:", error);
    return NextResponse.json({ message: "Failed to fetch quotes" }, { status: 500 });
  }
}
