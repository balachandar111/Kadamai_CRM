const fs = require("fs");
const path = require("path");
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const cloudinary = require("cloudinary").v2;
const logger = require("./logger");

const configureCloudinary = () => {
  const cloud_name = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const api_key = (process.env.CLOUDINARY_API_KEY || "").trim();
  const api_secret = (process.env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloud_name || !api_key || !api_secret) return false;
  cloudinary.config({ cloud_name, api_key, api_secret });
  return true;
};

const loadTrustLogoBytes = () => {
  const candidates = [
    path.join(__dirname, "../assets/logo.png"),
    path.join(__dirname, "../../frontend/public/logo.png"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p);
      }
    } catch {
      // try next path
    }
  }
  return null;
};

const truncateText = (text, maxLen = 34) => {
  const s = String(text || "-").trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 3)}...` : s;
};

const buildReceiptPdfBuffer = async ({ payment, customer }) => {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const { width, height } = page.getSize();
  const margin = 40;
  const contentWidth = width - margin * 2; // 515.28

  // Colors
  const navy = rgb(0.059, 0.161, 0.290); // #0f294a
  const blue = rgb(0.114, 0.306, 0.847); // #1d4ed8
  const gold = rgb(0.851, 0.467, 0.024); // #d97706
  const emerald = rgb(0.020, 0.588, 0.412); // #059669
  const emeraldDark = rgb(0.024, 0.373, 0.275); // #065f46
  const emeraldBg = rgb(0.925, 0.992, 0.961); // #ecfdf5
  const emeraldBorder = rgb(0.655, 0.953, 0.816); // #a7f3d0
  const slate900 = rgb(0.059, 0.090, 0.165); // #0f172a
  const slate600 = rgb(0.278, 0.333, 0.412); // #475569
  const slate400 = rgb(0.580, 0.639, 0.722); // #94a3b8
  const slate100 = rgb(0.973, 0.980, 0.988); // #f8fafc
  const borderGray = rgb(0.820, 0.855, 0.902); // #d1d5db
  const white = rgb(1, 1, 1);

  // Outer Receipt Card Frame
  page.drawRectangle({
    x: margin - 10,
    y: 42,
    width: contentWidth + 20,
    height: height - 72,
    color: white,
    borderColor: borderGray,
    borderWidth: 1,
  });

  // 1. Top Navy Header Banner
  const bannerHeight = 108;
  const bannerY = height - 30 - bannerHeight;
  page.drawRectangle({
    x: margin - 10,
    y: bannerY,
    width: contentWidth + 20,
    height: bannerHeight,
    color: navy,
  });

  // Gold bottom accent strip on header
  page.drawRectangle({
    x: margin - 10,
    y: bannerY,
    width: contentWidth + 20,
    height: 4,
    color: gold,
  });

  // Trust Logo (White rounded-feel frame + embedded PNG)
  const logoBytes = loadTrustLogoBytes();
  if (logoBytes) {
    try {
      const logoImage = await pdfDoc.embedPng(logoBytes);
      const logoSize = 62;
      const logoX = margin + 8;
      const logoY = bannerY + (bannerHeight - logoSize) / 2 + 2;

      page.drawRectangle({
        x: logoX - 3,
        y: logoY - 3,
        width: logoSize + 6,
        height: logoSize + 6,
        color: white,
      });

      page.drawImage(logoImage, {
        x: logoX,
        y: logoY,
        width: logoSize,
        height: logoSize,
      });
    } catch (logoErr) {
      logger.warn(`Could not embed logo in PDF receipt: ${logoErr.message}`);
    }
  }

  // Trust Title & Subtitle
  const titleX = logoBytes ? margin + 86 : margin + 8;
  page.drawText("KADAMAI SOCIAL WELFARE TRUST", {
    x: titleX,
    y: bannerY + 68,
    size: 16.5,
    font: fontBold,
    color: white,
  });

  page.drawText("OFFICIAL DONATION & CONTRIBUTION RECEIPT", {
    x: titleX,
    y: bannerY + 48,
    size: 9.5,
    font: fontBold,
    color: rgb(0.749, 0.859, 0.996),
  });

  page.drawText("Registered Non-Profit Charitable Trust  |  Transparent Giving & Welfare", {
    x: titleX,
    y: bannerY + 30,
    size: 8.2,
    font: fontRegular,
    color: slate400,
  });

  // Verified Badge on Top Right
  page.drawRectangle({
    x: width - margin - 92,
    y: bannerY + 64,
    width: 86,
    height: 20,
    color: emerald,
  });
  page.drawText("PAID / VERIFIED", {
    x: width - margin - 84,
    y: bannerY + 70,
    size: 8,
    font: fontBold,
    color: white,
  });

  // 2. Receipt Metadata Strip
  const metaY = bannerY - 54;
  page.drawRectangle({
    x: margin,
    y: metaY,
    width: contentWidth,
    height: 42,
    color: slate100,
    borderColor: borderGray,
    borderWidth: 1,
  });

  const paidDate = new Date(payment.paidAt || Date.now()).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  const receiptNo = `RCT-${payment.razorpayPaymentId || payment._id}`;

  page.drawText("RECEIPT NUMBER", {
    x: margin + 14,
    y: metaY + 26,
    size: 7.5,
    font: fontBold,
    color: slate600,
  });
  page.drawText(truncateText(receiptNo, 34), {
    x: margin + 14,
    y: metaY + 11,
    size: 10,
    font: fontBold,
    color: slate900,
  });

  page.drawText("DATE & TIME (IST)", {
    x: margin + 320,
    y: metaY + 26,
    size: 7.5,
    font: fontBold,
    color: slate600,
  });
  page.drawText(paidDate, {
    x: margin + 320,
    y: metaY + 11,
    size: 10,
    font: fontBold,
    color: slate900,
  });

  // 3. Donor / Supporter Details Box
  const donorBoxY = metaY - 126;
  const donorBoxH = 112;
  page.drawRectangle({
    x: margin,
    y: donorBoxY,
    width: contentWidth,
    height: donorBoxH,
    color: white,
    borderColor: borderGray,
    borderWidth: 1,
  });

  // Box header bar
  page.drawRectangle({
    x: margin,
    y: donorBoxY + donorBoxH - 24,
    width: contentWidth,
    height: 24,
    color: rgb(0.937, 0.965, 1), // #eff6ff
    borderColor: borderGray,
    borderWidth: 1,
  });
  page.drawText("DONOR / SUPPORTER DETAILS", {
    x: margin + 14,
    y: donorBoxY + donorBoxH - 16,
    size: 8.5,
    font: fontBold,
    color: blue,
  });

  // Left & Right Columns inside Donor Box
  const leftRows = [
    ["Donor Name", truncateText(customer.name || "-", 28)],
    ["Supporter ID", truncateText(customer.customerId || "-", 24)],
    ["Email Address", truncateText(customer.email || "-", 30)],
  ];
  const rightRows = [
    ["Mobile Number", truncateText(customer.phone || "-", 20)],
    ["Location", truncateText(customer.location || "-", 24)],
    ["Blood Group", truncateText(customer.bloodGroup || "-", 12)],
  ];

  leftRows.forEach(([lbl, val], i) => {
    const rowY = donorBoxY + donorBoxH - 44 - i * 22;
    page.drawText(lbl, { x: margin + 14, y: rowY, size: 8.8, font: fontRegular, color: slate600 });
    page.drawText(":", { x: margin + 92, y: rowY, size: 8.8, font: fontRegular, color: slate600 });
    page.drawText(val, { x: margin + 102, y: rowY, size: 9.2, font: fontBold, color: slate900 });
  });

  rightRows.forEach(([lbl, val], i) => {
    const rowY = donorBoxY + donorBoxH - 44 - i * 22;
    page.drawText(lbl, { x: margin + 285, y: rowY, size: 8.8, font: fontRegular, color: slate600 });
    page.drawText(":", { x: margin + 362, y: rowY, size: 8.8, font: fontRegular, color: slate600 });
    page.drawText(val, { x: margin + 372, y: rowY, size: 9.2, font: fontBold, color: slate900 });
  });

  // 4. Contribution & Transaction Summary Table
  const tableBoxY = donorBoxY - 156;
  const tableBoxH = 140;
  page.drawRectangle({
    x: margin,
    y: tableBoxY,
    width: contentWidth,
    height: tableBoxH,
    color: white,
    borderColor: borderGray,
    borderWidth: 1,
  });

  // Table Section Header
  page.drawRectangle({
    x: margin,
    y: tableBoxY + tableBoxH - 24,
    width: contentWidth,
    height: 24,
    color: emeraldBg,
    borderColor: emeraldBorder,
    borderWidth: 1,
  });
  page.drawText("CONTRIBUTION & PAYMENT SUMMARY", {
    x: margin + 14,
    y: tableBoxY + tableBoxH - 16,
    size: 8.5,
    font: fontBold,
    color: emeraldDark,
  });

  // Table Columns Header
  const colHeaderY = tableBoxY + tableBoxH - 44;
  page.drawText("DESCRIPTION", { x: margin + 14, y: colHeaderY, size: 8, font: fontBold, color: slate600 });
  page.drawText("METHOD", { x: margin + 225, y: colHeaderY, size: 8, font: fontBold, color: slate600 });
  page.drawText("CHANNEL", { x: margin + 295, y: colHeaderY, size: 8, font: fontBold, color: slate600 });
  page.drawText("AMOUNT (INR)", { x: margin + 415, y: colHeaderY, size: 8, font: fontBold, color: slate600 });

  page.drawLine({
    start: { x: margin + 10, y: colHeaderY - 7 },
    end: { x: margin + contentWidth - 10, y: colHeaderY - 7 },
    thickness: 0.8,
    color: borderGray,
  });

  // Table Data Row
  const dataRowY = colHeaderY - 26;
  const amountFormatted = `INR ${Number(payment.amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const methodLabel = String(payment.method || "UPI").toUpperCase();
  const sourceLabel = String(payment.source || "direct_link").replace(/_/g, " ").toUpperCase();

  page.drawText("Voluntary Trust Welfare Donation", {
    x: margin + 14,
    y: dataRowY,
    size: 9.5,
    font: fontBold,
    color: slate900,
  });
  page.drawText(methodLabel, {
    x: margin + 225,
    y: dataRowY,
    size: 9,
    font: fontRegular,
    color: slate900,
  });
  page.drawText(truncateText(sourceLabel, 18), {
    x: margin + 295,
    y: dataRowY,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });
  page.drawText(amountFormatted, {
    x: margin + 415,
    y: dataRowY,
    size: 10,
    font: fontBold,
    color: emerald,
  });

  // Highlighted Total Bar
  const totalBarY = tableBoxY + 34;
  page.drawRectangle({
    x: margin + 10,
    y: totalBarY,
    width: contentWidth - 20,
    height: 30,
    color: emeraldBg,
    borderColor: emeraldBorder,
    borderWidth: 1,
  });
  page.drawText("TOTAL CONTRIBUTION RECEIVED", {
    x: margin + 20,
    y: totalBarY + 11,
    size: 9,
    font: fontBold,
    color: emeraldDark,
  });
  page.drawText(amountFormatted, {
    x: margin + 398,
    y: totalBarY + 10,
    size: 12,
    font: fontBold,
    color: emerald,
  });

  // Transaction Reference Line
  page.drawText(`Razorpay Payment ID: ${payment.razorpayPaymentId || "-"}`, {
    x: margin + 14,
    y: tableBoxY + 12,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });
  if (payment.razorpayPaymentLinkId) {
    page.drawText(`Link Ref: ${payment.razorpayPaymentLinkId}`, {
      x: margin + 305,
      y: tableBoxY + 12,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    });
  }

  // 5. Gratitude & Compliance Box
  const noteBoxY = tableBoxY - 76;
  page.drawRectangle({
    x: margin,
    y: noteBoxY,
    width: contentWidth,
    height: 58,
    color: slate100,
    borderColor: borderGray,
    borderWidth: 1,
  });
  page.drawText("ACKNOWLEDGEMENT & TAX NOTE", {
    x: margin + 14,
    y: noteBoxY + 41,
    size: 8,
    font: fontBold,
    color: slate900,
  });
  page.drawText(
    "We sincerely thank you for your generous contribution towards Kadamai Social Welfare Trust initiatives.",
    {
      x: margin + 14,
      y: noteBoxY + 25,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    }
  );
  page.drawText(
    "Please retain this official receipt for your personal and tax records.",
    {
      x: margin + 14,
      y: noteBoxY + 11,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    }
  );

  // 6. Signature & Verification Footer
  const sigY = noteBoxY - 82;
  page.drawText("Payment Gateway Verification", {
    x: margin + 10,
    y: sigY + 34,
    size: 8.5,
    font: fontBold,
    color: slate900,
  });
  page.drawText("Razorpay 256-Bit SSL Encrypted", {
    x: margin + 10,
    y: sigY + 20,
    size: 8.2,
    font: fontRegular,
    color: slate600,
  });
  page.drawText("Status: Verified & Recorded", {
    x: margin + 10,
    y: sigY + 7,
    size: 8.2,
    font: fontBold,
    color: emerald,
  });

  page.drawLine({
    start: { x: margin + 335, y: sigY + 26 },
    end: { x: margin + contentWidth - 10, y: sigY + 26 },
    thickness: 1,
    color: slate600,
  });
  page.drawText("Authorized Signatory", {
    x: margin + 375,
    y: sigY + 12,
    size: 8.8,
    font: fontBold,
    color: slate900,
  });
  page.drawText("Kadamai Social Welfare Trust", {
    x: margin + 358,
    y: sigY,
    size: 8,
    font: fontRegular,
    color: slate600,
  });

  // Bottom Disclaimer
  page.drawLine({
    start: { x: margin, y: 74 },
    end: { x: margin + contentWidth, y: 74 },
    thickness: 0.6,
    color: borderGray,
  });
  page.drawText(
    "This is a computer-generated official receipt from Kadamai CRM and does not require a physical signature.",
    {
      x: margin + 45,
      y: 57,
      size: 8,
      font: fontRegular,
      color: slate400,
    }
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
};

const generateAndUploadReceipt = async ({ payment, customer }) => {
  try {
    if (!configureCloudinary()) {
      logger.warn("Cloudinary credentials not configured; skipping receipt upload.");
      return { receiptUrl: "", receiptPublicId: "" };
    }

    const pdfBuffer = await buildReceiptPdfBuffer({ payment, customer });
    const safeId = String(payment.razorpayPaymentId || payment._id).replace(/[^a-zA-Z0-9_-]/g, "_");

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "kadamai_crm/receipts",
          public_id: `receipt_${safeId}.pdf`,
          resource_type: "raw",
          overwrite: true,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );
      stream.end(pdfBuffer);
    });

    logger.info(`Donation receipt uploaded to Cloudinary: ${uploadResult.secure_url}`);
    return {
      receiptUrl: uploadResult.secure_url || "",
      receiptPublicId: uploadResult.public_id || "",
    };
  } catch (err) {
    logger.error(`Receipt generation/upload error: ${err.message}`);
    return { receiptUrl: "", receiptPublicId: "" };
  }
};

module.exports = {
  buildReceiptPdfBuffer,
  generateAndUploadReceipt,
};
