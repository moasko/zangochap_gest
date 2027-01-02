// Actions de l'application Emballage : délègue aux actions métier de la page
// /zangochap-manager/logistics/packing (mêmes règles, mêmes droits, même historique).
import type { OrderStatus } from "@prisma/client";
import { z } from "zod";

import prisma from "@/lib/prisma";
import { getSession } from "@/modules/auth/actions";
import { getPackingOrders, getPackingProducts, isPackingRole } from "@/modules/logistics/packing/data";
import type { PackingOrder, ProductWithVariants } from "@/modules/logistics/packing/types";
import { markItemNotPacked, toggleItemPacking } from "@/modules/logistics/verification/actions";
import { getMediaFiles, uploadMediaFile } from "@/modules/media/actions";
import { MobileApiError } from "@/modules/mobile-api/errors";
import { addOrderHistoryEntry, updateOrderStatus } from "@/modules/orders/actions";
import { updateProductVariantStockLevels } from "@/modules/products/actions/actions";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
// « Tout » couvre des milliers de commandes : les plus récentes, les autres par la recherche.
const MAX_OPEN = 400;
const MAX_PACKED = 200;

export const listSchema = z
  .object({ from: day.optional(), to: day.optional(), search: z.string().trim().min(2).max(60).optional() })
  .refine(({ from, to }) => !from || !to || to >= from, { message: "Période invalide." });

export const itemSchema = z.object({ status: z.enum(["PACKED", "NOT_PACKED", "PENDING"]) });

export const orderStatusSchema = z.object({
  // CONFIRMED : annulation d'un emballage validé par erreur.
  status: z.enum(["PACKED", "PARTIAL", "UNAVAILABLE", "CONFIRMED"]),
  note: z.string().trim().max(500).optional(),
});

export const alternativeSchema = z.object({ itemId: z.string().min(1).max(60), text: z.string().trim().min(1).max(200) });

const variantStockSchema = z.object({
  id: z.string().min(1).max(60),
  // Absente : photo inchangée. null : photo retirée.
  image: z.string().trim().max(500).regex(/^(https?:\/\/|\/)/, "Adresse d'image invalide.").nullable().optional(),
  levels: z
    .array(z.object({
      // null : la variante n'a pas encore de stock par entrepôt.
      id: z.string().min(1).max(60).nullable(),
      // Quantité lue par l'app : refusée si le stock a bougé entre-temps.
      previous: z.number().int(),
      quantity: z.number().int().min(0).max(1_000_000),
      position: z.string().trim().max(60).nullable(),
    }))
    .max(30),
});

export const productStockSchema = z.object({
  lowStockThreshold: z.number().int().min(0).max(1_000_000).optional(),
  variants: z.array(variantStockSchema).max(200),
});

export const mediaUploadSchema = z.object({ dataUrl: z.string().max(4_000_000).regex(/^data:image\/(jpeg|png|webp);base64,/, "Image invalide.") });

const OPEN_STATUSES: OrderStatus[] = ["CONFIRMED", "PREPARING", "PARTIAL", "UNAVAILABLE", "REPROGRAMMED", "ALTERNATIVE"];
const DEFAULT_WAREHOUSE = "Entrepôt Principal";
// Mêmes profils que la médiathèque du back-office (modules/media/actions).
const MEDIA_ROLES = ["admin", "developer", "stock", "commercial"];

export async function requirePacker() {
  const session = await getSession();
  if (!session) throw new MobileApiError("Session expirée. Reconnectez-vous.", 401, "UNAUTHENTICATED");
  if (!isPackingRole(session.role)) throw new MobileApiError("Application réservée au service emballage.", 403, "NOT_A_PACKER");
  return session;
}

// Un seul processus Next en production : deux emballeurs ne valident pas la même commande au même
// instant (double décompte de stock, historique écrasé).
const locks = new Map<string, Promise<unknown>>();
async function exclusive<T>(orderId: string, run: () => Promise<T>): Promise<T> {
  const previous = locks.get(orderId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(run);
  locks.set(orderId, current);
  try {
    return await current;
  } finally {
    if (locks.get(orderId) === current) locks.delete(orderId);
  }
}

/** Refus métier des actions existantes, rendu lisible par l'app. */
async function business<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof MobileApiError) throw error;
    const message = error instanceof Error ? error.message : "";
    if (!message || /prisma|database|ECONN|timeout/i.test(message)) throw error;
    throw new MobileApiError(message, 422, "REJECTED");
  }
}

