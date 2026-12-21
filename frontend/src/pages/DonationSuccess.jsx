import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { FaCheckCircle, FaPrint, FaShieldAlt, FaExclamationTriangle } from "react-icons/fa";

const DonationSuccess = () => {
  const [searchParams] = useSearchParams();

  const rzpPaymentId = searchParams.get("razorpay_payment_id");
  const rzpPaymentLinkId = searchParams.get("razorpay_payment_link_id");
  const rzpRefId = searchParams.get("razorpay_payment_link_reference_id") || "";
  const rzpStatus = searchParams.get("razorpay_payment_link_status");
  const rzpSignature = searchParams.get("razorpay_signature");

  const cid = searchParams.get("cid") || "";
  const queryAmount = searchParams.get("amount") || "";
  const source = searchParams.get("source") || "direct_link";
  const simName = searchParams.get("name") || "";
  const simPid = searchParams.get("pid") || "";

  const [verifying, setVerifying] = useState(Boolean(rzpPaymentId && rzpSignature));
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(() => {
    if (!rzpPaymentId && simPid) {
      return {
        amount: Number(queryAmount) || 0,
        paymentId: simPid,
        customerName: simName || "Valued Supporter",
        customerId: cid,
        date: new Date().toLocaleString(),
      };
    }
    return null;
  });

  useEffect(() => {
    const verifyRazorpay = async () => {
      try {
        setVerifying(true);
        const { data } = await axios.post("/api/payments/public/verify-callback", {
          razorpay_payment_id: rzpPaymentId,
          razorpay_payment_link_id: rzpPaymentLinkId,
          razorpay_payment_link_reference_id: rzpRefId,
          razorpay_payment_link_status: rzpStatus,
          razorpay_signature: rzpSignature,
          cid,
          amount: queryAmount,
          source,
        });

        if (data.success) {
          setReceipt({
            amount: data.payment?.amount || Number(queryAmount) || 0,
            paymentId: data.payment?.razorpayPaymentId || rzpPaymentId,
            customerName: data.customer?.name || "Valued Supporter",
            customerId: data.customer?.customerId || cid,
            date: new Date(data.payment?.paidAt || Date.now()).toLocaleString(),
          });
        } else {
          setError(data.message || "Could not verify payment.");
        }
      } catch (err) {
        setError(err.response?.data?.message || "Payment verification failed.");
      } finally {
        setVerifying(false);
      }
    };

    if (rzpPaymentId && rzpPaymentLinkId && rzpSignature) {
      verifyRazorpay();
    }
  }, [rzpPaymentId, rzpPaymentLinkId, rzpRefId, rzpStatus, rzpSignature, cid, queryAmount, source]);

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
            padding: "26px 24px",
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

        {/* Body */}
        <div style={{ padding: "32px 28px", textAlign: "center" }}>
          {verifying ? (
            <div>
              <p style={{ color: "#475569", fontWeight: 600 }}>Verifying your payment with Razorpay...</p>
            </div>
          ) : error ? (
            <div>
              <FaExclamationTriangle style={{ fontSize: "3rem", color: "#ef4444", marginBottom: "14px" }} />
              <h3 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#991b1b", marginBottom: "8px" }}>
                Verification Issue
              </h3>
              <p style={{ color: "#64748b", fontSize: "0.9rem" }}>{error}</p>
            </div>
          ) : (
            <div>
              <FaCheckCircle style={{ fontSize: "3.75rem", color: "#10b981", marginBottom: "14px" }} />
              <h3 style={{ fontSize: "1.4rem", fontWeight: 800, color: "#065f46", margin: 0 }}>
                Your Payment is Successful!
              </h3>
              <p style={{ color: "#64748b", fontSize: "0.9rem", marginTop: "8px" }}>
                Thank you, <strong>{receipt?.customerName || "Valued Supporter"}</strong>! Your donation has been verified and recorded with gratitude.
              </p>

              <div
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: "12px",
                  padding: "20px",
                  margin: "22px 0",
                  textAlign: "left",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                  <span style={{ fontSize: "0.85rem", color: "#64748b" }}>Amount Paid:</span>
                  <span style={{ fontSize: "1.25rem", fontWeight: 800, color: "#10b981" }}>
                    ₹{(receipt?.amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                {receipt?.customerId && (
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                    <span style={{ fontSize: "0.85rem", color: "#64748b" }}>Supporter ID:</span>
                    <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#2563eb" }}>
                      {receipt.customerId}
                    </span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px" }}>
                  <span style={{ fontSize: "0.85rem", color: "#64748b" }}>Payment / Txn ID:</span>
                  <span style={{ fontFamily: "monospace", fontSize: "0.83rem", fontWeight: 600, color: "#0f172a" }}>
                    {receipt?.paymentId || "-"}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "0.85rem", color: "#64748b" }}>Date & Time:</span>
                  <span style={{ fontSize: "0.83rem", color: "#334155" }}>{receipt?.date || "-"}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-secondary"
                style={{ width: "100%", height: "44px", borderRadius: "10px", gap: "8px" }}
              >
                <FaPrint />
                <span>Print / Save Receipt</span>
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
          )}
        </div>
      </div>
    </div>
  );
};

export default DonationSuccess;

