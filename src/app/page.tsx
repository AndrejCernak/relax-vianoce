import Link from "next/link";
import "./shop.css";
import "./premium.css";
import { ConsentSettingsLink } from "@/components/ConsentBanner";
import Snowfall from "@/components/Snowfall";
import BuyButton from "@/components/BuyButton";
import TrackView from "@/components/TrackView";
import StickyBuy from "@/components/StickyBuy";
import ValuePick from "@/components/ValuePick";
import { PhoneIcon } from "@/components/Decor";
import { formatEur, isAvailable, products, valueVoucherIds, type Product } from "@/lib/products";
import { salon, voucherValidUntil } from "@/lib/config";

// Ponuka sa mení podľa dátumu (napr. Nový rok od 27. 12.), preto stránku obnovujeme každú hodinu.
export const revalidate = 3600;

// Štruktúra ako pri Paradise: hlavný darček na prvej obrazovke, pod ním „Iný rozpočet?“ s vlastnými tlačidlami.
const BUDGET_IDS = ["maly-ritual", "pansky-restart"];

const reviews = [
  { name: "Monika", text: "Skvelé miesto na oddych po náročnom dni. Personál priateľský a prostredie maximálne uvoľňujúce." },
  { name: "Marián", text: "Príjemný a profesionálny prístup personálu ma vždy poteší." },
  { name: "Jana", text: "Každá návšteva mi dodá pozitívnu energiu a dobrú náladu." },
];

const faqs = [
  {
    q: "Dokedy platí a ako si rezervuje termín?",
    a: `Poukážka platí do ${voucherValidUntil}. Obdarovaná si termín rezervuje na Visblee alebo na čísle ${salon.phone} a uvedie kód poukážky.`,
  },
  { q: "Dá sa poukážka vymeniť?", a: "Áno. Keď sa jej darček nebude hodiť, vymeníme ho za inú službu v rovnakej hodnote." },
  {
    q: "Môžem kúpiť viac kusov alebo pre firmu?",
    a: `Áno. Pri platbe zmeníte počet kusov a každá poukážka dostane vlastný kód. Firemné objednávky na faktúru vybavíme na ${salon.phone}.`,
  },
  { q: "Je platba bezpečná?", a: "Platba prebieha cez platobnú bránu Stripe. Údaje z vašej karty salón ani my nevidíme. Faktúra príde e-mailom." },
];

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const duration = (p: Product) => p.duration?.replace("približne ", "cca ");

/** Karta balíka s vlastným tlačidlom (sekcia „Iný rozpočet?“). */
function PackageCard({ p }: { p: Product }) {
  const price = formatEur(p.priceCents);
  return (
    <TrackView productId={p.id} productName={p.name} priceCents={p.priceCents} className="pl-card">
      <h3 className="pl-card__name">{p.name}</h3>
      <ul className="pl-card__list">
        {p.includes.map((i) => (
          <li key={i}>{i}</li>
        ))}
        {p.bonus && <li className="pl-gift">🎁 + {lower(p.bonus)}{p.bonus.includes("zadarmo") ? "" : " zadarmo"}</li>}
      </ul>
      {p.duration && <p className="pl-card__note">Trvanie {duration(p)}</p>}
      {p.note && <p className="pl-card__note">{p.note}</p>}
      <div className="pl-card__foot">
        <span className="pl-card__price">{price}</span>
        <BuyButton productId={p.id} productName={p.name} priceCents={p.priceCents} label="Kúpiť poukážku" className="pl-buy pl-buy--sm" />
      </div>
    </TrackView>
  );
}

