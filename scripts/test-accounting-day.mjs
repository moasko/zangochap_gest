// Isolated test: which accounting day a validated delivery belongs to. No database, no network.
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const compiled = { exports: {} };
const source = fs.readFileSync(new URL("../modules/accounting/delivery-day.ts", import.meta.url), "utf8");
new Function("module", "exports", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(compiled, compiled.exports);
const { deliveriesOfAccountingDay } = compiled.exports;

const matches = (order, where) => Object.entries(where).every(([key, value]) => {
  if (key === "AND") return value.every(part => matches(order, part));
  if (key === "OR") return value.some(part => matches(order, part));
  if (value === null) return order[key] === null;
  if (order[key] === null) return false;
  return (value.gte === undefined || order[key] >= value.gte) && (value.lt === undefined || order[key] < value.lt);
});
const at = (month, day, hour = 0) => new Date(2026, month - 1, day, hour);
const order = (planned, delivered) => ({
  deliveryDate: planned, deliveredAt: delivered?.toISOString() ?? null, lastDeliveryAttemptAt: null, updatedAt: at(12, 31, 12),
});
// Sessions existantes : tous les jours sauf le dimanche.
const daysOf = target => {
  const found = [];
  for (let day = at(12, 14); day < new Date(2027, 0, 12); day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
    if (day.getDay() !== 0 && matches(target, deliveriesOfAccountingDay(day))) found.push(`${day.getMonth() + 1}-${day.getDate()}`);
  }
  return found;
};

assert.deepEqual(daysOf(order(at(12, 28), at(12, 30, 15))), ["12-30"], "retard : jour reel");
assert.deepEqual(daysOf(order(at(12, 30), at(12, 29, 9))), ["12-29"], "avance : jour reel");
assert.deepEqual(daysOf(order(at(12, 29), at(12, 29, 23))), ["12-29"], "le jour meme");
assert.deepEqual(daysOf(order(at(12, 26), at(12, 28, 0))), ["12-28"], "premier instant de la bascule");
assert.deepEqual(daysOf(order(at(12, 23), at(12, 26, 10))), ["12-23"], "avant la bascule : jour prevu conserve");
assert.deepEqual(daysOf(order(at(12, 29), at(12, 26, 10))), ["12-29"], "validee avant, prevue apres : une seule fois");
assert.deepEqual(daysOf(order(at(12, 31), new Date(2027, 0, 3, 11))), ["1-4"], "dimanche : compte le lundi");
assert.deepEqual(daysOf(order(at(12, 22), null)), ["12-22"], "ancienne commande sans date reelle");
assert.deepEqual(daysOf({ ...order(null, null), lastDeliveryAttemptAt: at(12, 18, 10) }), ["12-18"], "derniere tentative");

// Aucune livraison perdue ni comptee deux fois, quelles que soient les deux dates.
for (let planned = 14; planned <= 31; planned++) {
  if (at(12, planned).getDay() === 0) continue;
  for (let hour = 14 * 24; hour < 38 * 24; hour += 5) {
    const delivered = new Date(2026, 11, 0, hour);
    assert.equal(daysOf(order(at(12, planned), delivered)).length, 1, `prevue ${planned}, validee ${delivered.toISOString()}`);
  }
}
console.log("OK - jour comptable des livraisons");
