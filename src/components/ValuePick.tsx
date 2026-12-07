"use client";

import { useState } from "react";
import BuyButton from "./BuyButton";
import { formatEur } from "@/lib/products";

type Option = { id: string; name: string; priceCents: number; bonus?: string };

/** Hodnotová poukážka s prepínačom sumy a vlastným tlačidlom. */
export default function ValuePick({ options, defaultId, note }: { options: Option[]; defaultId?: string; note: string }) {
  const [id, setId] = useState(defaultId ?? options[0]?.id);
  const sel = options.find((o) => o.id === id) ?? options[0];
  if (!sel) return null;

  return (
    <>
      <div className="pl-switch" role="radiogroup" aria-label="Suma poukážky">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={o.id === sel.id}
            className={o.id === sel.id ? "is-on" : ""}
            onClick={() => setId(o.id)}
          >
            {formatEur(o.priceCents)}
          </button>
        ))}
      </div>
      <p className="pl-card__list" aria-live="polite">
        {note}
        {sel.bonus ? (
          <span className="pl-gift">🎁 + {sel.bonus.charAt(0).toLowerCase() + sel.bonus.slice(1)} zadarmo</span>
        ) : null}
      </p>
      <div className="pl-card__foot">
        <span className="pl-card__price">{formatEur(sel.priceCents)}</span>
        <BuyButton productId={sel.id} productName={sel.name} priceCents={sel.priceCents} label="Kúpiť poukážku" className="pl-buy pl-buy--sm" />
      </div>
    </>
  );
}
