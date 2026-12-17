import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Eye,
  Mail,
  MapPin,
  Target,
} from "lucide-react";
import Hls from "hls.js";
import { Wordmark } from "@/components/site/logo";
import { EngineeringTools } from "@/components/site/tools";
import { ProductsPanel } from "@/components/site/products";
import { InstallApp } from "@/components/site/install";
import { ShopAccount } from "@/components/site/shop-account";
import { SignedIn, UserButton } from "@/lib/auth/gates";
import { touchVisitors } from "@/lib/visitors";
import {
  ABOUT_CLOSE,
  ABOUT_PARAS,
  ABOUT_ROLES,
  ADDRESS,
  DEPARTMENTS,
  DESKS,
  EMAIL,
  GALLERY,
  GST,
  MISSION,
  NAV,
  PHONE_LINES,
  REASONS,
  SECTOR_FILTERS,
  SECTORS,
  VISION,
  WEB,
  WEB_HREF,
  type DeskId,
} from "@/lib/content";

type Enquiry = {
  id: string;
  name: string;
  organisation: string;
  phone: string;
  email: string;
  client: string;
  service: string;
  model: string;
  message: string;
  at: string;
};

const STORAGE_KEY = "nirmata-enquiries";

const inputClass =
  "w-full rounded-md border border-line bg-card px-3 py-2.5 text-base text-ink outline-none transition placeholder:text-muted/70 focus:border-navy";

const RADIO = [
  {
    id: "kn",
    label: "Kannada",
    stream: "https://d3r9rhourdc02u.cloudfront.net/assets/radio/airbang01/air033_Auto.m3u8",
  },
  {
    id: "hi",
    label: "Hindi",
    stream: "https://d3r9rhourdc02u.cloudfront.net/assets/radio/airdelhi03/air003_Auto.m3u8",
  },
  {
    id: "en",
    label: "English",
    stream: "https://d3r9rhourdc02u.cloudfront.net/assets/radio/airdelhi01/air001_Auto.m3u8",
  },
] as const;

function radioSrc(stream: string) {
  return `/api/radio?u=${encodeURIComponent(stream)}`;
}

