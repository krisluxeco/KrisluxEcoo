import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import EscrowLedger from "@/models/escrowLedger.model";
import CustomDesign from "@/models/customDesign.model";
import Lead from "@/models/Lead.model";
import { Catalog } from "@/models/catalog.model";
import PartnerApplication from "@/models/partnerApplication.model";
import JobApplication from "@/models/jobApplication.model";
import { ORDER_VIEWS, PRODUCTION_SCOPE, filterForView } from "@/lib/orderViews";

/** How many orders are in each Running Orders view, plus partners waiting for KYC. */
export async function getOrderCounts(payoutOrderIds) {
  const [views, kyc] = await Promise.all([
    Promise.all(ORDER_VIEWS.map((v) => Quote.countDocuments({ $and: [PRODUCTION_SCOPE, filterForView(v, payoutOrderIds)] }))),
    User.countDocuments({ kycStatus: "PENDING_APPROVAL", "kycDocs.submittedAt": { $ne: null } }),
  ]);
  return { ...Object.fromEntries(ORDER_VIEWS.map((v, i) => [v, views[i]])), kyc_review: kyc };
}

/** Every number that tells the admin where work is waiting. Used by the menu and the dashboard. */
export async function getAdminCounts() {
  await connectDb();
  const payoutOrderIds = await EscrowLedger.distinct("orderId", { releaseStatus: "ELIGIBLE", amount: { $gt: 0 } });
  const [orders, pending, quoted, designs, leads, catalogs, applications, invites_due, job_applications] = await Promise.all([
    getOrderCounts(payoutOrderIds),
    Quote.countDocuments({ status: "Pending" }),
    Quote.countDocuments({ status: { $in: ["Quoted", "Sample Sent"] } }),
    CustomDesign.countDocuments({ status: "Pending" }),
    Lead.countDocuments({ status: "new" }),
    Catalog.countDocuments({ status: "Pending" }),
    PartnerApplication.countDocuments({ status: "applied" }),
    PartnerApplication.countDocuments({ status: "passed" }),
    JobApplication.countDocuments({ status: "new" }),
  ]);
  return { ...orders, pending, quoted, designs, leads, catalogs, applications, invites_due, job_applications };
}
