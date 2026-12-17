import { useEffect, useState } from "react";
import { getShopSession, signOutShop } from "@/lib/shop-auth";

export function ShopAccount() {
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    void getShopSession()
      .then((session) => setPhone(session.phone))
      .catch(() => setPhone(null));
  }, []);

  if (!phone) {
    return (
      <a href="/login" className="font-semibold text-gold">
        Sign in
      </a>
    );
  }

  return (
    <span className="flex items-center gap-2">
      <span className="font-semibold text-gold">+91 {phone}</span>
      <button
        type="button"
        className="font-semibold text-on-navy"
        onClick={() => {
          void signOutShop().then(() => window.location.reload());
        }}
      >
        Sign out
      </button>
    </span>
  );
}