export function SiteRadio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [stationId, setStationId] = useState<(typeof RADIO)[number]["id"] | null>(null);
  const [failed, setFailed] = useState(false);

  function stop() {
    hlsRef.current?.destroy();
    hlsRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setStationId(null);
  }

  function play(next: (typeof RADIO)[number]) {
    const audio = audioRef.current;
    if (!audio) return;
    setFailed(false);
    setStationId(next.id);
    hlsRef.current?.destroy();
    hlsRef.current = null;
    const src = radioSrc(next.stream);
    const start = () => {
      audio.play().catch(() => {
        setFailed(true);
        setStationId(null);
      });
    };
    if (audio.canPlayType("application/vnd.apple.mpegurl")) {
      audio.src = src;
      start();
      return;
    }
    if (!Hls.isSupported()) {
      setFailed(true);
      setStationId(null);
      return;
    }
    const hls = new Hls({ enableWorker: true });
    hlsRef.current = hls;
    hls.loadSource(src);
    hls.attachMedia(audio);
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data.fatal) {
        setFailed(true);
        setStationId(null);
      }
    });
    hls.on(Hls.Events.MANIFEST_PARSED, start);
  }

  useEffect(() => () => hlsRef.current?.destroy(), []);

  return (
    <div className="flex items-center">
      <audio ref={audioRef} preload="none" />
      <div
        className="inline-flex rounded-md border border-line bg-paper p-0.5"
        role="tablist"
        aria-label="All India Radio"
      >
        {RADIO.map((item) => {
          const on = stationId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={on ? `Stop AIR ${item.label}` : `Play AIR ${item.label}`}
              onClick={() => (on ? stop() : play(item))}
              className={`min-w-[3.35rem] rounded px-1.5 py-1 text-center leading-none transition ${
                on ? "bg-navy text-on-navy" : "text-navy hover:bg-card"
              }`}
            >
              <span
                className={`block text-[9px] font-semibold uppercase tracking-[0.16em] ${
                  on ? "text-gold" : "text-gold-ink"
                }`}
              >
                AIR
              </span>
              <span className="mt-0.5 flex items-center justify-center gap-1 text-[11px] font-semibold">
                {on ? <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" /> : null}
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
      <span className="sr-only" role="status">
        {failed ? "Radio is unavailable. Try again." : ""}
      </span>
    </div>
  );
}

function whatsappHref(tel: string, text: string) {
  const digits = tel.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.41a10 10 0 0 0 4.65 1.18h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 14.15c-.24.68-1.4 1.3-1.94 1.38-.5.08-1.12.11-1.81-.11-.42-.14-.95-.31-1.64-.6-2.88-1.24-4.76-4.14-4.9-4.33-.14-.19-1.17-1.55-1.17-2.96s.74-2.1 1-2.39c.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.37-.42.5-.14.14-.28.29-.12.56.16.27.72 1.18 1.54 1.91 1.06.94 1.95 1.23 2.22 1.37.27.14.43.12.59-.07.16-.19.68-.79.86-1.06.18-.27.36-.22.6-.13.24.09 1.54.73 1.8.86.27.13.44.2.51.31.06.11.06.64-.18 1.32Z"
      />
    </svg>
  );
}

export function HomePage({ section }: { section?: DeskId }) {
  const [filter, setFilter] = useState<(typeof SECTOR_FILTERS)[number]>("All");
  const [service, setService] = useState<string>(
    (DESKS.find((item) => item.id === section) ?? DESKS[0]).items[0].title,
  );
  const [client, setClient] = useState<string>(DEPARTMENTS[2].title);
  const [name, setName] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [messageTouched, setMessageTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Enquiry | null>(null);
  const [history, setHistory] = useState<Enquiry[]>([]);
  const [visitors, setVisitors] = useState(5000);

  useEffect(() => {
    const key = "nirmata-visit";
    const seen = sessionStorage.getItem(key);
    if (!seen) sessionStorage.setItem(key, "1");
    touchVisitors({ data: { count: !seen } })
      .then(setVisitors)
      .catch(() => setVisitors(5000));
  }, []);

  const desk = DESKS.find((item) => item.id === section) ?? DESKS[0];
  const showingTools = section === "tools";
  const showingProducts = section === "products";

  const composed = useMemo(
    () =>
      `We request a proposal for ${service}, under ${desk.label}, for ${client}. Please share your approach and indicative programme.`,
    [service, desk.label, client],
  );

  useEffect(() => {
    if (!messageTouched) setMessage(composed);
  }, [composed, messageTouched]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Enquiry[];
      if (Array.isArray(parsed)) setHistory(parsed.slice(0, 5));
    } catch {
      /* ignore private-mode storage */
    }
  }, []);

  const visibleSectors = SECTORS.filter((sector) => filter === "All" || sector.group === filter);

  function chooseService(title: string) {
    setService(title);
    setSaved(null);
  }

  function validate() {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Enter the contact name.";
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) next.phone = "Enter a 10-digit mobile number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter a valid email.";
    if (message.trim().length < 12) next.message = "Add a short note about the work.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function mailtoFor(payload: {
    name: string;
    organisation: string;
    phone: string;
    email: string;
    client: string;
    service: string;
    model: string;
    message: string;
  }) {
    const subject = `Project enquiry — ${payload.service}`;
    const body = [
      payload.message,
      "",
      `Name: ${payload.name}`,
      `Organisation: ${payload.organisation || "—"}`,
      `Phone: ${payload.phone}`,
      `Email: ${payload.email}`,
      `Client / sector: ${payload.client}`,
      `Scope: ${payload.service}`,
      `Desk: ${payload.model}`,
    ].join("\n");
    return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function whatsappFor(payload: {
    name: string;
    organisation: string;
    phone: string;
    email: string;
    client: string;
    service: string;
    model: string;
    message: string;
    id: string;
  }) {
    const legal = payload.model.startsWith("Legal");
    const line = PHONE_LINES.find((item) =>
      legal ? item.title.startsWith("Legal") : item.title.startsWith("Construction"),
    );
    const tel = line?.phones[0].tel ?? PHONE_LINES[0].phones[0].tel;
    const text = [
      `Hello Nirmata Group, enquiry ${payload.id}.`,
      payload.message,
      `Name: ${payload.name}`,
      `Organisation: ${payload.organisation || "—"}`,
      `Phone: ${payload.phone}`,
      `Email: ${payload.email}`,
      `Client: ${payload.client}`,
      `Scope: ${payload.service}`,
      `Desk: ${payload.model}`,
    ].join("\n");
    return whatsappHref(tel, text);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!validate()) return;
    const entry: Enquiry = {
      id: `NG-${Date.now().toString(36).toUpperCase()}`,
      name: name.trim(),
      organisation: organisation.trim(),
      phone: phone.trim(),
      email: email.trim(),
      client,
      service,
      model: desk.label,
      message: message.trim(),
      at: new Date().toISOString(),
    };
    const next = [entry, ...history].slice(0, 5);
    setHistory(next);
    setSaved(entry);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* still show confirmation */
    }
  }

  function resetForm() {
    setSaved(null);
    setName("");
    setOrganisation("");
    setPhone("");
    setEmail("");
    setMessageTouched(false);
    setMessage(composed);
    setErrors({});
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-line/80 bg-card/95 backdrop-blur-md">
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
            {NAV.map((item) => {
              const active = section === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center justify-center whitespace-nowrap border-t px-3 py-3 text-center text-xs font-semibold leading-tight transition sm:shrink sm:whitespace-normal sm:px-2 sm:text-sm ${
                    active
                      ? "border-gold bg-navy text-on-navy"
                      : "border-line text-navy hover:bg-paper"
                  }`}
                >
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </a>
              );
            })}
            <a
              href="/infrasuite"
              className="flex shrink-0 items-center justify-center whitespace-nowrap border-t border-line px-3 py-3 text-center text-xs font-semibold leading-tight text-navy transition hover:bg-paper sm:shrink sm:whitespace-normal sm:px-2 sm:text-sm"
            >
              InfraSuite
            </a>
          </div>
        </nav>
      </header>

      <main id="main">
        {section ? null : (
        <>
        <section id="top" className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-8 lg:grid-cols-2 lg:gap-10 lg:pb-16 lg:pt-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gold-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                Belagavi · Construction & consultancy
              </p>
              <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-navy">
                Engineer · Build · Consult · Develop
              </p>
              <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-navy sm:text-5xl lg:text-6xl">
                A trusted partner for{" "}
                <span className="text-gold-ink">infrastructure & construction</span> solutions
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
                End-to-end engineering, construction and advisory services for government,
                institutional and private projects.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a
                  href="/#contact"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-navy px-5 py-3 text-sm font-semibold text-on-navy transition hover:bg-navy-deep"
                >
                  Request a proposal
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="/construction"
                  className="inline-flex items-center justify-center rounded-md border border-navy/20 bg-card px-5 py-3 text-sm font-semibold text-navy transition hover:border-navy/50"
                >
                  Construction services
                </a>
              </div>
              <div className="mt-8 grid grid-cols-3 gap-3 border-t border-line pt-6">
                {DESKS.map((item) => (
                  <a key={item.id} href={`/${item.id}`} className="text-left">
                    <span className="text-xs uppercase tracking-wide text-muted">{item.short}</span>
                    <span className="mt-1 block font-display text-2xl font-semibold text-navy">{item.items.length}</span>
                  </a>
                ))}
              </div>
              <p className="mt-6 text-sm text-muted">
                Departments we work with
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {DEPARTMENTS.map((dept) => (
                  <li
                    key={dept.title}
                    className="rounded-full bg-card px-3 py-1 text-sm font-medium text-navy ring-1 ring-line"
                  >
                    {dept.title}
                  </li>
                ))}
              </ul>
            </div>
            <figure className="relative">
              <div className="overflow-hidden rounded-lg border border-line bg-navy shadow-xl">
                <img
                  src="/photos/display/hero-site.jpg"
                  alt="Nirmata Group engineer, contractor and workers on a building site"
                  width={960}
                  height={540}
                  fetchPriority="high"
                  decoding="async"
                  className="aspect-video w-full object-cover"
                />
                <figcaption className="flex items-center justify-between gap-4 bg-navy px-4 py-3 text-sm text-on-navy">
                  <span>Execution for government, institutional and private works.</span>
                  <span className="hidden shrink-0 font-semibold text-gold sm:inline">GST {GST}</span>
                </figcaption>
              </div>
            </figure>
          </div>
        </section>

        <section id="about" className="mx-auto max-w-6xl px-4 py-10 sm:py-16 lg:py-20">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold-ink">About us</p>
          <h2 className="mt-2 max-w-3xl font-display text-3xl font-semibold leading-tight text-navy sm:text-4xl">
            {ABOUT_CLOSE}
          </h2>
          <div className="mt-6 max-w-3xl space-y-4">
            {ABOUT_PARAS.map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="text-base leading-relaxed text-muted">
                {paragraph}
              </p>
            ))}
          </div>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {ABOUT_ROLES.map((role) => (
              <li key={role.title} className="overflow-hidden rounded-lg border border-line bg-card">
                <img
                  src={role.image}
                  alt={role.alt}
                  width={1200}
                  height={1600}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full object-contain md:h-96 md:object-cover md:object-top"
                />
                <div className="p-5">
                  <h3 className="font-display text-xl font-semibold text-navy">{role.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{role.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <article className="rounded-lg border border-line bg-card p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-gold">
                <Eye className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-navy">Vision</h3>
              <p className="mt-2 leading-relaxed text-muted">{VISION}</p>
            </article>
            <article className="rounded-lg border border-line bg-card p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-gold">
                <Target className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-navy">Mission</h3>
              <p className="mt-2 leading-relaxed text-muted">{MISSION}</p>
            </article>
          </div>
        </section>
        </>
        )}

        {section ? (
        <section id="services" className="border-b border-line bg-card" aria-labelledby="desk-heading">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:py-16 lg:py-20">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold-ink">
              {showingProducts ? "Nirmata Groups" : showingTools ? "Tools" : desk.short}
            </p>
            <h2 id="desk-heading" className="mt-2 font-display text-3xl font-semibold text-navy sm:text-4xl">
              {showingProducts ? "SAKHI Products" : showingTools ? "Engineering Tools" : desk.label}
            </h2>
            <p className="mt-3 max-w-2xl text-muted">
              {showingProducts
                ? "Five SAKHI groups: food, pooja, home essentials, personal care and eco-friendly products."
                : showingTools
                ? "Tap a tool. It opens in its own window."
                : desk.lead}
            </p>
            {showingProducts ? (
              <ProductsPanel />
            ) : showingTools ? (
              <EngineeringTools />
            ) : (
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {desk.items.map((item) => {
                const active = service === item.title;
                return (
                  <li key={item.title} className={desk.id === "construction" ? "lg:col-span-1" : undefined}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => chooseService(item.title)}
                      className={`flex h-full w-full flex-col items-start gap-3 rounded-md border px-4 py-4 text-left transition ${
                        active ? "border-navy bg-navy text-on-navy" : "border-line bg-paper text-ink hover:border-navy/40"
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-full ${
                          active ? "bg-gold text-navy" : "bg-navy text-gold"
                        }`}
                      >
                        <item.icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-semibold leading-snug">{item.title}</span>
                      <span className={`text-sm leading-relaxed ${active ? "text-on-navy/80" : "text-muted"}`}>
                        {item.summary}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            )}
            {desk.id === "construction" && !showingTools && !showingProducts ? (
              <div className="mt-14">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-navy">Works we execute</h3>
                    <p className="mt-2 text-muted">Buildings, roads, drainage, utilities and land development.</p>
                  </div>
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter works">
                    {SECTOR_FILTERS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        role="tab"
                        aria-selected={filter === item}
                        onClick={() => setFilter(item)}
                        className={`rounded-full px-3 py-2 text-sm font-semibold transition ${
                          filter === item ? "bg-navy text-on-navy" : "bg-paper text-navy ring-1 ring-line hover:ring-navy/40"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleSectors.map((sector) => {
                    const active = service === sector.title;
                    return (
                      <li key={sector.title}>
                        <article className="overflow-hidden rounded-lg border border-line bg-paper">
                          <img src={sector.image} alt="" width={960} height={640} loading="lazy" decoding="async" className="h-44 w-full object-cover" />
                          <div className="p-4">
                            <h4 className="font-display text-lg font-semibold text-navy">{sector.title}</h4>
                            <p className="mt-1 text-sm leading-relaxed text-muted">{sector.blurb}</p>
                            <button
                              type="button"
                              onClick={() => chooseService(sector.title)}
                              className={`mt-4 inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold ${
                                active ? "bg-gold text-navy" : "bg-card text-navy ring-1 ring-line"
                              }`}
                            >
                              {active ? <Check className="h-4 w-4" /> : null}
                              {active ? "In your brief" : "Add to brief"}
                            </button>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            {showingTools ? null : (
            <div className="mt-10">
              <p className="text-sm font-semibold text-navy">
                {showingProducts
                  ? "Product enquiries"
                  : desk.id === "legal"
                    ? "Legal consultancy services"
                    : "Construction related queries"}
              </p>
              <ul className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {(showingProducts
                  ? PHONE_LINES.find((line) => line.title.startsWith("SAKHI"))?.phones
                  : PHONE_LINES.find((line) =>
                      desk.id === "legal" ? line.title.startsWith("Legal") : line.title.startsWith("Construction"),
                    )?.phones
                )?.map((item) => (
                  <li key={item.tel}>
                    <a
                      href={whatsappHref(
                        item.tel,
                        showingProducts
                          ? "Hello Nirmata Group, please share the price of the SAKHI Home Products."
                          : `${
                              PHONE_LINES.find((line) =>
                                desk.id === "legal" ? line.title.startsWith("Legal") : line.title.startsWith("Construction"),
                              )?.prompt
                            } Service: ${service}.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-2 rounded-md bg-navy px-3 text-sm font-semibold text-on-navy"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      WhatsApp {item.display}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            )}
          </div>
        </section>
        ) : null}

        {section ? null : (
        <>
        <section id="why" className="mx-auto max-w-6xl px-4 py-10 sm:py-16 lg:py-20" aria-labelledby="why-heading">
          <h2 id="why-heading" className="font-display text-3xl font-semibold text-navy sm:text-4xl">
            Why choose Nirmata Group
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {REASONS.map((reason) => (
              <li key={reason.title} className="rounded-lg border border-line bg-card p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold text-navy">
                  <reason.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-navy">{reason.title}</h3>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Selected works" className="bg-navy-deep">
          <div className="mx-auto max-w-6xl px-4 py-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold">Selected works</p>
            <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
              {GALLERY.map((shot) => (
                <li key={shot.label} className="overflow-hidden rounded-md">
                  <img src={shot.src} alt={shot.label} width={960} height={640} loading="lazy" decoding="async" className="h-36 w-full object-cover md:h-44" />
                  <p className="bg-navy px-2 py-2 text-xs font-semibold text-on-navy">{shot.label}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="contact" className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:py-16 lg:grid-cols-5 lg:py-20">
          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold-ink">Contact</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-navy">
              Managing partners
            </h2>
            <p className="mt-3 text-muted">
              Message the right desk on WhatsApp, or call. The form below can open a chat with your brief.
            </p>
            <div className="mt-6 space-y-5 text-sm">
              {PHONE_LINES.map((line) => (
                <div key={line.title}>
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-gold-ink">{line.title}</h3>
                  <ul className="mt-2 space-y-3">
                    {line.phones.map((item, index) => (
                      <li key={item.tel} className="flex flex-wrap items-center gap-2">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-sm font-semibold text-gold">
                          {index + 1}
                        </span>
                        <span className="min-w-40 font-semibold text-navy">{item.display}</span>
                        <a
                          href={whatsappHref(item.tel, line.prompt)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-navy px-3 text-sm font-semibold text-on-navy"
                        >
                          <WhatsAppIcon className="h-4 w-4" />
                          WhatsApp
                        </a>
                        <a
                          href={`tel:${item.tel}`}
                          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-navy ring-1 ring-line"
                        >
                          Call
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <a href={`mailto:${EMAIL}`} className="inline-flex min-h-11 items-center gap-3 font-semibold text-navy">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-gold">
                  <Mail className="h-4 w-4" />
                </span>
                {EMAIL}
              </a>
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-gold">
                  <MapPin className="h-4 w-4" />
                </span>
                <span className="pt-2 leading-relaxed text-muted">{ADDRESS}</span>
              </div>
            </div>
            <p className="mt-6 text-sm text-muted">
              GST {GST}
              <span className="mx-2 text-line">|</span>
              <a href={WEB_HREF} className="font-semibold text-navy">
                {WEB}
              </a>
            </p>
          </div>

          <div className="lg:col-span-3">
            <div className="rounded-lg border border-line bg-card p-5 sm:p-7">
              <p className="text-sm text-muted">
                Current brief: <span className="font-semibold text-navy">{service}</span>
                <span className="mx-1.5 text-line">·</span>
                {desk.label}
                <span className="mx-1.5 text-line">·</span>
                {client}
              </p>
              {saved ? (
                <div className="mt-5" role="status">
                  <h3 className="font-display text-2xl font-semibold text-navy">Enquiry noted</h3>
                  <p className="mt-2 text-muted">
                    Reference <span className="font-semibold text-ink">{saved.id}</span> is saved on this
                    device. Send it on WhatsApp so the partners receive it.
                  </p>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <a
                      href={whatsappFor(saved)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-md bg-navy px-4 py-3 text-sm font-semibold text-on-navy"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      Send on WhatsApp
                    </a>
                    <a
                      href={mailtoFor(saved)}
                      className="inline-flex items-center justify-center rounded-md border border-line px-4 py-3 text-sm font-semibold text-navy"
                    >
                      Email this enquiry
                    </a>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="inline-flex items-center justify-center rounded-md border border-line px-4 py-3 text-sm font-semibold text-navy"
                    >
                      Write another
                    </button>
                  </div>
                </div>
              ) : (
                <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-semibold text-navy">
                      Name
                      <input
                        className={`${inputClass} mt-1.5`}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        autoComplete="name"
                        required
                      />
                      {errors.name ? <span className="mt-1 block text-xs font-medium text-mark">{errors.name}</span> : null}
                    </label>
                    <label className="block text-sm font-semibold text-navy">
                      Organisation
                      <input
                        className={`${inputClass} mt-1.5`}
                        value={organisation}
                        onChange={(event) => setOrganisation(event.target.value)}
                        autoComplete="organization"
                      />
                    </label>
                    <label className="block text-sm font-semibold text-navy">
                      Phone
                      <input
                        className={`${inputClass} mt-1.5`}
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        inputMode="tel"
                        autoComplete="tel"
                        required
                      />
                      {errors.phone ? <span className="mt-1 block text-xs font-medium text-mark">{errors.phone}</span> : null}
                    </label>
                    <label className="block text-sm font-semibold text-navy">
                      Email
                      <input
                        className={`${inputClass} mt-1.5`}
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        required
                      />
                      {errors.email ? <span className="mt-1 block text-xs font-medium text-mark">{errors.email}</span> : null}
                    </label>
                  </div>
                  <label className="block text-sm font-semibold text-navy">
                    Project note
                    <textarea
                      className={`${inputClass} mt-1.5 min-h-32 resize-y`}
                      value={message}
                      onChange={(event) => {
                        setMessageTouched(true);
                        setMessage(event.target.value);
                      }}
                      required
                    />
                    {errors.message ? (
                      <span className="mt-1 block text-xs font-medium text-mark">{errors.message}</span>
                    ) : null}
                  </label>
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center rounded-md bg-navy px-4 py-3 text-sm font-semibold text-on-navy sm:w-auto"
                  >
                    Save & prepare email
                  </button>
                </form>
              )}
              {history.length > 0 ? (
                <div className="mt-6 border-t border-line pt-4">
                  <h3 className="text-sm font-semibold text-navy">Saved on this device</h3>
                  <ul className="mt-2 space-y-2">
                    {history.map((item) => (
                      <li key={item.id} className="text-sm text-muted">
                        <span className="font-semibold text-ink">{item.id}</span>
                        {" · "}
                        {item.service}
                        {" · "}
                        {item.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        </section>
        </>
        )}
      </main>

      <footer className="bg-navy text-on-navy">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-md bg-card p-1">
              <Wordmark compact />
            </span>
          </div>
          <p className="text-sm text-on-navy/80">
            Nirmata Group · Engineers & Contractors for Construction & Consultancy · Belagavi
          </p>
        </div>
      </footer>
    </div>
  );
}
