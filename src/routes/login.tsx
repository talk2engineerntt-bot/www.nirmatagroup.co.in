import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { authEnabled, signIn } from "@/lib/auth/client";
import { Wordmark } from "@/components/site/logo";
import { requestShopOtp, verifyShopOtp } from "@/lib/shop-auth";

export const Route = createFileRoute("/login")({
  component: Login,
  head: () => ({
    meta: [{ title: "Sign in · Nirmata Group" }],
  }),
});

function Login() {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [gmailError, setGmailError] = useState("");

  async function sendCode() {
    setBusy(true);
    setError("");
    try {
      const result = await requestShopOtp({ data: { phone } });
      setReason(result.sent ? "" : result.reason);
      setSent(result.sent ? "sent" : result.code);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      await verifyShopOtp({ data: { phone, code } });
      window.location.href = "/products";
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-paper px-4 text-ink">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <Wordmark />
        <h1 className="mt-6 font-display text-2xl font-semibold text-navy">Sign in with OTP</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Use your mobile number. Your product cart and searches stay with this number.
        </p>
        <label className="mt-5 block text-sm font-semibold text-navy" htmlFor="shop-phone">
          Mobile number
        </label>
        <input
          id="shop-phone"
          inputMode="numeric"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="10-digit mobile"
          className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void sendCode()}
          className="mt-3 w-full rounded-md bg-navy px-4 py-3 text-sm font-semibold text-on-navy disabled:opacity-60"
        >
          Send OTP
        </button>
        {sent === "sent" ? (
          <p className="mt-3 text-sm text-navy">Code sent to your mobile. It expires in 5 minutes.</p>
        ) : sent ? (
          <p className="mt-3 text-sm text-navy">
            {reason ? `${reason} ` : null}
            Use this code: <span className="font-semibold">{sent}</span>. It expires in 5 minutes.
          </p>
        ) : null}
        <label className="mt-4 block text-sm font-semibold text-navy" htmlFor="shop-code">
          OTP
        </label>
        <input
          id="shop-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="6-digit code"
          className="mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={busy || !sent}
          onClick={() => void verify()}
          className="mt-3 w-full rounded-md border border-navy px-4 py-3 text-sm font-semibold text-navy disabled:opacity-60"
        >
          Sign in
        </button>
        {error ? <p className="mt-3 text-sm text-mark">{error}</p> : null}
        {authEnabled ? (
          <button
            type="button"
            onClick={() => {
              setGmailError("");
              void signIn("grok-google", { callbackURL: "/" }).catch((reason: unknown) => {
                setGmailError(reason instanceof Error ? reason.message : "Gmail sign-in could not start.");
              });
            }}
            className="mt-4 w-full text-sm font-semibold text-navy"
          >
            Continue with Gmail for saved files
          </button>
        ) : null}
        {gmailError ? <p className="mt-2 text-sm text-mark">{gmailError}</p> : null}
        <a href="/" className="mt-4 inline-block text-sm font-semibold text-navy">
          Back to the site
        </a>
      </div>
    </main>
  );
}
