require("dotenv").config();
const dns = require("dns");
const mongoose = require("mongoose");
const User = require("./models/userModel");
const Customer = require("./models/customerModel");
const Payment = require("./models/paymentModel");
const logger = require("./utils/logger");

const seedDatabase = async () => {
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/trust_crm";
  if (uri.startsWith("mongodb+srv://")) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  try {
    await mongoose.connect(uri);
    logger.info("Connected to MongoDB for seeding...");

    // 1. Create or ensure Admin account
    let adminUser = await User.findOne({ username: "admin" });
    if (!adminUser) {
      adminUser = await User.create({
        name: "Super Administrator",
        username: "admin",
        password: "Admin@12345",
        phone: "9876543210",
        role: "admin",
        isActive: true,
      });
      logger.info("Default Admin created: admin / Admin@12345");
    } else {
      logger.info("Admin user already exists.");
    }

    // 2. Create or ensure Sample Field User account
    let fieldUser = await User.findOne({ username: "user1" });
    if (!fieldUser) {
      fieldUser = await User.create({
        name: "Vignesh Kumar",
        username: "user1",
        password: "User@12345",
        phone: "9876543211",
        role: "user",
        isActive: true,
      });
      logger.info("Default User created: user1 / User@12345");
    } else {
      logger.info("Field user already exists.");
    }

    // 3. Create Sample Customers if empty
    const customerCount = await Customer.countDocuments();
    if (customerCount === 0) {
      const sampleCustomers = [
        {
          name: "Senthil Nathan",
          phone: "9840123456",
          email: "senthil.nathan@gmail.com",
          dob: new Date("1988-05-14"),
          qualification: "B.Tech",
          alternateNumber: "9444123456",
          bloodGroup: "O+",
          leadStatus: "Desire",
          location: "Chennai, Tamil Nadu",
          followUpDate: new Date(),
          remark: "Very supportive of education trust initiatives. Promised Rs 5000 donation.",
          createdBy: fieldUser._id,
          assignedTo: fieldUser._id,
          assignedToName: fieldUser.name,
          paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/sample-1`,
        },
        {
          name: "Ananya Sharma",
          phone: "9820123456",
          email: "ananya.sharma@yahoo.com",
          dob: new Date("1993-11-20"),
          qualification: "MBA",
          alternateNumber: "9820987654",
          bloodGroup: "A+",
          leadStatus: "Interested",
          location: "Bangalore, Karnataka",
          followUpDate: new Date(Date.now() + 86400000 * 2),
          remark: "Wants to contribute to child healthcare programs.",
          createdBy: fieldUser._id,
          assignedTo: fieldUser._id,
          assignedToName: fieldUser.name,
          paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/sample-2`,
        },
        {
          name: "Rajesh Kannan",
          phone: "9790123456",
          email: "rajesh.kannan@outlook.com",
          dob: new Date("1980-02-10"),
          qualification: "M.Sc",
          bloodGroup: "B+",
          leadStatus: "Awareness",
          location: "Coimbatore, Tamil Nadu",
          followUpDate: new Date(Date.now() + 86400000 * 5),
          remark: "Met at welfare expo. Follow up next week.",
          createdBy: adminUser._id,
          assignedTo: adminUser._id,
          assignedToName: adminUser.name,
          paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/sample-3`,
        },
        {
          name: "Dr. K. Meenakshi",
          phone: "9940123456",
          email: "dr.meenakshi@gmail.com",
          dob: new Date("1975-08-25"),
          qualification: "MBBS, MD",
          alternateNumber: "9940123457",
          bloodGroup: "AB+",
          leadStatus: "Desire",
          location: "Madurai, Tamil Nadu",
          followUpDate: new Date(),
          remark: "Regular donor for elderly home support.",
          createdBy: fieldUser._id,
          assignedTo: fieldUser._id,
          assignedToName: fieldUser.name,
          paymentUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/donate/sample-4`,
        },
      ];

      for (const sc of sampleCustomers) {
        const cust = await Customer.create(sc);
        cust.lastRemarks.push({
          remark: sc.remark,
          updatedBy: sc.createdBy,
          updatedByName: "System Seed",
          updatedAt: new Date(),
        });
        await cust.save();
      }
      logger.info(`Seeded ${sampleCustomers.length} sample customers.`);

      // Seed a few sample payments to showcase cards and charts
      const firstCust = await Customer.findOne({ name: "Senthil Nathan" });
      const fourthCust = await Customer.findOne({ name: "Dr. K. Meenakshi" });

      if (firstCust) {
        await Payment.create({
          razorpayPaymentId: "pay_sample_001",
          customer: firstCust._id,
          customerId: firstCust.customerId,
          user: fieldUser._id,
          amount: 5000,
          currency: "INR",
          status: "captured",
          method: "upi",
          source: "whatsapp_marketing",
          paidAt: new Date(),
        });
        firstCust.totalPaid = 5000;
        firstCust.isDonor = true;
        firstCust.donationCount = 1;
        firstCust.lastDonationDate = new Date();
        await firstCust.save();
      }

      if (fourthCust) {
        await Payment.create({
          razorpayPaymentId: "pay_sample_002",
          customer: fourthCust._id,
          customerId: fourthCust.customerId,
          user: fieldUser._id,
          amount: 10000,
          currency: "INR",
          status: "captured",
          method: "netbanking",
          source: "email_marketing",
          paidAt: new Date(Date.now() - 86400000 * 2), // 2 days ago
        });
        fourthCust.totalPaid = 10000;
        fourthCust.isDonor = true;
        fourthCust.donationCount = 1;
        fourthCust.lastDonationDate = new Date();
        await fourthCust.save();
      }

      logger.info("Sample donations seeded successfully.");
    }

    logger.info("Seeding complete! You can login with:");
    logger.info("Admin: admin / Admin@12345");
    logger.info("User:  user1 / User@12345");
    process.exit(0);
  } catch (err) {
    logger.error(`Seeding failed: ${err.message}`);
    process.exit(1);
  }
};

seedDatabase();

