# Trust Donation Management CRM (Kadamai CRM)

A secure, full-stack **MERN** (MongoDB, Express.js, React 18, Node.js) application designed for Trusts, NGOs, and Donation Management organizations. Built with **Role-Based Access Control (Admin & User roles)**, **Razorpay Payment Integration** with unique donor links, **Botify WhatsApp Partner Integration**, **Email Marketing Engine**, and strict adherence to the **10-Module Security Implementation Checklist**.

---

## 🚀 Key Features

### 1. Two Distinct Roles
- **Admin**:
  - **Dashboard**: System-wide view of all 8 KPI cards, visual charts (Lead stage funnel, blood group breakdown), and real-time donations.
  - **User Management**: Create, edit, and activate/deactivate staff accounts.
  - **Customer Management**: Access all donors with staff-filtering dropdown. Top 3 cards reflect selected staff member or aggregate. Multi-filter by location, blood group, donor status, lead status, customer ID, and phone number.
  - **Reminders Calendar**: View follow-ups across all staff or filter by individual officer.
  - **Marketing**: Broadcast bulk Emails & WhatsApp messages across donors with dynamic tokens.
  - **Payments Ledger**: Top 6 KPI cards, complete transaction logs, and customer donation profiles.
  - **Security & Audit Logs**: Immutable audit log tracking logins, lockouts, 2FA, customer updates, payments, and data exports.
  - **Two-Factor Authentication (2FA)**: Google Authenticator / Authy TOTP integration.
- **User (Field Staff / Officer)**:
  - **Dashboard**: 8 KPI cards reflecting assigned donors and team stats.
  - **Customers**: Add customers with automated customer-specific Razorpay donation links and Botify WhatsApp template messages. Edit customers with an explicit **"Send WhatsApp Response"** checkbox.
  - **Reminders Calendar**: Interactive calendar highlighting follow-up dates and quick rescheduling.
  - **Marketing**: Send Email and WhatsApp campaigns to assigned donors.
  - **Payments**: 6 KPI cards and donation records for assigned donors.

---

### 2. Exact Card Configurations

#### A. Main Dashboard (8 Cards)
1. **How many users**
2. **Customers** (Total count)
3. **Total amount collected**
4. **Total customer paid** (Distinct paying donors)
5. **Total amount collected through Email marketing**
6. **Total amount collected through WhatsApp marketing**
7. **Today total amount collected**
8. **Last month collected amount** (Last 30 days)

#### B. Customer Section (Top 3 Cards)
1. **Total customers**
2. **Total amount collected today**
3. **Total amount the user collected in last one month**
*(In Admin view, selecting a specific user updates these 3 cards to that user's metrics)*

#### C. Payments Section (Top 6 Cards)
1. **Total amount collected**
2. **Total customer paid**
3. **Total amount collected through Email marketing**
4. **Total amount collected through WhatsApp marketing**
5. **Today total amount collected**
6. **Last month collected amount**

---

### 3. Customer Data & Workflow
- **Creation Fields**: Name, Phone number, Date of Birth, Qualification, Alternate Number, Blood Group (`O+`, `A+`, `B+`, `AB+`, `O-`, `A-`, `B-`, `AB-`), Lead status (`Awareness`, `Interested`, `Desire`), Location, Follow-up date, Remark (textarea).
- **Auto-generated Customer ID**: Format `TR-00001`, `TR-00002`...
- **Customer-Specific Payment Link**: Generates a unique Razorpay donation link for each customer (`/donate/:id?cid=TR-00001`). When paid, funds are attributed directly to that specific customer's `totalPaid` and `isDonor` fields.
- **Botify WhatsApp Trigger**: Instantly dispatches a WhatsApp template message containing the donor's unique payment link upon creation.
- **Edit / Update**: When editing a customer, the system prompts with a checkbox: *"Send WhatsApp Response Message to Customer"*. Ticking it immediately resends the updated message with their payment link.

---

## 🛠️ Tech Stack & Architecture

- **Backend**: Node.js v24, Express.js, Mongoose 8 (MongoDB), Pino, Helmet, Express Rate Limit, Zod, Bcrypt, JsonWebToken, Otplib, QRCode, Razorpay, Nodemailer.
- **Frontend**: React 18, Vite, React Router v6, React Calendar, Recharts, React Icons, Axios, XLSX, File-Saver.
- **Database**: Local MongoDB (`mongodb://127.0.0.1:27017/trust_crm`).

---

## 📦 Getting Started

### 1. Prerequisites
- **Node.js** v18+ (tested on Node v24)
- **MongoDB** running locally on `localhost:27017`

### 2. Backend Setup
```bash
cd backend
npm install
```

Configure your `backend/.env` file:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/trust_crm
JWT_SECRET=super_secure_jwt_secret_trust_crm_2026_!@#$
JWT_REFRESH_SECRET=super_secure_refresh_secret_trust_crm_2026_!@#$

# Razorpay credentials
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
RAZORPAY_SIMULATION_MODE=true

# Botify WhatsApp credentials
BOTIFY_API_KEY=your_botify_api_key
BOTIFY_API_URL=https://login.botify.in/api/whatsapp/external
BOTIFY_TEMPLATE_NAME=trust_donation_link
WHATSAPP_ENABLED=true

# Email Marketing (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

Seed the default Admin and User accounts:
```bash
npm run seed
```

Start the backend server:
```bash
npm run dev
# or: npm start
```

Default seeded credentials:
- **Admin**: `admin` / `Admin@12345`
- **User**: `user1` / `User@12345`

---

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## 🛡️ Security Implementation Compliance
Refer to [SECURITY_CHECKLIST_VERIFICATION.md](file:///d:/BlingTechConnect-Traniee/main%20projects/Kadamai_CRM/SECURITY_CHECKLIST_VERIFICATION.md) for the complete item-by-item verification against the 10-module checklist.

