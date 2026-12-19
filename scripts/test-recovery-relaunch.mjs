// Relance d'une commande récupérée : base et effets externes simulés, aucune donnée réelle ni réseau.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
class KnownError extends Error { constructor(code) { super(code); this.code = code; } }
const Prisma = { PrismaClientKnownRequestError: KnownError };

let session, store, calls, failStock, beforeClaim;
const base = {
  id: "o1", ref: "CD00001", status: "RETURNED", type: "Standard", deletedAt: null, settlementId: null, stockDecremented: false,
  commercialId: "autre", commercialName: "Autre", customerName: "Client test", notes: "note", total: 5000, deliveryFee: 1000, discount: 500,
  depositVerificationStatus: "RECEIVED", createdAt: new Date("2026-09-01T00:00:00Z"), updatedAt: new Date("2026-09-10T00:00:00Z"),
  confirmedAt: new Date("2026-09-01T00:00:00Z"), deliverymanId: "r1", deliverymanName: "Livreur", returnReason: "absent", amountReceived: null,
  packedBy: "p1", packedByName: "Emballeur", packedAt: new Date(), isLabeled: true, lastDeliveryAttemptRiderId: "r1", recovery: null,
  history: [
    { at: "2026-09-02T00:00:00Z", action: "X a COLLECTION_STATUS:collected collecte [ITEM_ID:i1] : Robe" },
    { at: "2026-09-03T00:00:00Z", action: 'Alternative proposée pour "Robe" : bleue' },
    { at: "2026-09-10T00:00:00Z", action: "Statut : Retournée" },
  ],
  items: [{ id: "i1", name: "Robe", qty: 2, price: 2500, productId: "p", variantId: "v", isCustom: false, isGift: false, isDelivered: true, packingStatus: "PACKED", isVerified: true, verifiedAt: new Date() }],
};
function reset(patch = {}) {
  store = { orders: [structuredClone({ ...base, ...patch })] };
  session = { id: "c1", name: "Commercial", email: "c1@example.test", role: "commercial" };
  calls = { stock: [], automations: [], assign: [] }; failStock = false; beforeClaim = null;
}
const find = (id) => store.orders.find((order) => order.id === id);
const db = {
  order: {
    findUnique: async ({ where }) => structuredClone(find(where.id) || null),
    findFirst: async ({ where }) => store.orders.find((o) => where.ref.in.includes(o.ref) && !o.deletedAt && !where.status.notIn.includes(o.status)) || null,
    update: async ({ where, data }) => Object.assign(find(where.id), structuredClone(data), { updatedAt: new Date() }),
    updateMany: async ({ where, data }) => {
      beforeClaim?.();
      const o = find(where.id);
      const ok = o && o.status === where.status && o.settlementId === where.settlementId && o.deletedAt === where.deletedAt && +o.updatedAt === +where.updatedAt;
      if (ok) Object.assign(o, structuredClone(data), { updatedAt: new Date() });
      return { count: ok ? 1 : 0 };
    },
  },
  orderItem: { updateMany: async ({ where, data }) => { for (const item of find(where.orderId).items) Object.assign(item, data); } },
  orderRecovery: {
    create: async ({ data }) => { const o = find(data.orderId); if (o.recovery) throw new KnownError("P2002"); o.recovery = { ...data, updatedAt: new Date() }; },
    update: async ({ where, data }) => { const o = find(where.orderId); if (!o.recovery) throw new KnownError("P2025"); Object.assign(o.recovery, data); },
    delete: async ({ where }) => { find(where.orderId).recovery = null; },
  },
  user: {
    findUnique: async () => ({ id: "c1", name: "Commercial", role: "COMMERCIAL" }),
    findMany: async () => [{ id: "c1", name: "Commercial" }],
  },
  $transaction: async (fn) => { const before = structuredClone(store); try { return await fn(db); } catch (error) { store = before; throw error; } },
};
function load(path, extra = {}) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const scope = { exports: {}, Date, Error, console, require: (name) => (name in extra ? extra[name] : require(name)) };
  vm.runInNewContext(code, scope, { filename: path });
  return scope.exports;
}
const recovery = load("modules/orders/recovery.ts");
const helpers = load("modules/logistics/collection/helpers.ts", { "@/modules/orders/recovery": recovery });
const actions = load("modules/orders/actions/recovery-actions.ts", {
  "@/lib/prisma": { __esModule: true, default: db },
  "@prisma/client": { Prisma },
  "@/modules/auth/actions": { getSession: async () => session },
  "next/cache": { revalidatePath() {} },
  "@/modules/automations/engine": { triggerAutomations: async (event) => { calls.automations.push(event); } },
  "@/lib/constants": { STATUS_LABELS: { RETURNED: "Retournée", REPRO_DISPO: "Repro-dispo", UNAVAILABLE: "Indisponible" } },
  "../recovery": recovery,
  "../types/reprogramming": load("modules/orders/types/reprogramming.ts"),
  "./auto-assign-on-confirm": { autoAssignAtConfirmation: async (id) => { calls.assign.push(id); return { assigned: false }; } },
  "./stock": { restoreStockForOrder: async (order) => { if (failStock) throw new Error("stock"); calls.stock.push(order.items.map((i) => i.qty)); } },
});
const input = { commercialId: "c1", interventionDate: "2026-09-12", note: "rappelé" };
const relaunch = { ...input, deliveryDate: "2099-01-05" };
const save = (data) => actions.saveOrderRecovery("o1", data);

