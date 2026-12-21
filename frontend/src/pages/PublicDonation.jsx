import React, { useState, useEffect } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FaShieldAlt,
  FaRupeeSign,
  FaLock,
} from "react-icons/fa";

const PublicDonation = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const source = searchParams.get("source") || "direct_link";
  const campaignTag = searchParams.get("camp") || "";

  const [customerInfo, setCustomerInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [amount, setAmount] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const fetchCustomer = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get(`/api/payments/public/customer/${id}`);
        if (data.success) {
          setCustomerInfo(data);
        } else {
          setError(data.message || "Invalid donation link.");
        }
      } catch (err) {
        setError(err.response?.data?.message || "Invalid or expired donation link.");
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchCustomer();
  }, [id]);

  const numAmount = Number(amount);
  const isValidAmount = !isNaN(numAmount) && numAmount > 0;

  const handlePay = async () => {
    if (!isValidAmount) {
      alert("Please enter a valid donation amount.");
      return;
    }

    try {
      setPaying(true);

      // 1. Create a Razorpay payment link for the exact entered amount
      const linkRes = await axios.post("/api/payments/public/create-link", {
        customerId: customerInfo.customer.customerId,
        amount: numAmount,
        source,
        campaignTag,
      });

      if (linkRes.data.success && !linkRes.data.isSimulation && linkRes.data.paymentUrl) {
        // Redirect customer directly to Razorpay Payment Page
        window.location.href = linkRes.data.paymentUrl;
        return;
      }

      // Simulation fallback: record payment & navigate to separate success page
      const res = await axios.post("/api/payments/public/record", {
        customerId: customerInfo.customer.customerId,
        amount: numAmount,
        source: source,
        method: "upi",
        notes: {
          campaignTag,
          donorName: customerInfo.customer.name,
        },
      });

      if (res.data.success) {
        const params = new URLSearchParams({
          cid: customerInfo.customer.customerId,
          name: customerInfo.customer.name,
          amount: String(numAmount),
          pid: res.data.payment.razorpayPaymentId,
        });
        navigate(`/donate-success?${params.toString()}`);
      }
    } catch (err) {
      alert("Payment error: " + (err.response?.data?.message || err.message));
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc" }}>
        <p style={{ color: "#64748b" }}>Loading secure donation portal...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", padding: "20px" }}>
        <div style={{ maxWidth: "420px", background: "#ffffff", padding: "30px", borderRadius: "12px", textAlign: "center", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)" }}>
          <h3 style={{ color: "#ef4444", marginBottom: "8px" }}>Link Error</h3>
          <p style={{ color: "#64748b" }}>{error}</p>
        </div>
      </div>
    );
  }

  const cust = customerInfo?.customer;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #eff6ff 0%, #f8fafc 100%)",
        padding: "40px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "480px",
          background: "#ffffff",
          borderRadius: "20px",
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)",
          overflow: "hidden",
          border: "1px solid #e2e8f0",
        }}
      >
        {/* Header */}
        <div
          style={{
            background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
            padding: "28px 24px",
            color: "#ffffff",
            textAlign: "center",
          }}
        >
          <img
            src="/logo.png"
            alt="Trust Logo"
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "14px",
              objectFit: "cover",
              margin: "0 auto 12px",
              display: "block",
              border: "2px solid rgba(255,255,255,0.4)",
              boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
            }}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "/logo.jpg";
            }}
          />
          <h2 style={{ fontSize: "1.35rem", fontWeight: 800, margin: 0 }}>
            Kadamai Donation Portal
          </h2>
          <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.85)", marginTop: "4px" }}>
            Every contribution creates lasting hope and dignified lives.
          </p>
        </div>

        {/* Donation Form */}
        <div style={{ padding: "28px" }}>
            {/* Donor Greeting */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "14px 16px",
                marginBottom: "20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>
                  Contributing Supporter
                </div>
                <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                  {cust?.name}
                </div>
                <div style={{ fontSize: "0.8rem", color: "#2563eb", fontWeight: 600 }}>
                  ID: {cust?.customerId} {cust?.location ? `• ${cust.location}` : ""}
                </div>
              </div>
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "#059669",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  whiteSpace: "nowrap",
                }}
              >
                Verified Donor
              </span>
            </div>

            {/* Direct Amount Input */}
            <div className="form-group" style={{ marginBottom: "20px" }}>
              <label
                style={{
                  fontSize: "0.9rem",
                  fontWeight: 700,
                  color: "#1e293b",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  marginBottom: "8px",
                }}
              >
                <FaRupeeSign style={{ color: "#2563eb" }} />
                Enter Contribution Amount (INR) *
              </label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <span
                  style={{
                    position: "absolute",
                    left: "16px",
                    fontSize: "1.3rem",
                    fontWeight: 700,
                    color: "#64748b",
                    pointerEvents: "none",
                  }}
                >
                  ₹
                </span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  className="form-control donation-input"
                  placeholder="Enter amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  style={{
                    paddingLeft: "38px",
                    fontSize: "1.25rem",
                    fontWeight: 700,
                    height: "52px",
                    borderRadius: "10px",
                    borderColor: "#cbd5e1",
                  }}
                  autoFocus
                />
              </div>
              <p style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "6px", marginBottom: 0 }}>
                Please enter the donation amount you wish to contribute.
              </p>
            </div>

            {/* Pay Button */}
            <button
              onClick={handlePay}
              disabled={paying || !isValidAmount}
              className="btn btn-primary"
              style={{
                width: "100%",
                height: "52px",
                fontSize: "1.05rem",
                borderRadius: "10px",
                gap: "10px",
                marginTop: "10px",
                opacity: isValidAmount ? 1 : 0.65,
                cursor: isValidAmount ? "pointer" : "not-allowed",
              }}
            >
              <FaLock />
              <span>
                {paying
                  ? "Processing Donation..."
                  : `Contribute ₹${isValidAmount ? numAmount.toLocaleString("en-IN") : "0"} Securely`}
              </span>
            </button>

            <div
              style={{
                marginTop: "18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                fontSize: "0.78rem",
                color: "#64748b",
              }}
            >
              <FaShieldAlt style={{ color: "#10b981" }} />
              <span>Razorpay 256-Bit SSL Encrypted & Certified Gateway</span>
            </div>
          </div>
      </div>
    </div>
  );
};

export default PublicDonation;
