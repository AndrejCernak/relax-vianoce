import "server-only";
import type Stripe from "stripe";
import { stripe } from "./stripe";
import { getProduct, formatEur, isDeal } from "./products";
import { appId, blackFriday, salon, siteUrl, voucherValidUntil } from "./config";
import { renderVouchersPdf, voucherCode, type VoucherInfo } from "./voucher";
import { sendEmail, esc } from "./email";
import { customerEmail, salonEmail } from "./email-template";
import { sendCapi, capiAllowed, buildFbc } from "./meta-capi";

export const purchaseEventId = (sessionId: string) => `purchase_${sessionId}`;

/**
 * Spracuje zaplatenú objednávku: Conversions API Purchase, PDF poukážky, e-maily, n8n.
 * Je bezpečné volať ju viackrát (Stripe webhook opakuje doručenie) – kódy sú deterministické
 * a po úspechu sa na platbu zapíše príznak, ktorý ďalšie spracovanie preskočí.
 */
export async function fulfillCheckout(sessionId: string) {
  const s = await stripe().checkout.sessions.retrieve(sessionId, {
    expand: ["line_items", "payment_intent", "invoice"],
  });
  // Ten istý Stripe účet (PEDORE s.r.o.) môže používať aj Paradise Martin s rovnakými ID balíkov. Cudzie platby preskočíme.
  if (s.metadata?.app !== appId) {
    console.log(`[fulfill] ${sessionId} nepatrí tejto stránke, preskakujem`);
    return;
  }
  if (s.payment_status !== "paid") {
    console.log(`[fulfill] ${sessionId} ešte nie je zaplatená (${s.payment_status})`);
    return;
  }
  const pi = s.payment_intent as Stripe.PaymentIntent | null;
  const md = s.metadata ?? {};
  if (pi?.metadata?.fulfilled === "1") {
    // Poukážka už odišla. Ak sa vtedy nákup do Mety neposlal (napr. zlý token), pošleme ho teraz – stačí webhook v Stripe znova odoslať (Resend).
    if (pi.metadata.capi_purchase !== "1" && (await sendPurchase(s))) {
      await stripe().paymentIntents.update(pi.id, { metadata: { capi_purchase: "1" } });
      console.log(`[fulfill] ${sessionId} už spracovaná, nákup dodatočne odoslaný do Mety`);
    } else {
      console.log(`[fulfill] ${sessionId} už spracovaná`);
    }
    return;
  }

  const product = getProduct(md.product_id ?? "");
  const qty = s.line_items?.data[0]?.quantity ?? 1;
  const amount = (s.amount_total ?? 0) / 100;
  const customer = s.customer_details;
  const recipient = s.custom_fields?.find((f) => f.key === "obdarovany")?.text?.value ?? undefined;
  const productName = product?.name ?? s.line_items?.data[0]?.description ?? "Darčeková poukážka";
  const unitLabel = formatEur((s.amount_total ?? 0) / qty);
  // Black Friday balík si zákazník kupuje väčšinou pre seba, preto iné texty a platnosť.
  const deal = isDeal(product);
  const label = deal ? "Black Friday poukážka" : "Darčeková poukážka";
  const validUntil = deal ? blackFriday.validUntil : voucherValidUntil;
  // Faktúru vystavil Stripe pri platbe (invoice_creation), odkaz pridáme do e-mailov.
  const invoice = s.invoice && typeof s.invoice === "object" ? s.invoice : null;
  const invoiceUrl = invoice?.hosted_invoice_url ?? null;
  const invoiceLabel = invoice?.number ? `faktúra č. ${invoice.number}` : "faktúra";

  // 1) Conversions API: Purchase so skutočnou sumou. Rovnaké event_id posiela ďakovacia stránka.
  const capiSent = await sendPurchase(s);

  // 2) PDF poukážky
  const codes = Array.from({ length: qty }, (_, i) => voucherCode(s.id, i));
  const vouchers: VoucherInfo[] = codes.map((code) => ({
    code,
    productName,
    includes: product?.includes ?? [],
    valueLabel: unitLabel,
    recipient,
    validUntil,
    bonus: product?.bonus,
    label,
  }));
  const pdf = Buffer.from(await renderVouchersPdf(vouchers)).toString("base64");
  const fileName = `Poukazka-Relax-Zilina-${codes[0]}.pdf`;

  // 3) E-mail zákazníkovi
  if (customer?.email) {
    const first = customer.name ? customer.name.split(" ")[0] : "";
    const link = `<a href="${salon.bookingUrl}" style="color:#8C2F4B;font-weight:bold;text-decoration:none">visblee.sk/charlie-centrum</a>`;
    const phone = `<a href="${salon.phoneHref}" style="color:#8C2F4B;font-weight:bold;text-decoration:none">${salon.phone}</a>`;
    await sendEmail({
      to: [{ email: customer.email, name: customer.name ?? undefined }],
      subject: qty > 1 ? `Vaše poukážky (${qty} ks): ${productName} – ${salon.name}` : `Vaša ${deal ? label : "darčeková poukážka"} – ${salon.name}`,
      replyTo: process.env.SALON_NOTIFY_EMAIL || undefined,
      attachments: [{ name: fileName, content: pdf }],
      html: customerEmail({
        preheader: `${productName}: ${qty > 1 ? "poukážky sú" : "poukážka je"} v prílohe v PDF. Kód ${codes[0]}.`,
        title: deal ? "Vaša poukážka je pripravená" : "Váš darček je pripravený",
        kicker: "Ďakujeme za nákup",
        wish: deal ? "Krásne sviatky" : "Veselé Vianoce",
        greeting: `Dobrý deň${first ? ` ${esc(first)}` : ""},`,
        intro: `v prílohe je ${qty > 1 ? `vašich ${qty} poukážok` : "vaša poukážka"} v PDF. Môžete ${qty > 1 ? "ich" : "ju"} vytlačiť alebo poslať ďalej, napríklad priamo pod stromček.`,
        ticket: { label, name: productName, value: unitLabel, recipient, codes, validUntil },
        notes: [
          ...(product?.bonus ? [{ icon: "&#127873;", title: "Darček zadarmo k poukážke", html: esc(product.bonus), tone: "blush" as const }] : []),
          ...(deal
            ? []
            : [{ icon: "&#9993;&#65039;", title: "Vytlačená v darčekovej obálke", html: "Zastavte sa v salóne a poukážku vám pripravíme v obálke zadarmo." }]),
        ],
        steps: [
          deal ? "Uložte si PDF alebo si ho vytlačte." : "Vytlačte PDF alebo ho pošlite obdarovanej osobe.",
          `${deal ? "Termín si rezervujete" : "Obdarovaná osoba si termín rezervuje"} na ${link} alebo na čísle ${phone}.`,
          "Pri rezervácii alebo v salóne stačí uviesť kód poukážky.",
        ],
        cta: { href: salon.bookingUrl, label: "Rezervovať termín" },
        invoice: invoiceUrl ? { url: invoiceUrl, label: invoiceLabel } : null,
      }),
    });
  }

  // 4) Upozornenie pre salón
  if (process.env.SALON_NOTIFY_EMAIL) {
    const rows: [string, string][] = [
      ["Balík", `<b>${esc(productName)}</b> × ${qty}`],
      ["Kódy", `<span style="font-family:Menlo,Consolas,monospace">${codes.map(esc).join("<br/>")}</span>`],
      ["Kupujúci", `${esc(customer?.name ?? "")}<br/>${esc(customer?.email ?? "")}<br/>${esc(customer?.phone ?? "")}`],
      ["Obdarovaný", esc(recipient ?? "neuvedené")],
      ["Stripe", `<span style="font-size:12px;word-break:break-all">${esc(s.id)}</span>`],
    ];
    if (invoiceUrl) rows.push(["Faktúra", `<a href="${esc(invoiceUrl)}" style="color:#8C2F4B">${esc(invoiceLabel)}</a>`]);
    await sendEmail({
      to: [{ email: process.env.SALON_NOTIFY_EMAIL }],
      subject: `Nový predaj: ${productName} (${formatEur(s.amount_total ?? 0)})`,
      attachments: [{ name: fileName, content: pdf }],
      html: salonEmail({ title: productName, amount: formatEur(s.amount_total ?? 0), rows }),
    });
  }

  // 5) Voliteľne n8n → NocoDB
  if (process.env.N8N_SALE_WEBHOOK_URL) {
    try {
      await fetch(process.env.N8N_SALE_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          created: new Date(s.created * 1000).toISOString(),
          session_id: s.id,
          product_id: md.product_id,
          product_name: productName,
          quantity: qty,
          amount_eur: amount,
          codes,
          customer_name: customer?.name,
          customer_email: customer?.email,
          customer_phone: customer?.phone,
          recipient,
          source: "online",
        }),
      });
    } catch (err) {
      console.error("[fulfill] n8n webhook zlyhal", err);
    }
  }

  // 6) Príznak spracovania (ďalšie doručenie webhooku sa preskočí)
  if (pi) {
    await stripe().paymentIntents.update(pi.id, {
      metadata: {
        fulfilled: "1",
        capi_purchase: capiSent ? "1" : "0",
        voucher_codes: codes.join(",").slice(0, 500),
        product_id: md.product_id ?? "",
      },
    });
  }
  console.log(`[fulfill] ${sessionId} hotovo: ${codes.join(", ")}`);
}

