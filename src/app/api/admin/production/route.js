import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { inviteManufacturer, manufacturerAccountState } from "@/lib/manufacturerAuth";
import { VENDOR_ROLES } from "@/lib/roles";
import { ORDER_VIEWS, PRODUCTION_SCOPE, escapeRegex, filterForView } from "@/lib/orderViews";
import { getOrderCounts } from "@/lib/adminCounts";
import EscrowLedger from "@/models/escrowLedger.model";
import { syncEscrow } from "@/lib/escrowEngine";
import { RuleError, assertStageMove, notifyCustomer, stageMatch } from "@/lib/supplyChain";
import { ADMIN_PROOFS, briefUnchecked } from "@/lib/orderRules";
import { kycState } from "@/lib/kycValidation";
import { sendMail, getSiteUrl, simpleEmail } from "@/lib/mailer";
import {
  STAGE_INFO,
  STAGE_ORDER,
  NOTIFY_STAGES,
  PRODUCTION_STATUSES,
  isValidStage,
  statusForStage,
} from "@/lib/trackingStages";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const requireAdmin = async () => {
  const session = await auth();
  return session?.user?.role === "admin";
};

const populateOrder = (query) =>
  query
    .populate("userId", "firstName lastName email kycStatus")
    .populate("assignedManufacturer", "firstName lastName email workshopDetails companyName maskedCode")
    .populate("logisticsOrgId", "firstName lastName companyName maskedCode");

const SORTS = {
  updated: { updatedAt: -1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  value: { totalOrderValue: -1, createdAt: -1 },
};

// GET: paginated production board + counts + manufacturer directory
// Query: ?page=1&limit=10&view=open|all|unassigned|in_production|ready|shipped|delivered|overdue&q=text
export async function GET(req) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ message: "Admin access required" }, { status: 403 });
    }
    await connectDb();

    const sp = new URL(req.url).searchParams;
    const limit = Math.min(50, Math.max(5, parseInt(sp.get("limit"), 10) || 10));
    const view = sp.get("view") || "open";
    const q = (sp.get("q") || "").trim().slice(0, 100);

    const payoutOrderIds = await EscrowLedger.distinct("orderId", { releaseStatus: "ELIGIBLE", amount: { $gt: 0 } });

    // Back-fill tracking codes for any legacy confirmed orders (cheap no-op once done)
    const missing = await Quote.find({ ...PRODUCTION_SCOPE, trackingCode: { $in: [null, ""] } })
      .select("_id currentStage stageHistory")
      .lean();
    if (missing.length) await Quote.ensureTrackingCodes(missing);

    const and = [PRODUCTION_SCOPE, filterForView(ORDER_VIEWS.includes(view) ? view : "open", payoutOrderIds)];
    // A link to one order (e.g. from an email) opens it whatever page it is on.
    const only = sp.get("order");
    if (only && mongoose.isValidObjectId(only)) and.splice(1, 1, { _id: only });
    const maker = sp.get("maker");
    if (maker && mongoose.isValidObjectId(maker)) and.push({ assignedManufacturer: maker });
    if (["quote", "custom_design"].includes(sp.get("type"))) and.push({ source: sp.get("type") });
    // Order dates, whole days in India time
    const from = new Date(`${sp.get("from")}T00:00:00+05:30`);
    const to = new Date(`${sp.get("to")}T23:59:59.999+05:30`);
    if (!Number.isNaN(from.getTime())) and.push({ createdAt: { $gte: from } });
    if (!Number.isNaN(to.getTime())) and.push({ createdAt: { $lte: to } });
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      and.push({
        $or: [
          { trackingCode: rx },
          { manufacturerPoCode: rx },
          { buyerOrderCode: rx },
          { "customerDetails.contactPerson": rx },
          { "customerDetails.companyName": rx },
          { "customerDetails.email": rx },
          { "customerDetails.phone": rx },
          { invoiceNumber: rx },
          { "items.productName": rx },
        ],
      });
    }
    const filter = { $and: and };

    const total = await Quote.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(totalPages, Math.max(1, parseInt(sp.get("page"), 10) || 1));

    const orders = await populateOrder(
      Quote.find(filter)
        .select("-items.targetBudget -formalQuoteUrl -customizationFilePublicId")
        .sort(SORTS[sp.get("sort")] || SORTS.updated)
        .skip((page - 1) * limit)
        .limit(limit)
    ).lean();

    const due = new Set(payoutOrderIds.map(String));
    const counts = await getOrderCounts(payoutOrderIds);
    const carriers = await User.find({ role: "3pl", kycStatus: "APPROVED", isBlocked: { $ne: true } })
      .select("firstName lastName companyName maskedCode")
      .lean();

    const manufacturerDocs = await User.find({ role: { $in: VENDOR_ROLES } })
      .select("firstName lastName email mobile workshopDetails companyName maskedCode kycStatus kycDocs.submittedAt trustScore isBlocked approvedAt password inviteTokenExpires invitedAt lastLogin createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const activeAgg = await Quote.aggregate([
      { $match: { ...PRODUCTION_SCOPE, assignedManufacturer: { $ne: null }, currentStage: { $nin: ["dispatched", "delivered"] } } },
      { $group: { _id: "$assignedManufacturer", n: { $sum: 1 } } },
    ]);
    const activeCounts = Object.fromEntries(activeAgg.map((a) => [a._id.toString(), a.n]));

    const manufacturers = manufacturerDocs.map((m) => {
      const { password, kycDocs, ...rest } = m;
      return { ...rest, kyc: kycState(m), accountState: manufacturerAccountState(m), activeOrders: activeCounts[m._id.toString()] || 0 };
    });

    // Ready to take orders first, newest approvals on top.
    const ready = (m) => (m.kyc === "approved" && !m.isBlocked ? 1 : 0);
    manufacturers.sort((a, b) => ready(b) - ready(a) || new Date(b.approvedAt || b.createdAt) - new Date(a.approvedAt || a.createdAt));

    return NextResponse.json(
      { success: true, orders: orders.map((o) => ({ ...o, payoutDue: due.has(String(o._id)) })), manufacturers, carriers, counts, pagination: { page, limit, total, totalPages } },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin production fetch error:", error);
    return NextResponse.json({ message: "Failed to load production pipeline" }, { status: 500 });
  }
}