function toDto(order: PackingOrder, products: Map<string, ProductWithVariants>) {
  return {
    id: order.id,
    ref: order.ref,
    status: order.status,
    customerName: order.customerName,
    commune: order.commune,
    customerLocation: order.customerLocation,
    notes: order.notes,
    deliveryNote: order.deliveryNote,
    type: order.type,
    createdAt: order.createdAt,
    confirmedAt: order.confirmedAt,
    deliveryDate: order.deliveryDate,
    packedAt: order.packedAt,
    packedByName: order.packedByName,
    commercialName: order.commercialName,
    relaunchedAt: order.relaunchedAt,
    // Expédition hors Abidjan : l'emballage est refusé tant que le dépôt n'est pas confirmé.
    depositPending: order.commune?.trim().toLowerCase() === "hors abidjan" && Boolean(order.depositVerificationStatus) && order.depositVerificationStatus !== "RECEIVED",
    items: order.items.map((item) => {
      const variant = products.get(item.productId ?? "")?.variants.find((entry) => entry.size === item.size && entry.color === item.color);
      const prefix = `Alternative proposée pour "${item.name}" : `;
      return {
        id: item.id,
        productId: item.productId,
        name: item.name,
        size: item.size,
        color: item.color,
        qty: item.qty,
        image: item.image,
        notes: item.notes,
        isGift: item.isGift,
        giftApproval: item.isGift ? item.giftApprovalStatus : null,
        packingStatus: item.packingStatus,
        alternatives: (order.history ?? []).filter((entry) => entry.action.startsWith(prefix)).map((entry) => entry.action.slice(prefix.length)),
        stock: (variant?.stockLevels ?? []).map((level) => ({ id: level.id, warehouse: level.warehouse.name, position: level.position, quantity: level.quantity })),
      };
    }),
  };
}

async function describe(orders: PackingOrder[]) {
  const products = new Map((await getPackingProducts(orders)).map((product) => [product.id, product as ProductWithVariants]));
  return orders.map((order) => toDto(order, products));
}

/** Parmi ces commandes, celles qui sont à l'emballage ou emballées. */
export async function describePackingOrders(ids: string[]) {
  return describe(await getPackingOrders({}, { ids }));
}

export async function listPackingOrders({ from, to, search }: z.infer<typeof listSchema>) {
  await requirePacker();
  const [open, packed] = await Promise.all([
    getPackingOrders({ from, to }, { statuses: OPEN_STATUSES, search, take: MAX_OPEN + 1 }),
    getPackingOrders({ from, to }, { statuses: ["PACKED"], search, take: MAX_PACKED + 1 }),
  ]);
  const orders = [...open.slice(0, MAX_OPEN), ...packed.slice(0, MAX_PACKED)];
  return { orders: await describe(orders), truncated: open.length > MAX_OPEN || packed.length > MAX_PACKED };
}

/** État voulu explicite (et non une bascule) : un renvoi depuis la file hors ligne ne l'inverse pas. */
export async function setItemPacking(itemId: string, { status }: z.infer<typeof itemSchema>) {
  await requirePacker();
  const owner = await prisma.orderItem.findUnique({ where: { id: itemId }, select: { orderId: true } });
  if (!owner) throw new MobileApiError("Article introuvable.", 404, "NOT_FOUND");
  return exclusive(owner.orderId, async () => {
    const item = await prisma.orderItem.findUnique({ where: { id: itemId }, select: { packingStatus: true } });
    if (!item) throw new MobileApiError("Article introuvable.", 404, "NOT_FOUND");
    if (item.packingStatus === status) return { ok: true, replayed: true };
    await business(() => (status === "NOT_PACKED" ? markItemNotPacked(itemId) : toggleItemPacking(itemId, status === "PACKED")));
    return { ok: true, replayed: false };
  });
}

export async function setPackingStatus(orderId: string, input: z.infer<typeof orderStatusSchema>) {
  const packer = await requirePacker();
  return exclusive(orderId, () => applyPackingStatus(packer, orderId, input));
}

async function applyPackingStatus(packer: { id: string; email: string }, orderId: string, { status, note }: z.infer<typeof orderStatusSchema>) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, deletedAt: true, packedBy: true } });
  if (!order || order.deletedAt) throw new MobileApiError("Commande introuvable.", 404, "NOT_FOUND");
  if (order.status === status) {
    // Renvoi de la même action : déjà enregistrée. Un colis validé par un collègue est signalé.
    if (status === "PACKED" && order.packedBy && order.packedBy !== packer.id && order.packedBy !== packer.email) {
      throw new MobileApiError("Ce colis a déjà été emballé par une autre personne.", 409, "ALREADY_PACKED");
    }
    return { ok: true, replayed: true };
  }
  // Une commande déjà partie en livraison ou clôturée ne revient pas à l'emballage depuis l'app.
  const allowed: OrderStatus[] = status === "CONFIRMED" ? ["PACKED"] : OPEN_STATUSES;
  if (!allowed.includes(order.status)) throw new MobileApiError("Cette commande n'est plus à l'emballage. Actualisez la liste.", 409, "NOT_IN_PACKING");
  const result = await business(() => updateOrderStatus(orderId, status, note || undefined));
  if (!result.success) throw new MobileApiError(result.error, 422, result.code);
  return { ok: true, replayed: false };
}