/** Purchase do Conversions API. Vráti true, ak ho Meta prijala (false aj vtedy, keď bez súhlasu posielať nesmieme). */
async function sendPurchase(s: Stripe.Checkout.Session): Promise<boolean> {
  const md = s.metadata ?? {};
  if (!capiAllowed(md.consent === "1")) return false;
  const product = getProduct(md.product_id ?? "");
  const qty = s.line_items?.data[0]?.quantity ?? 1;
  const customer = s.customer_details;
  return sendCapi({
    eventName: "Purchase",
    eventId: purchaseEventId(s.id),
    eventTime: s.created,
    sourceUrl: md.source_url || siteUrl,
    user: {
      email: customer?.email,
      phone: customer?.phone,
      name: customer?.name,
      city: customer?.address?.city,
      zip: customer?.address?.postal_code,
      country: customer?.address?.country ?? "sk",
      // Metadáta platby obsahujú len to, čo checkout smel uložiť (pozri capiAllowed).
      ip: md.ip || undefined,
      userAgent: md.ua || undefined,
      fbp: md.fbp || undefined,
      fbc: buildFbc(md.fbc || undefined, md.fbclid || undefined),
    },
    custom: {
      currency: "EUR",
      value: (s.amount_total ?? 0) / 100,
      content_ids: [md.product_id],
      content_name: product?.name ?? s.line_items?.data[0]?.description ?? "Darčeková poukážka",
      content_type: "product",
      num_items: qty,
      order_id: s.id,
    },
  });
}