// PATCH: assign manufacturer, move stage, set courier, target date, notes
export async function PATCH(req) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ message: "Admin access required" }, { status: 403 });
    }
    await connectDb();

    const body = await req.json();
    const { quoteId, assignedManufacturer, currentStage, carrierDetails, targetCompletionDate, adminNotes, note, logisticsOrgId, vendorBrief, clearDeliveryIssue, deliveryProof } =
      body;

    if (!quoteId || !mongoose.isValidObjectId(quoteId)) {
      return NextResponse.json({ message: "Valid order ID required" }, { status: 400 });
    }

    const order = await Quote.findById(quoteId);
    if (!order) return NextResponse.json({ message: "Order not found" }, { status: 404 });

    const confirmed = PRODUCTION_STATUSES.includes(order.status) || (order.currentStage && order.currentStage !== "order_received");
    if (!confirmed && (currentStage !== undefined || assignedManufacturer)) {
      return NextResponse.json(
        { message: "Approve this order in Orders & Quotes first." },
        { status: 400 }
      );
    }
    if (order.status === "Rejected" && (currentStage !== undefined || assignedManufacturer)) {
      return NextResponse.json({ message: "This order was rejected." }, { status: 400 });
    }

    // Make sure legacy orders have a tracking code before any update
    await Quote.ensureOrderCodes([order]);

    const set = {};
    const push = [];

    if (logisticsOrgId !== undefined) {
      if (logisticsOrgId) {
        const carrier =
          mongoose.isValidObjectId(logisticsOrgId) &&
          (await User.exists({ _id: logisticsOrgId, role: "3pl", kycStatus: "APPROVED", isBlocked: { $ne: true } }));
        if (!carrier) return NextResponse.json({ message: "Choose an approved logistics partner." }, { status: 400 });
      }
      set.logisticsOrgId = logisticsOrgId || null;
    }

    if (vendorBrief) {
      const fileUrl = clean(vendorBrief.fileUrl, 500);
      if (fileUrl && !/^https?:\/\//i.test(fileUrl)) {
        return NextResponse.json({ message: "The design file link must start with http:// or https://" }, { status: 400 });
      }
      set.vendorBrief = { note: clean(vendorBrief.note, 5000), fileUrl, reviewedAt: new Date() };
    }
    if (clearDeliveryIssue) set["deliveryIssue.status"] = "";

    let newVendor = null;
    const vendorChanged =
      assignedManufacturer !== undefined && String(assignedManufacturer || "") !== String(order.assignedManufacturer || "");
    if (vendorChanged) {
      if (["packed", "dispatched", "delivered"].includes(order.currentStage)) {
        return NextResponse.json({ message: "The manufacturer cannot be changed after the order is packed." }, { status: 409 });
      }
      if (order.disputeFrozen) {
        return NextResponse.json({ message: "Resolve the dispute before changing the manufacturer." }, { status: 409 });
      }
      if (await EscrowLedger.exists({ orderId: order._id, releaseStatus: "RELEASED" })) {
        return NextResponse.json({ message: "This manufacturer has already been paid, so the order cannot be reassigned." }, { status: 409 });
      }
      if (order.poAcceptedAt) {
        // The new manufacturer starts clean: it must accept the PO and record its own QC.
        Object.assign(set, {
          poAcceptedAt: null, slaDispatchDeadline: null, declaredWeightKg: null, currentStage: "order_received", status: "Approved",
          pickupProofAt: null, lateAlertedAt: null, "qcReview.status": "NONE", "qcReview.note": "", originQcApproved: false,
        });
        await EscrowLedger.updateMany({ orderId: order._id }, { $set: { releaseStatus: "LOCKED", unlockedAt: null } });
      }
      if (assignedManufacturer) {
        if (!mongoose.isValidObjectId(assignedManufacturer)) {
          return NextResponse.json({ message: "Invalid manufacturer" }, { status: 400 });
        }
        const mfr = await User.findOne({ _id: assignedManufacturer, role: { $in: VENDOR_ROLES } }).select("isBlocked kycStatus email firstName");
        if (!mfr) return NextResponse.json({ message: "Manufacturer not found" }, { status: 404 });
        if (mfr.isBlocked) {
          return NextResponse.json({ message: "This manufacturer is blocked. Unblock it before assigning orders." }, { status: 400 });
        }
        if (mfr.kycStatus !== "APPROVED") {
          return NextResponse.json({ message: "This manufacturer's KYC is not approved yet. Approve it in KYC Approvals first." }, { status: 409 });
        }
        if (!vendorBrief && briefUnchecked(order)) {
          return NextResponse.json({ message: "Check the buyer's notes first, so no buyer name or logo reaches the manufacturer." }, { status: 409 });
        }
        set.assignedManufacturer = mfr._id;
        newVendor = mfr;
      } else {
        set.assignedManufacturer = null;
      }
    }

    if (targetCompletionDate !== undefined) {
      if (targetCompletionDate) {
        const d = new Date(targetCompletionDate);
        if (Number.isNaN(d.getTime())) return NextResponse.json({ message: "Invalid target date" }, { status: 400 });
        set.targetCompletionDate = d;
      } else {
        set.targetCompletionDate = null;
      }
    }

    if (adminNotes !== undefined) set.adminNotes = clean(adminNotes, 2000);

    if (carrierDetails) {
      const trackingUrl = clean(carrierDetails.trackingUrl, 500);
      if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) {
        return NextResponse.json({ message: "Courier tracking URL must start with http:// or https://" }, { status: 400 });
      }
      set["carrierDetails.carrierName"] = clean(carrierDetails.carrierName, 100);
      set["carrierDetails.trackingNumber"] = clean(carrierDetails.trackingNumber, 100);
      set["carrierDetails.trackingUrl"] = trackingUrl;
      set["carrierDetails.estimatedDelivery"] = clean(carrierDetails.estimatedDelivery, 50);
    }

    // "Delivered" needs a reason we can show later, whoever records it.
    const delivering = currentStage === "delivered" && order.currentStage !== "delivered";
    if (deliveryProof || delivering) {
      const proof = { method: deliveryProof?.method, receivedBy: clean(deliveryProof?.receivedBy, 80), note: clean(deliveryProof?.note, 300), at: new Date() };
      if (!delivering && order.currentStage !== "delivered") throw new RuleError("This order is not delivered yet.");
      if (!delivering && order.deliveryProof?.method) throw new RuleError("Proof of this delivery is already recorded.");
      if (!ADMIN_PROOFS.includes(proof.method)) throw new RuleError("Choose how you know that the customer received the order.", 400);
      if (proof.receivedBy.length < 2) throw new RuleError("Enter the name of the person who received the order.", 400);
      set.deliveryProof = proof;
    }

    let stageChanged = false;
    if (currentStage !== undefined) {
      if (!isValidStage(currentStage)) {
        return NextResponse.json({ message: "Invalid stage" }, { status: 400 });
      }
      if (currentStage !== order.currentStage) {
        assertStageMove(order, currentStage);
        if (order.buyerVerifiedAt) throw new RuleError("The delivery is already verified, so the stage is final.");
        if (order.currentStage === "order_received" && !order.poAcceptedAt) {
          throw new RuleError("Assign a manufacturer and wait for it to accept the purchase order first.");
        }
        if (currentStage === "delivered" && !order.deliveredAt) set.deliveredAt = new Date();
        if (currentStage === "dispatched" && !order.pickedUpAt) set.pickedUpAt = new Date();
        stageChanged = true;
        // Moved back by mistake: the next delivery needs its own date and proof.
        if (order.currentStage === "delivered") Object.assign(set, { deliveredAt: null, deliveryProof: { method: "" } });
        set["deliveryIssue.status"] = "";
        set.currentStage = currentStage;
        const derived = statusForStage(currentStage);
        if (derived) set.status = derived;
        if (currentStage === "dispatched" && !order.carrierDetails?.dispatchDate) {
          set["carrierDetails.dispatchDate"] = new Date();
        }
        push.push({
          stage: currentStage,
          title: STAGE_INFO[currentStage].title,
          note: clean(note, 500),
          actor: "admin",
          updatedAt: new Date(),
        });
      }
    }

    const update = { $set: set };
    if (push.length) update.$push = { stageHistory: { $each: push } };

    const updated = await populateOrder(
      Quote.findOneAndUpdate({ _id: quoteId, currentStage: stageMatch(order.currentStage) }, update, { returnDocument: "after", runValidators: true }).select(
        "-items.targetBudget -formalQuoteUrl -customizationFilePublicId"
      )
    );

    if (!updated) throw new RuleError("This order was just updated by someone else. Please refresh.");
    if (stageChanged) await syncEscrow(updated);
    const emailFailed = [];
    if (newVendor) {
      const { sent } = await sendMail({
        to: newVendor.email,
        subject: `New purchase order ${updated.manufacturerPoCode}`,
        html: simpleEmail({
          title: "You have a new purchase order",
          body: `Purchase order <strong>${updated.manufacturerPoCode}</strong> is waiting for you. Check the details and accept it to begin.`,
          href: `${getSiteUrl(req)}/manufacturer`,
          label: "OPEN MY ORDERS",
        }),
      });
      if (!sent) emailFailed.push("the manufacturer");
    }

    // Customer notification on key milestones (never blocks the response on failure)
    let notified = false;
    if (stageChanged && NOTIFY_STAGES.includes(currentStage)) {
      notified = await notifyCustomer(updated, currentStage, req);
      if (!notified) emailFailed.push("the customer");
    }

    return NextResponse.json({ success: true, order: updated, notified, emailFailed }, { status: 200 });
  } catch (error) {
    if (error.name === "RuleError") return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("Admin production update error:", error);
    return NextResponse.json({ message: "Failed to update order pipeline" }, { status: 500 });
  }
}

