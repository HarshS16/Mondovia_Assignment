"use client";

import { useState, useTransition } from "react";

import { verifyRequestOtp } from "../actions";

export function OtpVerification({
  requestId,
  verified,
  verifiedAt,
}: {
  requestId: string;
  verified: boolean;
  verifiedAt: string | null;
}) {
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  if (verified) {
    return (
      <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3">
        <p className="text-sm font-medium text-emerald-900">Completion OTP verified</p>
        {verifiedAt ? (
          <p className="mt-1 text-xs text-emerald-800">
            Verified {new Date(verifiedAt).toLocaleString()}
          </p>
        ) : null}
      </div>
    );
  }

  const submit = () => {
    setMessage("");
    startTransition(async () => {
      const result = await verifyRequestOtp(requestId, otp.trim());
      setMessage(result.status === "success" ? "" : result.message);
      if (result.status === "success") {
        setOtp("");
      }
    });
  };

  return (
    <div>
      <label htmlFor="completion-otp" className="block text-sm font-medium text-zinc-700">
        Customer completion OTP
      </label>
      <p className="mt-1 text-xs text-zinc-500">
        Ask the customer for the 4-digit code shown after they submitted the request.
      </p>
      <div className="mt-3 flex gap-2">
        <input
          id="completion-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          value={otp}
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="0000"
          className="w-28 rounded-md border border-zinc-300 px-3 py-2 text-center font-mono text-lg tracking-[0.3em] outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200"
        />
        <button
          type="button"
          onClick={submit}
          disabled={isPending || otp.length !== 4}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Verifying..." : "Verify"}
        </button>
      </div>
      {message ? (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}
