const User = require("../models/userModel");
const Customer = require("../models/customerModel");
const Payment = require("../models/paymentModel");
const logger = require("../utils/logger");

const getTodayRange = () => {
  const istDateStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const start = new Date(`${istDateStr}T00:00:00.000+05:30`);
  const end = new Date(`${istDateStr}T23:59:59.999+05:30`);
  return { start, end };
};

const getLast30DaysRange = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 30);
  start.setHours(0, 0, 0, 0);
  return { start, end };
};

// ================= 8 DASHBOARD CARDS + CHARTS =================
const getDashboardMetrics = async (req, res) => {
  try {
    const isAdmin = req.user.role === "admin";
    const { userId } = req.query; // If admin filters by user

    const customerQuery = { isDeleted: false };
    const paymentQuery = { status: "captured" };

    if (!isAdmin) {
      customerQuery.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
      paymentQuery.user = req.user._id;
    } else if (userId && userId !== "all") {
      customerQuery.$or = [{ assignedTo: userId }, { createdBy: userId }];
      paymentQuery.user = userId;
    }

    const { start: todayStart, end: todayEnd } = getTodayRange();
    const { start: lastMonthStart, end: lastMonthEnd } = getLast30DaysRange();

    const todayCallsQuery = {
      ...customerQuery,
      $and: [
        ...(customerQuery.$and || []),
        {
          $or: [
            { createdAt: { $gte: todayStart, $lte: todayEnd } },
            { updatedAt: { $gte: todayStart, $lte: todayEnd } },
          ],
        },
      ],
    };

    const [
      totalUsers,
      totalCustomers,
      todayCallsCount,
      totalAmountResult,
      distinctPaidCustomers,
      emailMarketingAmountResult,
      whatsappMarketingAmountResult,
      todayAmountResult,
      lastMonthAmountResult,
      leadStatusBreakdown,
      bloodGroupBreakdown,
      recentDonations,
    ] = await Promise.all([
      // 1: How many users (active or total users in system)
      User.countDocuments({ isActive: true }),

      // 2: Customers count
      Customer.countDocuments(customerQuery),

      // Today Calls (customers created or updated today)
      Customer.countDocuments(todayCallsQuery),

      // 3: Total amount collected
      Payment.aggregate([
        { $match: paymentQuery },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),

      // 4: Total customer paid (count of distinct customers who paid)
      Payment.distinct("customer", paymentQuery),

      // 5: Total amount collected through Email marketing
      Payment.aggregate([
        { $match: { ...paymentQuery, source: "email_marketing" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),

      // 6: Total amount collected through WhatsApp marketing
      Payment.aggregate([
        { $match: { ...paymentQuery, source: "whatsapp_marketing" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),

      // 7: Today total amount collected
      Payment.aggregate([
        {
          $match: {
            ...paymentQuery,
            paidAt: { $gte: todayStart, $lte: todayEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),

      // 8: Last month collected amount
      Payment.aggregate([
        {
          $match: {
            ...paymentQuery,
            paidAt: { $gte: lastMonthStart, $lte: lastMonthEnd },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),

      // Chart 1: Lead Status Funnel Breakdown
      Customer.aggregate([
        { $match: customerQuery },
        { $group: { _id: "$leadStatus", count: { $sum: 1 } } },
      ]),

      // Chart 2: Blood Group Breakdown
      Customer.aggregate([
        { $match: { ...customerQuery, bloodGroup: { $ne: "" } } },
        { $group: { _id: "$bloodGroup", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),

      // Recent 5 Donations
      Payment.find(paymentQuery)
        .sort({ paidAt: -1 })
        .limit(5)
        .populate("customer", "name customerId phone")
        .populate("user", "name username"),
    ]);

    const cards = {
      usersCount: totalUsers,
      customersCount: totalCustomers,
      todayCallsCount,
      totalAmountCollected: totalAmountResult[0]?.total || 0,
      totalCustomerPaid: distinctPaidCustomers.length || 0,
      emailMarketingAmount: emailMarketingAmountResult[0]?.total || 0,
      whatsappMarketingAmount: whatsappMarketingAmountResult[0]?.total || 0,
      todayAmountCollected: todayAmountResult[0]?.total || 0,
      lastMonthAmountCollected: lastMonthAmountResult[0]?.total || 0,
    };

    res.json({
      success: true,
      cards,
      leadStatusBreakdown,
      bloodGroupBreakdown,
      recentDonations,
    });
  } catch (error) {
    logger.error(`Dashboard metrics error: ${error.message}`);
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getDashboardMetrics,
};