// POST: create a manufacturer account and send them an invite link
export async function POST(req) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ message: "Admin access required" }, { status: 403 });
    }
    await connectDb();

    const body = await req.json();
    const firstName = clean(body.firstName, 60);
    const lastName = clean(body.lastName, 60);
    const email = clean(body.email, 120).toLowerCase();

    if (!firstName || !lastName || !email) {
      return NextResponse.json({ message: "First name, last name and email are required" }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ message: "Please enter a valid email address" }, { status: 400 });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      const msg =
        existing.role === "manufacturer"
          ? "A manufacturer with this email already exists. Use “Resend invite” from the manufacturer list."
          : "This email already belongs to a customer or admin account. Please use a different email for the manufacturer.";
      return NextResponse.json({ message: msg }, { status: 409 });
    }

    const manufacturer = await User.create({
      firstName,
      lastName,
      email,
      mobile: clean(body.mobile, 20),
      role: "manufacturer",
      isVerified: true,
      password: null,
      workshopDetails: {
        workshopName: clean(body.workshopName, 120) || `${firstName}'s Workshop`,
        artisanCluster: clean(body.artisanCluster, 120) || "Begusarai, Bihar",
        specialization: clean(body.specialization, 120) || "Water Hyacinth Crafting",
        activeWeavers: Math.max(0, Number(body.activeWeavers) || 0),
      },
    });

    const invite = await inviteManufacturer(manufacturer, req);

    return NextResponse.json(
      {
        success: true,
        manufacturer: {
          _id: manufacturer._id,
          firstName,
          lastName,
          email,
          workshopDetails: manufacturer.workshopDetails,
          accountState: "invited",
        },
        ...invite,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create manufacturer error:", error);
    return NextResponse.json({ message: "Failed to create manufacturer account" }, { status: 500 });
  }
}
