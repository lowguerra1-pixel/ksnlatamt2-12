import Stripe from "stripe";

// Métodos de pagamento do checkout (Apple Pay e Google Pay vêm pelo "card"). Têm de bater com o checkout/index.html.
const METODOS = ["card", "paypal"];

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// KSN (Kit de Regulación del Sistema Nervioso) para Espanha, em euro. Produtos ksn_es_* no Stripe.
// Só front e back-redirect: sem bumps e sem upsell (por enquanto).
const PRINCIPAL = "ksn_es_kit";
const BUMPS = [];
const OFERTAS = { back: "ksn_es_kit_back" };
const ETAPAS = { back: "backredirect" };
const moeda = () => "eur";

let cachePrecos = null;
async function precos() {
  if (cachePrecos) return cachePrecos;
  const ids = [PRINCIPAL, ...BUMPS, ...Object.values(OFERTAS)];
  const out = {};
  for (const id of ids) {
    const p = await stripe.products.retrieve(id, { expand: ["default_price.currency_options"] });
    const pr = p.default_price;
    const valores = { [pr.currency]: pr.unit_amount };
    for (const [c, o] of Object.entries(pr.currency_options || {})) valores[c] = o.unit_amount;
    out[id] = { nome: p.name, valores };
  }
  cachePrecos = out;
  return out;
}
const tabelaEm = (tabela, m) =>
  Object.fromEntries(Object.entries(tabela).map(([id, p]) => [id, { nome: p.nome, valor: p.valores[m], moeda: m }]));

const json = (status, body, cookies = []) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(body), { status, headers });
};

// Dados do navegador para a API de Conversões da Meta (o app envia o Purchase pelo servidor com eles).
const FBP = /^fb\.\d\.\d+\.\d+$/;
const FBC = /^fb\.\d\.\d+\.[\w-]{10,400}$/;
const VID = /^[a-z0-9-]{8,64}$/i;
function navegador(req, dados) {
  const h = (k) => req.headers.get(k) || "";
  const ip = (h("x-nf-client-connection-ip") || h("x-forwarded-for").split(",")[0]).trim();
  const fbp = String(dados.fbp || "");
  const fbc = String(dados.fbc || "");
  const vid = String(dados.vid || "");
  let url = "";
  try { const u = new URL(String(dados.url || "")); url = u.origin + u.pathname; } catch {}
  return {
    fbp: FBP.test(fbp) ? fbp : "",
    fbc: FBC.test(fbc) ? fbc : "",
    vid: VID.test(vid) ? vid : "",
    ip: /^[0-9a-f.:]{3,45}$/i.test(ip) ? ip : "",
    ua: h("user-agent").slice(0, 490),
    url: url.slice(0, 200),
  };
}
// Rewrites the cookies from the server: on Safari/iPhone, cookies set by script only last 7 days.
function cookiesPrimeiraParte(nav) {
  const c = (k, v, dias) => `${k}=${v}; Max-Age=${dias * 86400}; Path=/; Secure; SameSite=Lax`;
  const out = [];
  if (nav.fbp) out.push(c("_fbp", nav.fbp, 90));
  if (nav.fbc) out.push(c("_fbc", nav.fbc, 90));
  if (nav.vid) out.push(c("_cfam_vid", nav.vid, 365));
  return out;
}

export default async (req, context) => {
  if (req.method === "GET") {
    try {
      const m = moeda(req, context, new URL(req.url).searchParams.get("moeda"));
      return json(200, { publishableKey: process.env.STRIPE_PUBLISHABLE_KEY, moeda: m, produtos: tabelaEm(await precos(), m) });
    } catch (e) {
      console.error(e);
      return json(500, { erro: "No se han podido cargar los productos." });
    }
  }
  if (req.method !== "POST") return json(405, { erro: "Método no permitido" });

  let dados;
  try { dados = await req.json(); } catch { return json(400, { erro: "Solicitud no válida" }); }

  const email = String(dados.email || "").trim().toLowerCase();
  const nome = String(dados.nome || "").trim().slice(0, 120);
  const telefone = String(dados.telefone || "").trim().slice(0, 30);
  const oferta = Object.hasOwn(OFERTAS, dados.oferta) ? dados.oferta : null;
  const principal = oferta ? OFERTAS[oferta] : PRINCIPAL;
  const comBumps = !oferta || oferta === "back";
  const bumps = comBumps && Array.isArray(dados.bumps) ? [...new Set(dados.bumps)].filter((b) => BUMPS.includes(b)) : [];
  const m = moeda(req, context, String(dados.moeda || ""));

  // lead = the person typed a valid e-mail but hasn't clicked pay yet. Creates (or updates) a pending
  // payment with their details so recovery can reach them if they leave. Nothing is charged.
  const lead = dados.lead === true && (!oferta || oferta === "back");
  const piAnterior = /^pi_[A-Za-z0-9]+$/.test(String(dados.pi || "")) ? String(dados.pi) : null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { erro: "Escribe un correo electrónico válido." });
  if (!lead && nome.length < 2) return json(400, { erro: "Escribe tu nombre." });

  const nav = navegador(req, dados);

  try {
    const tabela = tabelaEm(await precos(), m);
    const itens = [principal, ...bumps];
    const total = itens.reduce((s, id) => s + tabela[id].valor, 0);

    const existentes = await stripe.customers.list({ email, limit: 1 });
    const cliente = existentes.data[0]
      ? existentes.data[0]
      : await stripe.customers.create({ email, name: nome || undefined, phone: telefone || undefined });

    const campos = {
      amount: total,
      customer: cliente.id,
      receipt_email: email,
      description: itens.map((id) => tabela[id].nome).join(" + "),
      metadata: {
        funil: "KSN",
        mercado: "es",
        etapa: oferta ? ETAPAS[oferta] : "principal",
        produtos: itens.join(","),
        email,
        nome,
        telefone,
        utm: String(dados.utm || "").slice(0, 450),
        lead: lead ? "1" : "",
        ck: "A",
        // país detetado pelo Netlify (ISO 2 letras): a UTMify exige país e a CAPI usa-o para casar o comprador
        pais: String(context?.geo?.country?.code || "").slice(0, 2),
        ...nav,
      },
    };

    // Reuses the payment created when the lead was captured (one payment per visit in Stripe).
    // Only if it is still a lead of this funnel, in the same currency, with no payment attempt, under 24 h old.
    let pi = null;
    if (piAnterior) {
      try {
        const ant = await stripe.paymentIntents.retrieve(piAnterior);
        const valido = ant.metadata?.funil === "KSN" && ant.metadata?.mercado === "es" && ant.metadata?.lead === "1" &&
          ant.currency === m && ant.status === "requires_payment_method" && !ant.last_payment_error &&
          Date.now() / 1000 - ant.created < 24 * 3600;
        if (valido) pi = await stripe.paymentIntents.update(ant.id, { ...campos, payment_method_types: METODOS });
      } catch (e) { pi = null; }
    }
    if (!pi) {
      pi = await stripe.paymentIntents.create({
        ...campos,
        currency: m,
        // Apple Pay and Google Pay come through "card"
        payment_method_types: METODOS,
      });
    }

    const cookies = cookiesPrimeiraParte(nav);
    if (lead) return json(200, { pi: pi.id }, cookies);
    return json(200, { clientSecret: pi.client_secret, total, moeda: m, pi: pi.id }, cookies);
  } catch (e) {
    console.error(e);
    return json(500, { erro: "No hemos podido iniciar el pago. Inténtalo de nuevo." });
  }
};

export const config = { path: "/api/pagamento" };
