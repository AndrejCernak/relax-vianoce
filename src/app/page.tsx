import Link from "next/link";
import "./shop.css";
import { ConsentSettingsLink } from "@/components/ConsentBanner";
import Snowfall from "@/components/Snowfall";
import Countdown from "@/components/Countdown";
import XmasShop, { type ShopItem } from "@/components/XmasShop";
import type { ArtKind } from "@/components/ShopArt";
import { PhoneIcon, Star } from "@/components/Decor";
import { groups, products, isAvailable, valueVoucherIds, type Product } from "@/lib/products";
import { salon, voucherValidUntil } from "@/lib/config";

// Ponuka sa mení podľa dátumu (napr. Nový rok od 27. 12.), preto stránku obnovujeme každú hodinu.
export const revalidate = 3600;

const reviews = [
  { name: "Monika", text: "Skvelé miesto na oddych po náročnom dni. Personál priateľský a prostredie maximálne uvoľňujúce." },
  { name: "Marián", text: "Príjemný a profesionálny prístup personálu ma vždy poteší." },
  { name: "Jana", text: "Každá návšteva mi dodá pozitívnu energiu a dobrú náladu." },
];

const faqs = [
  {
    q: "Ako sa poukážka uplatní?",
    a: `Obdarovaná si rezervuje termín na Visblee alebo na čísle ${salon.phone} a uvedie kód poukážky. Poukážku ukáže v salóne v mobile alebo vytlačenú.`,
  },
  { q: "Dokedy poukážka platí?", a: `Do ${voucherValidUntil}.` },
  { q: "Čo ak sa jej darček nebude páčiť?", a: "Poukážku vymeníme za inú službu v rovnakej hodnote." },
  { q: "Je platba bezpečná?", a: "Platba prebieha cez platobnú bránu Stripe. Údaje z vašej karty salón ani my nevidíme." },
  { q: "Môžem kúpiť viac poukážok naraz?", a: "Áno. Pri platbe zmeníte počet kusov a každá poukážka dostane vlastný kód." },
  { q: "Potrebujem faktúru na firmu alebo poukážky pre celý tím.", a: `Zavolajte do salónu na ${salon.phone}. Firemné objednávky pripravíme na faktúru.` },
];

const steps = [
  { title: "Vyberte darček", text: "Ceny sú rovnaké ako v bežnom cenníku salónu." },
  { title: "Zaplaťte", text: "Kartou, Apple Pay alebo Google Pay." },
  { title: "Poukážka príde e-mailom", text: "V PDF, hneď po zaplatení. Obdarovaná si termín rezervuje sama." },
];

// Ilustrácia a krátky štítok darčeka na dlaždiciach balíkov.
const art: Record<string, ArtKind> = {
  "maly-ritual": "lotus",
  "hydratacna-bomba": "drop",
  "pohlad-ktory-zastavi": "lash",
  "luxusny-ritual": "face",
  "ziariva-na-sviatky": "sparkle",
  "pansky-restart": "body",
  "novy-rok-start": "body",
};
const tagFor = (p: Product) =>
  p.bonus?.startsWith("Parfum Yodeyma") ? "Parfum Yodeyma" : p.bonus?.includes("Vacuslim") ? "Vacuslim zadarmo" : undefined;

const shortName = (p: Product) => p.name.replace("Hodnotová poukážka ", "Poukážka ");
const meta = (p: Product) => p.duration?.replace("približne ", "cca ").replace(", dá sa rozdeliť na 2 návštevy", "");

function item(p: Product, flag?: string): ShopItem {
  const value = valueVoucherIds.includes(p.id);
  return {
    id: p.id,
    name: p.name,
    short: shortName(p),
    priceCents: p.priceCents,
    includes: value ? [] : p.includes,
    bonus: p.bonus,
    note: p.note,
    flag,
    duration: p.duration,
    stock: p.stock,
    art: art[p.id],
    meta: value ? undefined : meta(p),
    tag: tagFor(p),
  };
}

export default function Home() {
  const now = new Date();
  const visible = products.filter((p) => isAvailable(p, now) && p.group !== "black-friday");
  const groupTitle = (id: string) => (id === "pre-nu" ? undefined : groups.find((g) => g.id === id)?.title);
  const heroProduct = visible.find((p) => p.featured);
  const hero = heroProduct ? item(heroProduct) : undefined;
  const packages = visible.filter((p) => p !== heroProduct && !valueVoucherIds.includes(p.id)).map((p) => item(p, groupTitle(p.group)));
  const values = visible.filter((p) => valueVoucherIds.includes(p.id)).map((p) => item(p));

  return (
    <div className="xs-page">
      <header className="xs-top">
        <span className="brand">
          <Star />
          Relax Žilina
        </span>
        <a className="xs-call" href={salon.phoneHref} aria-label={`Zavolať do salónu ${salon.phone}`}>
          <PhoneIcon />
          <span>{salon.phone}</span>
        </a>
      </header>

      <main>
        <section className="xs-intro">
          <Snowfall className="xs-intro__snow" density={0.5} />
          <div className="xs-intro__in">
            <Countdown />
            <h1>
              Vianočné poukážky <em>do Relaxu</em>
            </h1>
            <p>
              Vyberte, zaplaťte a poukážka v PDF vám hneď príde do e-mailu. <span aria-hidden="true">★★★★★</span> {salon.rating.score} z 5 na Visblee.
            </p>
          </div>
        </section>

        <XmasShop
          hero={hero}
          packages={packages}
          values={values}
          defaultId={(hero ?? packages[0]).id}
          heroRibbon="Najobľúbenejší darček"
          heroLead="Čas iba pre ňu"
          labels={{ packagesSub: "pre ňu, pre seba aj pre neho", valuesSub: "na čokoľvek v salóne" }}
        />

        <section className="xs-sec" id="ako">
          <h2>Ako to funguje</h2>
          <ol className="xs-steps">
            {steps.map((st) => (
              <li key={st.title}>
                <b>{st.title}.</b> {st.text}
              </li>
            ))}
          </ol>
          <p className="xs-sec__note">Poukážku vymeníme za inú službu. Vytlačenú v darčekovej obálke ju dostanete v salóne zadarmo.</p>
        </section>

        <section className="xs-sec">
          <h2>Čo hovoria klienti</h2>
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

        <section className="xs-sec">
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

        <section className="xs-sec xs-contact">
          <p className="brand">{salon.fullName}</p>
          <p>
            {salon.address}
            <br />
            {salon.hours}
          </p>
          <a className="btn btn--outline" href={salon.phoneHref}>
            <PhoneIcon />
            {salon.phone}
          </a>
          <p className="xs-contact__wish">
            <span className="script">Krásne sviatky</span> vám praje tím Relax Žilina
          </p>
        </section>
      </main>

      <footer className="xs-foot">
        <Link href="/obchodne-podmienky">Obchodné podmienky</Link>
        <Link href="/ochrana-osobnych-udajov">Ochrana osobných údajov</Link>
        <ConsentSettingsLink />
      </footer>
    </div>
  );
}
