const { z } = require("zod");

// 1. Auth Schemas
const loginSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username too long")
    .trim(),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100, "Password too long"),
  otp: z.string().optional(),
});

const createUserSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100).trim(),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username can only contain alphanumeric characters and _.-")
    .trim()
    .toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  phone: z.string().min(10, "Phone number must be at least 10 digits").max(15).trim(),
  role: z.enum(["admin", "user"]).default("user"),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  phone: z.string().min(10).max(15).trim().optional(),
  role: z.enum(["admin", "user"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
});

// 2. Customer Schemas
const bloodGroups = ["", "O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-", "Unknown"];
const leadStatuses = ["Awareness", "Interested", "Desire"];

const customerCreateSchema = z.object({
  name: z.string().min(2, "Name is required").max(120).trim(),
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number too long")
    .trim(),
  email: z.string().email("Invalid email format").optional().or(z.literal("")).nullable(),
  dob: z.string().optional().nullable(),
  qualification: z.string().max(100).optional().nullable(),
  alternateNumber: z.string().max(20).optional().nullable(),
  bloodGroup: z.enum(bloodGroups).optional().nullable().default(""),
  leadStatus: z.enum(leadStatuses).optional().default("Awareness"),
  location: z.string().max(150).optional().nullable().default(""),
  followUpDate: z.string().optional().nullable(),
  remark: z.string().max(5000).optional().nullable().default(""),
  assignedTo: z.string().optional().nullable(),
  marketingConsent: z.boolean().optional().default(true),
});

const customerUpdateSchema = z.object({
  name: z.string().min(2).max(120).trim().optional(),
  phone: z.string().min(10).max(15).trim().optional(),
  email: z.string().email("Invalid email format").optional().or(z.literal("")).nullable(),
  dob: z.string().optional().nullable(),
  qualification: z.string().max(100).optional().nullable(),
  alternateNumber: z.string().max(20).optional().nullable(),
  bloodGroup: z.enum(bloodGroups).optional(),
  leadStatus: z.enum(leadStatuses).optional(),
  location: z.string().max(150).optional(),
  followUpDate: z.string().optional().nullable(),
  remark: z.string().max(5000).optional(),
  assignedTo: z.string().optional().nullable(),
  sendResponse: z.boolean().optional().default(false), // User checked "Send response"
  marketingConsent: z.boolean().optional(),
});

// 3. Marketing Schemas
const bulkEmailSchema = z.object({
  customerIds: z.array(z.string()).min(1, "Please select at least one customer"),
  subject: z.string().min(1, "Subject is required").max(200).trim(),
  body: z.string().min(1, "Email body is required").max(20000),
  theme: z.string().max(50).optional().default("trust_blue"),
  accent: z.string().max(20).optional(),
  signature: z.string().max(2000).optional(),
  campaignName: z.string().max(100).optional(),
});

const bulkWhatsAppSchema = z.object({
  customerIds: z.array(z.string()).min(1, "Please select at least one customer"),
  templateName: z.string().min(1, "Template name is required").trim(),
  templateVars: z.array(z.string()).optional().default([]),
  hasButton: z.boolean().optional().default(false),
  buttonVar: z.string().optional().default(""),
  category: z.enum(["MARKETING", "UTILITY"]).optional().default("MARKETING"),
  campaignName: z.string().max(100).optional(),
});

// 4. Payment Reconcile Schema
const manualPaymentSchema = z.object({
  customerId: z.string().min(1, "Customer ID is required"),
  amount: z.number().positive("Amount must be greater than 0"),
  razorpayPaymentId: z.string().min(1, "Payment ID is required"),
  method: z.string().optional().default("upi"),
  source: z.enum(["direct_link", "email_marketing", "whatsapp_marketing", "manual_reconciliation"]).default("manual_reconciliation"),
  notes: z.record(z.string()).optional(),
});

module.exports = {
  loginSchema,
  createUserSchema,
  updateUserSchema,
  customerCreateSchema,
  customerUpdateSchema,
  bulkEmailSchema,
  bulkWhatsAppSchema,
  manualPaymentSchema,
};

