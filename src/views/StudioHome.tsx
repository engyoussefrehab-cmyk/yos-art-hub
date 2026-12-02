import { Link } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AR } from "@/components/studio-site";
import clientLogos from "@/data/snapshot/client_logos.json";
import { testimonials as staticTestimonials, testimonialStats } from "@/lib/testimonials";
import { fetchLiveReviews, type LiveReview } from "@/lib/reviews";
import type { FeaturedCard } from "@/lib/featured-work";
import { HOME_LAYOUT_MESSAGE, publishedHomeLayout, type HomeLayout, type HomeSection } from "@/lib/home-layout";

/* Arabic homepage, studio layout: one statement, a 5-project slider, the studio line,
   client logos, client reviews, latest articles, contact. Ivory / wine / brand red. */


const monthFormat = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric", timeZone: "UTC" });

/* Client logos come from the dashboard (العملاء). Width/height ratio of each trimmed logo
   file keeps their sizes balanced; a new logo falls back to 2.8. */
const LOGO_RATIO: Record<string, number> = {
 "/media/uploads/2026/10/clients/mewa.svg": 4.04,
 "/media/uploads/2026/10/clients/logo-01.svg": 3.02,
 "/media/uploads/2026/10/clients/logo-02.svg": 2.28,
 "/media/uploads/2026/10/clients/logo-03.svg": 1.68,
 "/media/uploads/2026/10/clients/logo-04.svg": 2.51,
 "/media/uploads/2026/10/clients/logo-05.svg": 4.29,
 "/media/uploads/2026/10/clients/logo-06.svg": 5.14,
 "/media/uploads/2026/10/clients/logo-07.svg": 1.95,
 "/media/uploads/2026/10/clients/logo-08.svg": 3.12,
 "/media/uploads/2026/10/clients/logo-09.svg": 4.14,
 "/media/uploads/2026/10/clients/logo-10.svg": 3.28,
 "/media/uploads/2026/10/clients/logo-11.svg": 2.16,
 "/media/uploads/2026/10/clients/logo-12.svg": 2.33,
 "/media/uploads/2026/10/clients/logo-13.svg": 2.79,
 "/media/uploads/2026/10/clients/logo-14.svg": 2.66,
 "/media/uploads/2026/10/clients/logo-15.svg": 1.44,
 "/media/uploads/2026/10/clients/logo-16.svg": 2.95,
 "/media/uploads/2026/10/clients/logo-17.svg": 2.95,
 "/media/uploads/2026/10/clients/logo-18.svg": 3.51,
 "/media/uploads/2026/10/clients/logo-19.svg": 2.05,
 "/media/uploads/2026/10/clients/logo-20.svg": 2.9
};
const CLIENT_LOGOS = (clientLogos as { name: string; logo_url: string | null; is_visible: boolean; sort_order: number }[])
  .filter((l) => l.is_visible && l.logo_url)
  .sort((a, b) => a.sort_order - b.sort_order)
  .map((l) => ({ file: l.logo_url as string, name: l.name, ratio: LOGO_RATIO[l.logo_url as string] ?? 2.8 }));

const CAPS = ["هوية بصرية", "شعارات", "أدلة الهوية", "ملفات تعريفية", "عروض تقديمية", "تغليف"];

const isLatin = (s: string) => !/[؀-ۿ]/.test(s);

type Review = { quote: string; name: string; project: string; source: "mostaql" | "site" };

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(m.matches);
    const on = () => setReduce(m.matches);
    m.addEventListener?.("change", on);
    return () => m.removeEventListener?.("change", on);
  }, []);
  return reduce;
}