// Relance d'une commande retournée : même référence, contenu gardé, circuit remis à zéro.
reset();
assert.equal((await actions.getOrderRecovery("o1")).plan.mode, "relaunch");
assert.equal((await save(relaunch)).relaunched, true);
let o = find("o1");
assert.equal(store.orders.length, 1);
assert.equal(o.status, "CONFIRMED");
for (const key of ["ref", "type", "commercialId", "commercialName", "customerName", "notes", "total", "deliveryFee", "discount", "depositVerificationStatus", "lastDeliveryAttemptRiderId"]) assert.equal(o[key], base[key], key);
assert.equal(+o.createdAt, +base.createdAt);
for (const key of ["deliverymanId", "deliverymanName", "returnReason", "packedBy", "packedByName", "packedAt", "labeledAt", "deliveredAt", "amountReceived"]) assert.equal(o[key], null, key);
assert.equal(o.isLabeled, false);
assert.ok(o.confirmedAt > base.confirmedAt);
assert.equal(o.deliveryDate.getFullYear(), 2099);
assert.deepEqual([o.items[0].packingStatus, o.items[0].isVerified, o.items[0].verifiedAt, o.items[0].qty, o.items[0].price], ["PENDING", false, null, 2, 2500]);
assert.equal(o.recovery.fromStatus, "RETURNED");
assert.equal(calls.stock.length, 0, "Stock déjà rendu au retour : pas de double entrée");
assert.equal(calls.automations[0].toStatus, "CONFIRMED");
assert.deepEqual(calls.assign, ["o1"]);
assert.deepEqual(o.history.slice(0, 3), base.history, "Historique conservé");
assert.equal(o.history.length, 5);

// La collecte et l'emballage ne reprennent pas le passage précédent.
assert.equal(recovery.currentCycleHistory(o.history).length, 0);
assert.ok(recovery.relaunchedAt(o.history));
assert.equal(helpers.hasAlternativeProposalForItem(base, base.items[0]), true);
assert.equal(helpers.hasAlternativeProposalForItem(o, o.items[0]), false);
assert.equal(recovery.currentCycleHistory(base.history).length, 3, "Jamais relancée : tout l'historique");
assert.equal(recovery.relaunchedAt(base.history), null);
assert.equal(recovery.relaunchedAt(null), null);

// Repro-dispo : stock rendu une seule fois, type d'origine remis.
reset({ status: "REPRO_DISPO", type: "Repro-dispo", stockDecremented: true, ref: "ECHANGECD00001" });
assert.equal((await save(relaunch)).success, true);
assert.deepEqual(calls.stock, [[2]]);
assert.equal(find("o1").stockDecremented, false);
assert.equal(find("o1").type, "Echange");
assert.equal((await save(relaunch)).success, false, "Le call center ne peut pas la ressaisir");
assert.equal(calls.stock.length, 1);

