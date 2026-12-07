"use client";

import { useEffect, useState } from "react";
import BuyButton from "./BuyButton";

/** Plávajúce tlačidlo dole na mobile. Objaví sa, keď hlavné tlačidlo (watchId) zmizne z obrazovky. */
export default function StickyBuy({
  watchId,
  productId,
  productName,
  priceCents,
  label,
}: {
  watchId: string;
  productId: string;
  productName: string;
  priceCents: number;
  label: string;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = document.getElementById(watchId);
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Lištu skryjeme aj vtedy, keď je na obrazovke iné tlačidlo Premium (napr. pri recenziách alebo na konci).
    const others = Array.from(document.querySelectorAll<HTMLElement>("[data-premium-cta]"));
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target, e.isIntersecting));
        const heroGone = seen.get(el) === false && el.getBoundingClientRect().top < 0;
        const otherVisible = others.some((o) => seen.get(o));
        setShow(heroGone && !otherVisible);
      },
      { threshold: 0 },
    );
    io.observe(el);
    others.forEach((o) => io.observe(o));
    return () => io.disconnect();
  }, [watchId]);

  return (
    <div className={`pl-sticky${show ? " is-on" : ""}`} aria-hidden={!show}>
      <div className="pl-sticky__in">
        <BuyButton productId={productId} productName={productName} priceCents={priceCents} label={label} className="pl-buy" />
      </div>
    </div>
  );
}