export function StudioHome({ posts, projectCount, works }: {
  posts: { title: string; to: string; publishedAt: string | null }[];
  projectCount: number;
  works: FeaturedCard[];
}) {
  const reduce = usePrefersReducedMotion();
  const [layout, setLayout] = useState(publishedHomeLayout);
  useEffect(() => {
    if (window.parent === window) return;
    const update = (event: MessageEvent<{ type: string; layout: HomeLayout }>) => {
      if (event.source === window.parent && event.origin === location.origin && event.data?.type === HOME_LAYOUT_MESSAGE) {
        setLayout(event.data.layout);
      }
    };
    window.addEventListener("message", update);
    window.parent.postMessage({ type: `${HOME_LAYOUT_MESSAGE}:ready` }, location.origin);
    return () => window.removeEventListener("message", update);
  }, []);
  const showWork = works.length > 0 && !layout.hidden.includes("work");
  const sections: Record<HomeSection, React.ReactNode> = {
    intro: <section className="hero g" id="intro" data-home-section="intro">
          <h1 className="rv">
            {layout.intro.lineOne}
            <br />
            {layout.intro.lineTwo} <em>{layout.intro.emphasis}</em>
          </h1>
          <div className="hero-foot rv">
            <p>{layout.intro.description}</p>
            <a className="ul" href={showWork ? "#work" : "/projects"}>{showWork ? "مختارات من الأعمال ↓" : "كل الأعمال ←"}</a>
          </div>
        </section>,
    work: showWork ? <WorkSlider reduce={reduce} projectCount={projectCount} works={works} /> : null,
    studio: <section className="studio g" id="studio" data-home-section="studio">
          <div className="lbl rv">
            <h2>الاستوديو</h2>
            <span>منذ ٢٠١٨</span>
          </div>
          <p className="studio-txt rv">{layout.statement}</p>
          <div className="studio-row rv">
            <div className="caps">
              {CAPS.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
            <Link className="ul" to="/brief">ناقش مشروعك ←</Link>
          </div>
        </section>,
    clients: <Clients />,
    voices: <Reviews reduce={reduce} />,
    latest: <section className="latest g" id="latest" data-home-section="latest">
          <div className="lbl rv">
            <h2>أحدث المقالات</h2>
            <Link className="ul" to="/insights">كل المقالات</Link>
          </div>
          {posts.map((p) => (
            <a className="post rv" href={p.to} key={p.to}>
              <time dateTime={p.publishedAt ?? undefined}>{p.publishedAt ? monthFormat.format(new Date(p.publishedAt)) : ""}</time>
              <h3>{p.title}</h3>
              <span className="ar" aria-hidden="true">←</span>
            </a>
          ))}
        </section>,
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {layout.order.filter((id) => !layout.hidden.includes(id)).map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
    </>
  );
}

function WorkSlider({ reduce, projectCount, works }: { reduce: boolean; projectCount: number; works: FeaturedCard[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(1);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const moved = useRef(false);

  const step = () => {
    const t = track.current;
    if (!t || !t.children[0]) return 0;
    const gap = parseFloat(getComputedStyle(t).columnGap) || 20;
    return (t.children[0] as HTMLElement).getBoundingClientRect().width + gap;
  };
  const update = () => {
    const t = track.current;
    if (!t) return;
    const x = Math.abs(t.scrollLeft);
    const max = t.scrollWidth - t.clientWidth;
    const s = step() || 1;
    setIdx(x > max - 4 ? works.length : Math.min(works.length, Math.round(x / s) + 1));
    setAtStart(x < 4);
    setAtEnd(x > max - 4);
  };
  useEffect(() => {
    update();
    const t = track.current;
    t?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !t) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 5) {
        d.moved = true;
        moved.current = true;
        t.classList.add("drag");
      }
      if (d.moved) t.scrollLeft = d.left - dx;
    };
    const up = () => {
      const d = drag.current;
      drag.current = null;
      if (!d?.moved || !t) return;
      t.classList.remove("drag");
      const s = step();
      t.scrollTo({ left: Math.round(t.scrollLeft / s) * s, behavior: "smooth" });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      t?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [works.length]);
  // RTL: moving to the next slide scrolls toward negative scrollLeft.
  const go = (dir: 1 | -1) => track.current?.scrollBy({ left: -dir * step(), behavior: reduce ? "auto" : "smooth" });

  return (
    <section className="work g" id="work" data-home-section="work">
      <div className="lbl rv">
        <h2>أعمال مختارة</h2>
        {works.length > 1 && <div className="sctl">
          <span className="scount" aria-live="polite">{AR(idx)} / {AR(works.length)}</span>
          <button type="button" className="arr" aria-label="المشروع السابق" disabled={atStart} onClick={() => go(-1)}>→</button>
          <button type="button" className="arr" aria-label="المشروع التالي" disabled={atEnd} onClick={() => go(1)}>←</button>
        </div>}
      </div>
      <div
        className="wtrack rv"
        ref={track}
        tabIndex={0}
        role="region"
        aria-label="أعمال مختارة، اسحب أو استخدم الأسهم"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") { e.preventDefault(); go(1); }
          if (e.key === "ArrowRight") { e.preventDefault(); go(-1); }
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0 || !track.current) return;
          moved.current = false;
          drag.current = { x: e.clientX, left: track.current.scrollLeft, moved: false };
        }}
        onClickCapture={(e) => {
          if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; }
        }}
      >
        {works.map(({ href, name, description, detail, image }, i) => (
          <a className="ws" href={href} key={href} draggable={false}>
            <div className="work-image">
              {image && <img src={image} alt="" draggable={false} loading={i < 2 ? "eager" : "lazy"} decoding="async" />}
            </div>
            <div className="work-caption">
              <div>
                <h3 dir="auto">{name}</h3>
                {(description || detail) && <p>{description}{description && detail && <span aria-hidden="true"> · </span>}{detail}</p>}
              </div>
              <span className="work-link-arrow" aria-hidden="true">↖</span>
            </div>
          </a>
        ))}
      </div>
      <div className="wfoot rv">
        <div className="wbar" aria-hidden="true"><i style={{ width: `${(idx / works.length) * 100}%` }} /></div>
        <a className="pill" href="/projects">كل الأعمال ({AR(projectCount)}) ←</a>
      </div>
    </section>
  );
}