for (const status of ["REPROGRAMMED", "UNAVAILABLE"]) { reset({ status }); assert.equal((await save(relaunch)).relaunched, true, status); }

// Déjà dans le circuit, en livraison ou livrée : simple note.
for (const status of ["PENDING", "CONFIRMED", "PREPARING", "PARTIAL", "ALTERNATIVE", "PACKED", "ON_DELIVERY", "DELIVERED", "PARTIALLY_DELIVERED"]) {
  reset({ status, stockDecremented: true });
  const result = await save(input);
  assert.deepEqual([result.success, result.relaunched], [true, false], status);
  o = find("o1");
  assert.equal(o.status, status);
  assert.equal(o.deliverymanId, "r1");
  assert.equal(o.history.length, 4);
  assert.equal(calls.stock.length + calls.automations.length + calls.assign.length, 0);
}

// Refus : rien ne change.
async function refused(patch, data, pattern, prepare) {
  reset(patch); prepare?.();
  const before = JSON.stringify(store);
  const result = await save(data);
  assert.equal(result.success, false);
  assert.match(result.error, pattern);
  assert.equal(JSON.stringify(store), before);
  assert.equal(calls.automations.length + calls.assign.length, 0);
}
const reproEntry = { at: "2026-09-11T00:00:00Z", action: "Nouvelle commande reprogrammée créée : REPROCD00001" };
const addRepro = (status) => () => store.orders.push({ ...structuredClone(base), id: "o2", ref: "REPROCD00001", status });
await refused({ history: [...base.history, reproEntry] }, relaunch, /REPROCD00001/, addRepro("CONFIRMED"));
await refused({ history: [...base.history, reproEntry] }, relaunch, /REPROCD00001/, addRepro("DELIVERED"));
await refused({ settlementId: "s1" }, relaunch, /règlement/);
await refused({ items: [{ ...base.items[0], isDelivered: false }] }, relaunch, /déjà été livrée/);
await refused({}, input, /nouvelle date/);
await refused({}, { ...input, deliveryDate: "2020-01-01" }, /passé/);
await refused({}, { ...input, deliveryDate: "2099-02-31" }, /invalide/);
await refused({ status: "CONFIRMED" }, relaunch, /changé de statut/);
await refused({ status: "CANCELLED" }, relaunch, /annulée/);
await refused({}, relaunch, /livreur|commerciaux/, () => { session.role = "livreur"; });

// REPRO annulée : la relance redevient possible.
reset({ history: [...base.history, reproEntry] }); addRepro("CANCELLED")();
assert.equal((await save(relaunch)).relaunched, true);

// Modifiée entre la lecture et l'écriture, ou stock en échec : tout est annulé.
reset();
beforeClaim = () => { find("o1").updatedAt = new Date(); };
const raced = await save(relaunch);
assert.match(raced.error, /modifiée par quelqu'un/);
assert.equal(find("o1").status, "RETURNED");
assert.equal(find("o1").recovery, null);
reset({ status: "REPRO_DISPO", stockDecremented: true }); failStock = true;
await assert.rejects(() => save(relaunch), /stock/);
assert.deepEqual([find("o1").status, find("o1").recovery, find("o1").items[0].packingStatus, find("o1").stockDecremented], ["REPRO_DISPO", null, "PACKED", true]);

// Admin : corriger ne relance pas ; retirer garde le statut ; nouvelle récupération après un second retour.
reset(); session.role = "admin";
await save(relaunch);
const edited = await save({ ...input, note: "corrigé" });
assert.deepEqual([edited.success, edited.relaunched, calls.assign.length], [true, false, 1]);
find("o1").status = "RETURNED";
assert.equal((await save({ ...input, note: "encore" })).relaunched, false);
assert.equal(find("o1").status, "RETURNED");
assert.equal((await actions.clearOrderRecovery("o1")).success, true);
assert.equal(find("o1").status, "RETURNED");
assert.equal((await save(relaunch)).relaunched, true);
assert.equal(find("o1").ref, "CD00001");

console.log("Relance après récupération : OK");
