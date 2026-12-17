import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { InstallApp } from "@/components/site/install";
import { Wordmark } from "@/components/site/logo";
import { SiteRadio } from "@/components/site/home";
import { ShopAccount } from "@/components/site/shop-account";
import { SignedIn, UserButton } from "@/lib/auth/gates";
import { NAV } from "@/lib/content";
import { touchVisitors } from "@/lib/visitors";

const APP = "https://infrasuite-preview.emergent.host";

export const Route = createFileRoute("/infrasuite")({
  component: InfraSuitePage,
  head: () => ({
    meta: [
      { title: "InfraSuite · Nirmata Group" },
      {
        name: "description",
        content: "InfraSuite, the civil engineering workspace, inside Nirmata Group.",
      },
    ],
  }),
});

function InfraSuitePage() {
  const [visitors, setVisitors] = useState(5000);

  useEffect(() => {
    touchVisitors({ data: { count: false } })
      .then(setVisitors)
      .catch(() => setVisitors(5000));
  }, []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper text-ink">
      <header className="shrink-0 border-b border-line/80 bg-card">
        <p className="flex items-center justify-between gap-3 bg-navy px-4 py-1.5 text-xs text-on-navy">
          <span className="shrink-0 whitespace-nowrap">
            <span className="font-semibold text-gold">{visitors.toLocaleString("en-IN")}</span>
            <span className="text-on-navy/80"> visitors</span>
          </span>
          <span className="flex items-center gap-3">
            <ShopAccount />
            <SignedIn>
              <UserButton />
            </SignedIn>
            <InstallApp />
          </span>
        </p>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-4 sm:py-3">
          <a href="/" aria-label="Nirmata Group home">
            <Wordmark />
          </a>
          <div className="flex items-center gap-2">
            <SiteRadio />
            <a
              href="/#contact"
              className="hidden rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy transition hover:bg-navy-deep sm:inline-flex"
            >
              Request a proposal
            </a>
          </div>
        </div>
        <nav aria-label="Service desks">
          <div className="mx-auto flex max-w-6xl overflow-x-auto sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
            {NAV.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className="flex shrink-0 items-center justify-center whitespace-nowrap border-t border-line px-3 py-3 text-center text-xs font-semibold leading-tight text-navy transition hover:bg-paper sm:shrink sm:whitespace-normal sm:px-2 sm:text-sm"
              >
                <span className="sm:hidden">{item.short}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </a>
            ))}
            <a
              href="/infrasuite"
              aria-current="page"
              className="flex shrink-0 items-center justify-center whitespace-nowrap border-t border-gold bg-navy px-3 py-3 text-center text-xs font-semibold leading-tight text-on-navy sm:shrink sm:whitespace-normal sm:px-2 sm:text-sm"
            >
              InfraSuite
            </a>
          </div>
        </nav>
      </header>
      <iframe
        title="InfraSuite"
        src={APP}
        className="min-h-0 w-full flex-1 border-0"
        allow="camera; microphone; geolocation; clipboard-read; clipboard-write; fullscreen"
      />
    </div>
  );
}