function Clients() {
  const [paused, setPaused] = useState(false);
  const set = (hidden: boolean) => (
    <div className="mset" aria-hidden={hidden || undefined}>
      {CLIENT_LOGOS.map((l) => {
        const h = Math.min(58, 210 / l.ratio);
        return (
          <div className="lg" key={l.file} role={hidden ? undefined : "img"} aria-label={hidden ? undefined : l.name} title={l.name}>
            <i style={{ "--w": `${Math.round(h * l.ratio)}px`, "--h": `${Math.round(h)}px`, "--m": `url("${l.file}")` } as CSSProperties} />
          </div>
        );
      })}
    </div>
  );
  return (
    <section className="clients g" id="clients" data-home-section="clients">
      <div className="lbl rv">
        <h2>عملاء</h2>
        <button type="button" className="mpp" aria-pressed={paused} onClick={() => setPaused(!paused)}>
          {paused ? "تشغيل الحركة" : "إيقاف الحركة"}
        </button>
      </div>
      <div className={`marq rv${paused ? " paused" : ""}`}>
        <div className="mtrack">
          {set(false)}
          {set(true)}
        </div>
      </div>
    </section>
  );
}

function Reviews({ reduce }: { reduce: boolean }) {
  const [live, setLive] = useState<LiveReview[]>([]);
  useEffect(() => {
    let alive = true;
    fetchLiveReviews().then((r) => alive && setLive(r));
    return () => { alive = false; };
  }, []);
  const items = useMemo<Review[]>(() => {
    const base: Review[] = staticTestimonials.map((t) => ({ quote: t.quote, name: t.name, project: t.project, source: "mostaql" }));
    const site: Review[] = live.filter((r) => r.quote?.trim()).map((r) => ({ quote: r.quote, name: r.name, project: r.project, source: "site" }));
    // strongest two first, then the reviews left through the site, then the rest
    return [...base.slice(0, 2), ...site, ...base.slice(2)];
  }, [live]);
  const total = testimonialStats.count + live.length;

  const [q, setQ] = useState(0);
  const [show, setShow] = useState(true);
  const [auto, setAuto] = useState(true);
  const [hold, setHold] = useState(false);
  const [minH, setMinH] = useState(0);
  const quoteRef = useRef<HTMLQuoteElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  const goTo = (n: number) => {
    const next = (n + items.length) % items.length;
    if (reduce) return setQ(next);
    setShow(false);
    window.setTimeout(() => { setQ(next); setShow(true); }, 300);
  };
  useEffect(() => {
    if (!auto || hold || reduce || items.length < 2) return;
    const t = window.setTimeout(() => goTo(q + 1), 9000);
    return () => window.clearTimeout(t);
  }, [q, auto, hold, reduce, items.length]);

  // keep the card at the height of the longest review so the page below doesn't jump
  useEffect(() => {
    const measure = () => {
      const box = measureRef.current;
      if (!box) return;
      let m = 0;
      box.querySelectorAll("blockquote").forEach((b) => { m = Math.max(m, (b as HTMLElement).offsetHeight); });
      setMinH(m);
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [items]);

  const cur = items[q] ?? items[0];
  if (!cur) return null;
  const qClass = (s: string) => `${s.length > 190 ? "long" : ""}`;

  return (
    <section className="voice g" id="voices" data-home-section="voices">
      <div className="lbl rv">
        <h2>آراء العملاء</h2>
        <span className="vrate">
          <b>{AR(testimonialStats.averageRating).replace(".", "٫")}</b>
          <span className="stars" aria-hidden="true">★★★★★</span>
          من {AR(total)} تقييمًا
        </span>
      </div>
      <figure
        className="vcard rv"
        onMouseEnter={() => setHold(true)}
        onMouseLeave={() => setHold(false)}
        onFocus={() => setHold(true)}
        onBlur={() => setHold(false)}
      >
        <div className="vtop">
          <span className="qm" aria-hidden="true">“</span>
          <span className="stars" role="img" aria-label="تقييم ٥ من ٥">★★★★★</span>
        </div>
        <div className="vq-wrap">
          <blockquote
            ref={quoteRef}
            className={qClass(cur.quote)}
            style={{ minHeight: minH || undefined, opacity: show ? 1 : 0 }}
            lang={isLatin(cur.quote) ? "en" : "ar"}
            dir={isLatin(cur.quote) ? "ltr" : "rtl"}
          >
            {cur.quote}
          </blockquote>
          <div className="vmeasure" ref={measureRef} aria-hidden="true">
            {items.map((r, i) => (
              <blockquote key={i} className={qClass(r.quote)} lang={isLatin(r.quote) ? "en" : "ar"}>{r.quote}</blockquote>
            ))}
          </div>
        </div>
        <figcaption className="vwho">
          <div className="who">
            <span className="av" aria-hidden="true">{cur.name.trim()[0]}</span>
            <div>
              <b>{cur.name}</b>
              <small>{cur.project}</small>
            </div>
            <span className="src">{cur.source === "mostaql" ? "✓ تقييم على منصة مستقل" : "✓ تقييم عبر الموقع"}</span>
          </div>
          <div className="vnav">
            <span>{AR(q + 1)} / {AR(items.length)}</span>
            <button type="button" aria-label="الرأي السابق" onClick={() => { setAuto(false); goTo(q - 1); }}>→</button>
            <button type="button" aria-label="الرأي التالي" onClick={() => { setAuto(false); goTo(q + 1); }}>←</button>
          </div>
        </figcaption>
      </figure>
      <Link className="review-cta ul" to="/review">قيّم تجربتك معي ←</Link>
    </section>
  );
}

const CSS = `
.yrh .hero{padding-top:clamp(130px,16vw,210px)}
.yrh h1{font-family:var(--display);font-weight:700;font-size:clamp(52px,9.2vw,150px);line-height:1.08;letter-spacing:-.02em}
.yrh h1 em{font-style:normal;color:var(--acc)}
.yrh .hero-foot{display:grid;grid-template-columns:1fr auto;gap:24px;align-items:end;margin-top:clamp(36px,5vw,64px)}
.yrh .hero-foot p{color:var(--ink-2);max-width:44ch;font-size:clamp(16px,1.3vw,19px)}
.yrh .hero-foot a{font-size:15px;color:var(--muted);display:inline-block;padding-block:10px}

.yrh .work{padding-top:clamp(64px,7vw,110px)}
.yrh .sctl{display:flex;align-items:center;gap:8px}
.yrh .scount{font-family:var(--display);font-size:18px;color:var(--muted);min-width:64px;text-align:center}
.yrh .arr{width:48px;height:48px;border-radius:50%;border:1px solid var(--line);font-size:18px;transition:all .25s}
.yrh .arr:hover:not(:disabled){background:var(--ink);color:var(--bg);border-color:var(--ink)}
.yrh .arr:disabled{opacity:.3;cursor:default}
.yrh .wtrack{display:flex;gap:clamp(14px,1.6vw,24px);overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;margin-top:clamp(24px,3vw,36px);margin-inline-end:calc(-1 * var(--gut));padding-inline-end:var(--gut);cursor:grab}
.yrh .wtrack::-webkit-scrollbar{display:none}
.yrh .wtrack.drag{cursor:grabbing;scroll-snap-type:none;user-select:none}
.yrh .ws{flex:0 0 60%;scroll-snap-align:start;display:block}
.yrh .work-image{overflow:hidden;background:var(--bg-2);border-radius:12px;aspect-ratio:3/2}
.yrh .work-image img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .45s ease;-webkit-user-drag:none}
.yrh .ws:focus-visible{outline:none}
.yrh .ws:focus-visible .work-image{outline:2px solid var(--acc-text);outline-offset:-4px}
.yrh .work-caption{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:12px}
.yrh .work-caption h3{width:fit-content;font-family:var(--display);font-weight:700;font-size:clamp(20px,2vw,28px);line-height:1.35}
.yrh .work-caption p{margin-top:3px;color:var(--muted);font-size:clamp(13px,1.2vw,15px);line-height:1.6}
.yrh .work-caption p span{margin-inline:2px}
.yrh .work-link-arrow{flex:none;display:grid;place-items:center;width:40px;height:40px;border:1px solid var(--line);border-radius:50%;font-size:18px;transition:background-color .2s,color .2s,border-color .2s}
.yrh .ws:is(:hover,:focus-visible) .work-link-arrow{background:var(--ink);color:var(--bg);border-color:var(--ink)}
@media (hover:hover) and (prefers-reduced-motion:no-preference){
  .yrh .ws:hover img{transform:scale(1.025)}
}
.yrh .wfoot{display:flex;align-items:center;gap:clamp(20px,3vw,40px);margin-top:clamp(28px,3vw,40px)}
.yrh .wbar{flex:1;height:2px;background:var(--line);border-radius:2px;overflow:hidden}
.yrh .wbar i{display:block;height:100%;background:var(--ink);transition:width .3s}

.yrh .studio{padding-top:clamp(110px,12vw,190px)}
.yrh .studio-txt{font-family:var(--display);font-weight:500;font-size:min(50px,4.6vw);white-space:nowrap;line-height:1.35;letter-spacing:-.01em;margin-top:clamp(28px,3vw,44px)}
.yrh .studio-row{display:grid;grid-template-columns:1fr auto;gap:24px;align-items:end;margin-top:clamp(36px,4vw,56px)}
.yrh .studio-row>a{display:inline-block;padding-block:10px}
.yrh .caps{display:flex;flex-wrap:wrap;gap:8px}
.yrh .caps span{border:1px solid var(--line);border-radius:999px;padding:6px 16px;font-size:14px;color:var(--ink-2)}

.yrh .clients{padding-top:clamp(100px,11vw,170px)}
.yrh .mpp{font-size:14px;color:var(--muted);padding:10px 0}
.yrh .mpp:hover{color:var(--ink)}
.yrh .marq{overflow:hidden;border-bottom:1px solid var(--line);-webkit-mask:linear-gradient(to left,transparent,#000 6%,#000 94%,transparent);mask:linear-gradient(to left,transparent,#000 6%,#000 94%,transparent)}
.yrh .mtrack{display:flex;width:max-content;animation:yrh-marq 60s linear infinite}
.yrh .marq:hover .mtrack,.yrh .marq.paused .mtrack{animation-play-state:paused}
.yrh .mset{display:flex}
@keyframes yrh-marq{to{transform:translateX(50%)}}
.yrh .lg{flex:0 0 auto;display:grid;place-items:center;height:150px;padding:0 clamp(28px,3.4vw,52px)}
.yrh .lg i{display:block;width:var(--w);height:var(--h);background:var(--ink);-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat;opacity:.82;transition:opacity .3s,background .3s}
.yrh .lg:hover i{opacity:1;background:var(--acc)}

.yrh .voice{padding-top:clamp(100px,11vw,170px)}
.yrh .review-cta{display:inline-flex;min-height:44px;align-items:center;margin-top:16px;font-weight:700;color:var(--acc-text)}
.yrh .vrate{display:flex;align-items:center;gap:10px;font-size:14px;color:var(--muted)}
.yrh .vrate b{font-family:var(--display);font-size:24px;line-height:1;color:var(--ink)}
.yrh .stars{color:var(--red);letter-spacing:3px;font-size:16px}
.yrh .vcard{margin-top:clamp(28px,3vw,44px);background:var(--bg-2);border-radius:28px;padding:clamp(28px,4.4vw,64px)}
.yrh .vtop{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.yrh .qm{font-family:var(--display);font-weight:700;font-size:clamp(110px,11vw,170px);line-height:1;height:.5em;color:var(--red);display:block;margin-top:-.08em}
.yrh .vq-wrap{position:relative}
.yrh blockquote{font-family:var(--display);font-weight:500;font-size:clamp(22px,2.5vw,38px);line-height:1.55;max-width:38ch;margin-top:clamp(16px,2vw,28px);transition:opacity .3s}
.yrh blockquote.long{font-size:clamp(19px,2vw,30px);max-width:46ch}
.yrh blockquote[lang="en"]{font-family:var(--sans);font-weight:400;text-align:left}
.yrh .vmeasure{position:absolute;inset:0 0 auto;visibility:hidden;pointer-events:none;height:0;overflow:hidden}
.yrh .vmeasure blockquote{position:absolute;inset-inline:0;top:0}
.yrh .vwho{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;margin-top:clamp(24px,3vw,40px);padding-top:clamp(20px,2.4vw,28px);border-top:1px solid var(--line)}
.yrh .who{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.yrh .av{width:54px;height:54px;border-radius:50%;background:var(--ink);color:var(--bg);display:grid;place-items:center;font-family:var(--display);font-weight:700;font-size:24px;flex:none}
.yrh .who b{display:block;font-weight:700;font-size:17px}
.yrh .who small{display:block;color:var(--muted);font-size:14px}
.yrh .src{font-size:13px;color:var(--acc-text);border:1px solid color-mix(in srgb,var(--acc-text) 45%,transparent);border-radius:999px;padding:5px 12px;white-space:nowrap}
.yrh .vnav{display:flex;align-items:center;gap:8px}
.yrh .vnav span{font-family:var(--display);font-size:18px;color:var(--muted);min-width:56px;text-align:center}
.yrh .vnav button{width:48px;height:48px;border-radius:50%;border:1px solid var(--line);background:var(--bg);font-size:18px;transition:all .25s}
.yrh .vnav button:hover{background:var(--ink);color:var(--bg)}

.yrh .latest{padding-top:clamp(100px,11vw,170px)}
.yrh .post{display:grid;grid-template-columns:140px 1fr auto;gap:24px;align-items:baseline;padding:24px 0;border-bottom:1px solid var(--line);transition:padding .3s}
.yrh .post:hover{padding-inline-start:12px}
.yrh .post time{font-size:14px;color:var(--muted)}
.yrh .post h3{font-family:var(--display);font-weight:500;font-size:clamp(21px,2vw,28px);line-height:1.35}
.yrh .post .ar{font-size:20px;transition:transform .3s}
.yrh .post:hover .ar{transform:translateX(-6px);color:var(--acc-text)}



@media (prefers-reduced-motion:reduce){
  .yrh .mtrack{animation:none}
  .yrh .marq{overflow-x:auto}
  .yrh .mset[aria-hidden]{display:none}
  .yrh .mpp{display:none}
}
@media (max-width:1000px){
  .yrh .ws{flex-basis:78%}
}
@media (max-width:640px){
  .yrh .hero-foot,.yrh .studio-row{grid-template-columns:1fr}
  .yrh .ws{flex-basis:88%}
  .yrh .work-image{aspect-ratio:4/3}
  .yrh .wfoot{flex-direction:column;align-items:stretch}
  .yrh .wfoot .pill{justify-content:center}
  .yrh .scount{min-width:48px}
  .yrh .lg{height:104px;padding:0 24px}
  .yrh .lg i{width:calc(var(--w) * .66);height:calc(var(--h) * .66)}
  .yrh .vwho{flex-direction:column;align-items:flex-start}
  .yrh .vnav{align-self:stretch}
  .yrh .vnav span{margin-inline-end:auto;text-align:start}
  .yrh .lbl .vrate .stars{display:none}
  .yrh .post{grid-template-columns:1fr auto}
  .yrh .post time{grid-column:1/-1}
}
`;
