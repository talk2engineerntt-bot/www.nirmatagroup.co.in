import { useEffect, useState } from "react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    if (isStandalone()) return;
    const ua = navigator.userAgent;
    const apple =
      /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (apple) {
      setIos(true);
      setHidden(false);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden) return null;

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="rounded-full bg-gold px-3 py-1 text-xs font-semibold text-navy"
        onClick={async () => {
          if (prompt) {
            await prompt.prompt();
            const choice = await prompt.userChoice;
            if (choice.outcome === "accepted") setHidden(true);
            setPrompt(null);
            return;
          }
          setHelp((open) => !open);
        }}
      >
        Install app
      </button>
      {help ? (
        <span
          role="dialog"
          aria-label="Install on iPhone"
          className="absolute right-0 top-8 z-50 w-64 rounded-md bg-card p-3 text-left text-xs leading-relaxed text-navy shadow-lg ring-1 ring-line"
        >
          In Safari, tap Share, then <strong>Add to Home Screen</strong>.
        </span>
      ) : null}
    </span>
  );
}