export default function Home() {
  const now = new Date();
  const visible = products.filter((p) => isAvailable(p, now) && p.group !== "black-friday");
  const hero = visible.find((p) => p.featured)!;
  const price = formatEur(hero.priceCents);
  const budget = BUDGET_IDS.map((id) => visible.find((p) => p.id === id)).filter((p): p is Product => !!p);
  const more = visible.filter((p) => p !== hero && !BUDGET_IDS.includes(p.id) && !valueVoucherIds.includes(p.id));
  const values = visible.filter((p) => valueVoucherIds.includes(p.id));

  const heroBuy = (cls = "") => (
    <BuyButton productId={hero.id} productName={hero.name} priceCents={hero.priceCents} label={`Kúpiť za ${price}`} className={`pl-buy ${cls}`} />
  );

  return (
    <div className="pl-page">
      {/* 0. Lišta úplne hore */}
      <p className="pl-topbar">
        <span aria-hidden="true">🎁</span> Poukážka príde do e-mailu hneď po zaplatení · Platí do {voucherValidUntil}
      </p>

      <main>
        {/* 1. Hero: Vianočná krása */}
        <section className="pl-hero">
          <Snowfall className="pl-hero__snow" density={0.4} />
          <TrackView productId={hero.id} productName={hero.name} priceCents={hero.priceCents} className="pl-hero__in">
            <p className="pl-brand">{salon.name} · najobľúbenejší darček</p>
            <h1>Darujte jej hodinu a pol, keď sa niekto postará len o ňu.</h1>
            <p className="pl-hero__sub">
              <b>{hero.name}</b>: pleť, tvár aj pohľad pripravené na sviatky.
            </p>
            <ul className="pl-checks">
              {hero.includes.map((i) => (
                <li key={i}>{i}</li>
              ))}
              {hero.bonus && <li className="pl-gift">🎁 + {lower(hero.bonus)} zadarmo</li>}
            </ul>
            <p className="pl-hero__price">{price}</p>
            <div id="pl-hero-cta">{heroBuy("pl-buy--hero")}</div>
            {hero.duration && <p className="pl-stock">Trvanie {duration(hero)}</p>}
            <p className="pl-pay">Apple Pay · Google Pay · karta · bezpečne cez Stripe</p>
          </TrackView>
        </section>

        {/* 2. Recenzie */}
        <section className="pl-sec">
          <h2>
            <span className="pl-stars" aria-hidden="true">★★★★★</span> {salon.rating.score} z 5 na Visblee
          </h2>
          <div className="xs-reviews">
            {reviews.map((r) => (
              <figure key={r.name}>
                <span aria-hidden="true">★★★★★</span>
                <blockquote>{r.text}</blockquote>
                <figcaption>{r.name}, Visblee</figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* 3. Ako to funguje */}
        <section className="pl-sec">
          <h2>Ako to funguje</h2>
          <ol className="pl-steps">
            <li>
              <span aria-hidden="true">💳</span>Zaplatíte online
            </li>
            <li>
              <span aria-hidden="true">📩</span>PDF poukážka príde hneď do e-mailu
            </li>
            <li>
              <span aria-hidden="true">📅</span>Ona si termín rezervuje sama na Visblee
            </li>
          </ol>
          <p className="pl-swap">
            <b>Nebude sa jej to hodiť?</b> Poukážku vymeníme za inú službu.
          </p>
        </section>

        {/* 4. Druhé tlačidlo */}
        <section className="pl-sec" data-premium-cta>
          {heroBuy()}
        </section>

        {/* 5. Iný rozpočet? */}
        <section className="pl-sec" id="iny-rozpocet">
          <h2>Iný rozpočet?</h2>
          <div className="pl-cards">
            {budget.map((p) => (
              <PackageCard key={p.id} p={p} />
            ))}
            {values.length > 0 && (
              <TrackView productId={values[0].id} productName={values[0].name} priceCents={values[0].priceCents} className="pl-card">
                <h3 className="pl-card__name">Poukážka na sumu</h3>
                <ValuePick
                  options={values.map((v) => ({ id: v.id, name: v.name, priceCents: v.priceCents, bonus: v.bonus }))}
                  defaultId="hodnotova-50"
                  note="Na akúkoľvek službu alebo produkt v salóne."
                />
              </TrackView>
            )}
          </div>
          {more.length > 0 && (
            <details className="pl-more">
              <summary>Zobraziť ďalšie balíky</summary>
              <div className="pl-cards">
                {more.map((p) => (
                  <PackageCard key={p.id} p={p} />
                ))}
              </div>
            </details>
          )}
        </section>

        {/* 6. FAQ */}
        <section className="pl-sec">
          <h2>Časté otázky</h2>
          <div className="xs-faq">
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 7. Last-minute */}
        <section className="pl-last" data-premium-cta>
          <div className="pl-last__in">
            <h2>Nestihli ste darček? Tento stihnete aj na Štedrý deň ráno.</h2>
            <p>PDF príde hneď. Vytlačte ho pod stromček alebo pošlite správou.</p>
            {heroBuy("pl-buy--hero")}
          </div>
        </section>

        {/* 8. Pätička */}
        <section className="pl-sec xs-contact">
          <p className="brand">{salon.fullName}</p>
          <p>
            {salon.address}
            <br />
            Po – So 9:00 – 19:00
          </p>
          <a className="btn btn--outline" href={salon.phoneHref}>
            <PhoneIcon />
            {salon.phone}
          </a>
        </section>
      </main>

      <footer className="xs-foot">
        <Link href="/obchodne-podmienky">Obchodné podmienky</Link>
        <Link href="/ochrana-osobnych-udajov">Ochrana osobných údajov</Link>
        <ConsentSettingsLink />
      </footer>

      {/* 9. Plávajúce tlačidlo */}
      <StickyBuy watchId="pl-hero-cta" productId={hero.id} productName={hero.name} priceCents={hero.priceCents} label={`Kúpiť ${hero.name} – ${price}`} />
    </div>
  );
}