export async function proposeAlternative(orderId: string, input: z.infer<typeof alternativeSchema>) {
  await requirePacker();
  return exclusive(orderId, async () => {
    const item = await prisma.orderItem.findFirst({ where: { id: input.itemId, orderId, order: { deletedAt: null } }, select: { name: true, order: { select: { history: true } } } });
    if (!item) throw new MobileApiError("Article introuvable.", 404, "NOT_FOUND");
    const action = `Alternative proposée pour "${item.name}" : ${input.text}`;
    // Renvoi après une coupure : la même proposition n'est pas ajoutée deux fois de suite.
    const history = Array.isArray(item.order.history) ? item.order.history : [];
    const last = history.at(-1) as { action?: unknown } | undefined;
    if (last?.action === action) return { ok: true, replayed: true };
    await business(() => addOrderHistoryEntry(orderId, action));
    return { ok: true, replayed: false };
  });
}

/** Toutes les variantes d'un produit, avec leur stock par entrepôt (éditeur « Gestion du stock »). */
export async function getProductStock(productId: string) {
  const packer = await requirePacker();
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true, name: true, lowStockThreshold: true,
      images: { select: { url: true }, take: 1 },
      variants: { orderBy: { size: "asc" }, include: { stockLevels: { include: { warehouse: { select: { name: true } } } } } },
    },
  });
  if (!product) throw new MobileApiError("Produit introuvable.", 404, "NOT_FOUND");
  return {
    id: product.id,
    name: product.name,
    image: product.images[0]?.url ?? null,
    lowStockThreshold: product.lowStockThreshold,
    canUseMedia: MEDIA_ROLES.includes(packer.role.toLowerCase()),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      size: variant.size,
      color: variant.color,
      image: variant.image,
      levels: variant.stockLevels.length
        ? variant.stockLevels.map((level) => ({ id: level.id, warehouse: level.warehouse.name, position: level.position, quantity: level.quantity }))
        : [{ id: null, warehouse: DEFAULT_WAREHOUSE, position: variant.location, quantity: variant.stock }],
    })),
  };
}

/** Enregistre les variantes transmises ; les autres variantes du produit ne changent pas. */
export async function updateProductStock(productId: string, input: z.infer<typeof productStockSchema>) {
  await requirePacker();
  const variants = await prisma.productVariant.findMany({ where: { productId, id: { in: input.variants.map((variant) => variant.id) } }, include: { stockLevels: true } });
  const changed = () => new MobileApiError("Le stock a changé entre-temps. Actualisez puis vérifiez les quantités.", 409, "STOCK_CHANGED");
  const payload = input.variants.map((change) => {
    const variant = variants.find((entry) => entry.id === change.id);
    if (!variant) throw new MobileApiError("Cette variante n'existe plus. Actualisez.", 404, "NOT_FOUND");
    const byId = new Map(change.levels.map((level) => [level.id, level]));
    for (const level of change.levels) {
      const current = level.id ? variant.stockLevels.find((entry) => entry.id === level.id)?.quantity : variant.stockLevels.length ? undefined : variant.stock;
      if (current !== level.previous) throw changed();
    }
    const first = byId.get(null);
    return {
      id: variant.id,
      size: variant.size,
      color: variant.color,
      image: change.image === undefined ? variant.image : change.image,
      // Tous les entrepôts sont transmis : le total de la variante est recalculé à partir de cette liste.
      stockLevels: variant.stockLevels.length
        ? variant.stockLevels.map((level) => {
            const next = byId.get(level.id);
            return { id: level.id, warehouseId: level.warehouseId, quantity: next?.quantity ?? level.quantity, position: (next ? next.position : level.position) ?? "" };
          })
        : [{ warehouseName: DEFAULT_WAREHOUSE, quantity: first?.quantity ?? variant.stock, position: (first ? first.position : variant.location) ?? "" }],
    };
  });
  await business(() => updateProductVariantStockLevels(productId, { lowStockThreshold: input.lowStockThreshold, variants: payload }));
  return { ok: true };
}

/** Galerie du back-office (droits vérifiés par l'action existante). */
export async function listMedia(search: string) {
  await requirePacker();
  const files = await business(() => getMediaFiles());
  const query = search.trim().toLowerCase();
  const found = query ? files.filter((file) => file.name.toLowerCase().includes(query)) : files;
  return { total: found.length, files: found.slice(0, 60).map(({ name, url }) => ({ name, url })) };
}

export async function uploadMedia({ dataUrl }: z.infer<typeof mediaUploadSchema>) {
  await requirePacker();
  const result = await business(() => uploadMediaFile(dataUrl, "variante.jpg"));
  if (!result.success || !result.url) throw new MobileApiError("L'image n'a pas pu être envoyée. Réessayez.", 502, "UPLOAD_FAILED");
  return { url: result.url };
}
