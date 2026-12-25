// Acces au back-office, mots de passe et commande du site : base simulee, aucune donnee reelle ni reseau.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

const require = createRequire(import.meta.url);
process.env.JWT_SECRET = "secret-de-test-uniquement-pour-ce-script";
const secret = new TextEncoder().encode(process.env.JWT_SECRET);
const plain = (value) => JSON.parse(JSON.stringify(value));

function load(path, modules = {}) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const scope = { exports: {}, console, Date, URL, TextEncoder, process, require: (name) => {
    if (name in modules) return modules[name];
    if (name.startsWith("@/") || name.startsWith(".")) throw new Error(`module non simule : ${name}`);
    return require(name);
  } };
  vm.runInNewContext(code, scope, { filename: path });
  return scope.exports;
}

// ---------- Limiteur ----------
const limiter = load("lib/rate-limit.ts");
for (let i = 0; i < 3; i++) limiter.recordFailure("k", 1000, 100);
assert.equal(limiter.isBlocked("k", 3, 1000, 200), true);
assert.equal(limiter.isBlocked("k", 3, 1000, 1200), false, "deblocage apres la fenetre");

// ---------- Connexion et session ----------
const hash = await bcrypt.hash("bon", 4);
const users = [
  { id: "a1", email: "admin@example.test", name: "Admin", role: "ADMIN", password: hash },
  { id: "c1", email: "client@example.test", name: "Client", role: "CUSTOMER", password: hash },
];
let cookie, ip = "10.0.0.1";
const auth = load("modules/auth/actions.ts", {
  "@/lib/prisma": { __esModule: true, default: { user: { findUnique: async ({ where }) => users.find((u) => u.id === where.id || u.email === where.email) || null } } },
  "@/lib/jwt-secret": { getJwtSecret: () => secret, RIDER_APP_AUDIENCE: "rider" },
  "@/lib/rate-limit": limiter,
  "next/headers": {
    cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined), set: (_n, value) => { cookie = value; }, delete: () => { cookie = undefined; } }),
    headers: async () => ({ get: (key) => (key === "x-forwarded-for" ? ip : null) }),
  },
  "next/navigation": { redirect() {} },
  "next/cache": { revalidatePath() {} },
});
const login = async (email, password) => { const form = new FormData(); form.set("email", email); form.set("password", password); return auth.loginAction(form); };
const token = (role, id) => new SignJWT({ id, role }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(secret);

const refused = await login("client@example.test", "bon");
assert.equal(refused.success, false, "un compte client n'entre pas dans le back-office");
assert.equal(cookie, undefined, "aucun jeton emis pour un client");
assert.equal(refused.error, (await login("inconnu@example.test", "x")).error, "meme message : le compte n'est pas revele");
await login("admin@example.test", "bon"); // un succes redirige et ne renvoie rien
assert.ok(cookie, "le personnel se connecte");
assert.equal((await auth.getSession()).role, "admin");
cookie = await token("customer", "c1");
assert.equal(await auth.getSession(), null, "un ancien jeton client est coupe");
cookie = undefined;

ip = "10.0.0.2";
for (let i = 0; i < 8; i++) assert.equal((await login("admin@example.test", "faux")).error, "Identifiants incorrects.");
assert.match((await login("admin@example.test", "bon")).error, /Trop de tentatives/, "bloque meme avec le bon mot de passe");
ip = "10.0.0.3";
await login("admin@example.test", "bon");
assert.ok(cookie, "une autre adresse n'est pas bloquee");

// ---------- Middleware ----------
const guard = load("lib/staff-route-guard.ts", { "next/server": { NextResponse: {
  next: () => ({ kind: "next" }),
  redirect: (url) => ({ kind: "redirect", to: url.pathname, cookies: { delete() {} } }),
} } });
const visit = (path, value) => guard.guardStaffRoutes({ url: `http://t.test${path}`, nextUrl: { pathname: path }, cookies: { get: () => (value ? { value } : undefined) } });
const customerToken = await token("customer", "c1");
assert.equal((await visit("/zangochap-manager/orders", customerToken)).to, "/zangochap-manager");
assert.equal((await visit("/zangochap-manager", customerToken)).kind, "next", "pas de boucle de redirection");
assert.equal((await visit("/zangochap-manager/orders", await token("admin", "a1"))).kind, "next");

// ---------- Roles ----------
let session = null;
const ensure = load("lib/auth.ts", { "@/modules/auth/actions": { getSession: async () => session }, "next/headers": { headers: async () => ({ get: () => null }) } });
let writes = 0;
const table = new Proxy({}, { get: () => async () => { writes++; return []; } });
const warehouses = load("modules/logistics/warehouseActions.ts", {
  "@/lib/prisma": { __esModule: true, default: new Proxy({}, { get: (_t, key) => (key === "$transaction" ? async () => { writes++; } : table) }) },
  "@/lib/auth": ensure,
  "next/cache": { revalidatePath() {} },
  "@/lib/stock-sync": {}, "@/modules/orders/actions/stock": {},
});
const warnings = console.warn; console.warn = () => {};
for (const name of ["getWarehouses", "getWarehouseStock", "deleteWarehouse", "createWarehouse", "updateWarehouse", "getVariantStockDetails", "transferStock", "adjustStock"]) {
  session = null;
  await assert.rejects(warehouses[name]("x", {}), /Non authentifi/, `${name} exige une session`);
}
session = { id: "p1", role: "commercial" };
for (const name of ["deleteWarehouse", "createWarehouse", "updateWarehouse", "transferStock", "adjustStock"]) {
  await assert.rejects(warehouses[name]("x", {}), /non autoris/, `${name} reserve au stock et a l'admin`);
}
console.warn = warnings;
assert.equal(writes, 0, "aucun acces base avant le controle");
await warehouses.getWarehouses();
assert.equal(writes, 1, "la lecture reste ouverte au personnel");

let redirected;
const access = load("lib/page-access.ts", { "next/navigation": { redirect: (to) => { redirected = to; throw new Error("redirect"); } }, "@/modules/auth/actions": { getSession: async () => session } });
session = { role: "livreur" };
await assert.rejects(access.requirePageRole(access.ORDER_STAFF_ROLES), /redirect/);
assert.equal(redirected, "/zangochap-manager/dashboard");
session = { role: "developer" };
assert.equal((await access.requirePageRole(["admin"])).role, "developer");

// ---------- Commande du site ----------
const catalog = [
  { id: "p1", name: "Robe", price: 10000, categoryId: "k", emoji: "x", images: [{ url: "/uploads/a.webp" }], variants: [{ id: "v1", size: "M", color: "Noir", image: null }], status: "PUBLISHED", isGift: false },
  { id: "g1", name: "Cadeau", price: 0, categoryId: "k", emoji: "x", images: [], variants: [], status: "PUBLISHED", isGift: true },
];
const none = { code: null, amount: 0, label: null, type: null, giftProductId: null };
let automatic = none;
const checkout = load("modules/orders/actions/public-checkout.ts", {
  "@/lib/prisma": { __esModule: true, default: {
    product: { findMany: async ({ where }) => catalog.filter((p) => where.id.in.includes(p.id) && p.status === where.status && p.isGift === where.isGift) },
    commune: { findFirst: async ({ where }) => (where.name === "Cocody" ? { name: "Cocody", deliveryFee: 1500 } : null) },
  } },
  "@/lib/promo-engine": {
    getBestAutomaticDiscount: async () => automatic,
    validatePromoCode: async (code) => (code === automatic.code ? { success: true, discount: automatic } : code === "BON" ? { success: true, discount: { ...none, code: "BON", amount: 1000 } } : { success: false, error: "Code promo invalide." }),
  },
  "@/lib/utils": { getImageUrl: (url) => url },
});
const base = { customerName: "Client test", customerPhone: "0000000000", customerLocation: "Lieu", commune: "Cocody", deliveryFee: 1500, discount: 0,
  items: [{ productId: "p1", variantId: "v1", size: "M", color: "Noir", qty: 2, price: 10000, name: "Robe", image: "x" }] };
const build = (patch = {}, item = {}) => checkout.buildPublicOrder({ ...base, ...patch, items: [{ ...base.items[0], ...item }] });

const good = plain(await build({ total: 1, type: "Echange", ref: "XX1", status: "DELIVERED", isPaid: true, commercialId: "a1" }, { name: "Faux nom", isGift: true, isCustom: true }));
assert.equal(good.ok, true);
assert.equal(good.order.status, "TO_PROCESS");
for (const key of ["total", "type", "ref", "isPaid", "commercialId"]) assert.equal(key in good.order, false, `${key} du navigateur ignore`);
assert.deepEqual([good.order.items[0].name, good.order.items[0].price, "isGift" in good.order.items[0]], ["Robe", 10000, false]);

const cheap = plain(await build({}, { price: 1 }));
assert.equal(cheap.ok, false, "prix falsifie refuse");
assert.deepEqual([cheap.quote.prices.p1, cheap.quote.deliveryFee], [10000, 1500]);
assert.equal((await build({ deliveryFee: 0 })).ok, false, "frais falsifies refuses");
assert.equal((await build({ discount: 20000 })).ok, false, "remise sans code refusee");
assert.equal((await build({ promoCode: "FAUX", discount: 5000 })).ok, false);
const promo = await build({ promoCode: "BON", discount: 1000 });
assert.deepEqual([promo.ok, promo.order.discount, promo.order.promoCode], [true, 1000, "BON"]);
assert.equal((await build({}, { qty: -1 })).ok, false);
assert.equal((await build({}, { productId: "g1", variantId: "" })).ok, false, "un cadeau ne se commande pas");
assert.equal((await build({}, { variantId: "ancien" })).order.items[0].variantId, "v1", "variante recreee retrouvee par taille et couleur");
assert.equal((await build({}, { variantId: "ancien", size: "XL" })).ok, false);
assert.equal((await build({ commune: "Inconnue" })).ok, false);
automatic = { ...none, code: "AUTO", amount: 500 };
const stale = await build();
assert.equal(stale.ok, false, "le client revoit le total avant de valider");
assert.equal((await build({ discount: stale.quote.discount.amount, promoCode: stale.quote.discount.code })).ok, true, "le total corrige est accepte au second essai");
automatic = none;

// ---------- Aucun mot de passe lu par defaut ----------
assert.match(fs.readFileSync("lib/prisma.ts", "utf8"), /omit: \{ user: \{ password: true \} \}/);
console.log("Acces et commande du site : tests OK");
