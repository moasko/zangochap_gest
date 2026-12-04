// T-032 : règle unique « ce produit est-il commandable ? ».
// Module serveur interne (pas une Server Action) : utilisé par la boutique web,
// l'API mobile, le back-office et la création de commande.
//
// Le stock n'est décrémenté qu'à l'emballage (decrementStockForOrder). Le stock
// DISPONIBLE retire donc les quantités des commandes encore actives qui ne l'ont
// pas encore été (stockDecremented = false).
//
// Seul le mode BLOCKING est concerné : MANAGED et ALWAYS_AVAILABLE gardent le
// comportement historique (rupture commandable, collecte avant l'emballage).
import prisma from "@/lib/prisma";
import type { OrderStatus, Prisma } from "@prisma/client";

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Statuts qui ne réservent plus de stock même si l'emballage n'a pas eu lieu :
 * commande terminée, annulée, retournée (stock déjà restauré) ou produit déclaré
 * indisponible.
 */
export const NON_RESERVING_STATUSES: OrderStatus[] = [
  "CANCELLED",
  "DELIVERED",
  "PARTIALLY_DELIVERED",
  "RETURNED",
  "EXCHANGED",
  "UNAVAILABLE",
];

export class ProductUnavailableError extends Error {
  readonly code = "PRODUCT_UNAVAILABLE";
  constructor(message: string, readonly productId: string) {
    super(message);
    this.name = "ProductUnavailableError";
  }
}

export type ProductAvailability = {
  productId: string;
  blocking: boolean;
  /** Stock disponible du produit (stock physique − réservations), jamais négatif. */
  available: number;
  /** Stock disponible par variante. */
  variants: Map<string, number>;
};

function clean(value: number | null | undefined) {
  return Math.max(0, Math.trunc(Number(value) || 0));
}

/** Quantités réservées par les commandes actives non encore emballées. */
async function getReservations(db: Db, productIds: string[], excludeOrderId?: string) {
  const byProduct = new Map<string, number>();
  const byVariant = new Map<string, number>();
  if (productIds.length === 0) return { byProduct, byVariant };

  const rows = await db.orderItem.groupBy({
    by: ["productId", "variantId"],
    where: {
      productId: { in: productIds },
      isCustom: false,
      // Les cadeaux ne décrémentent pas le stock à l'emballage : ils ne réservent rien.
      isGift: false,
      order: {
        ...(excludeOrderId ? { id: { not: excludeOrderId } } : {}),
        deletedAt: null,
        stockDecremented: false,
        status: { notIn: NON_RESERVING_STATUSES },
      },
    },
    _sum: { qty: true },
  });

  for (const row of rows) {
    if (!row.productId) continue;
    const qty = clean(row._sum.qty);
    byProduct.set(row.productId, (byProduct.get(row.productId) ?? 0) + qty);
    if (row.variantId) byVariant.set(row.variantId, (byVariant.get(row.variantId) ?? 0) + qty);
  }
  return { byProduct, byVariant };
}

/** Disponibilité des produits demandés (tous modes ; `blocking` indique s'il faut l'appliquer). */
export async function getProductAvailability(
  productIds: string[],
  db: Db = prisma,
  options: { excludeOrderId?: string } = {},
) {
  const ids = [...new Set(productIds.filter(Boolean))];
  const result = new Map<string, ProductAvailability>();
  if (ids.length === 0) return result;

  const products = await db.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, stock: true, stockMode: true, variants: { select: { id: true, stock: true } } },
  });
  const reservations = await getReservations(
    db,
    products.filter((p) => p.stockMode === "BLOCKING").map((p) => p.id),
    options.excludeOrderId,
  );

  for (const product of products) {
    const blocking = product.stockMode === "BLOCKING";
    const variants = new Map<string, number>();
    for (const variant of product.variants) {
      const reserved = blocking ? reservations.byVariant.get(variant.id) ?? 0 : 0;
      variants.set(variant.id, clean(clean(variant.stock) - reserved));
    }
    const physical = product.variants.length > 0
      ? product.variants.reduce((sum, v) => sum + clean(v.stock), 0)
      : clean(product.stock);
    const reserved = blocking ? reservations.byProduct.get(product.id) ?? 0 : 0;
    result.set(product.id, { productId: product.id, blocking, available: clean(physical - reserved), variants });
  }
  return result;
}

/**
 * Produits en mode BLOCKING dont le stock disponible est épuisé : à masquer
 * partout (boutique, app, création de commande).
 */
export async function getBlockedProductIds(db: Db = prisma): Promise<string[]> {
  const blocking = await db.product.findMany({ where: { stockMode: "BLOCKING" }, select: { id: true } });
  if (blocking.length === 0) return [];
  const availability = await getProductAvailability(blocking.map((p) => p.id), db);
  return [...availability.values()].filter((a) => a.blocking && a.available <= 0).map((a) => a.productId);
}

/** Filtre Prisma qui exclut les produits bloqués (à combiner avec un `where` produit). */
export async function excludeBlockedProductsWhere(db: Db = prisma): Promise<Prisma.ProductWhereInput> {
  const blockedIds = await getBlockedProductIds(db);
  return blockedIds.length > 0 ? { id: { notIn: blockedIds } } : {};
}

type OrderLine = {
  productId?: string | null;
  variantId?: string | null;
  name: string;
  qty: number;
  isCustom?: boolean;
  isGift?: boolean;
};

/**
 * Contrôle final à la création de commande, DANS la transaction :
 * verrouille les produits bloquants concernés (deux commandes du dernier article
 * passent l'une après l'autre), puis refuse toute ligne qui dépasse le stock disponible.
 * Sans effet pour les produits MANAGED et ALWAYS_AVAILABLE.
 */
export async function assertOrderLinesAvailable(
  tx: Prisma.TransactionClient,
  lines: OrderLine[],
  /** Modification d'une commande : ses propres lignes ne comptent pas comme réservation. */
  options: { excludeOrderId?: string } = {},
) {
  const relevant = lines.filter((line) => line.productId && !line.isCustom && !line.isGift && clean(line.qty) > 0);
  if (relevant.length === 0) return;

  const productIds = [...new Set(relevant.map((line) => line.productId as string))];
  const blocking = await tx.product.findMany({
    where: { id: { in: productIds }, stockMode: "BLOCKING" },
    select: { id: true },
  });
  if (blocking.length === 0) return;

  // Verrou de ligne, dans un ordre stable pour éviter les interblocages.
  const blockingIds = blocking.map((p) => p.id).sort();
  for (const id of blockingIds) {
    await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${id} FOR UPDATE`;
  }

  // Lu après le verrou : voit les commandes validées par une transaction concurrente.
  const availability = await getProductAvailability(blockingIds, tx, options);

  const requestedByProduct = new Map<string, number>();
  const requestedByVariant = new Map<string, { qty: number; name: string; productId: string }>();
  for (const line of relevant) {
    const productId = line.productId as string;
    if (!availability.get(productId)?.blocking) continue;
    requestedByProduct.set(productId, (requestedByProduct.get(productId) ?? 0) + clean(line.qty));
    if (line.variantId) {
      const current = requestedByVariant.get(line.variantId);
      requestedByVariant.set(line.variantId, { qty: (current?.qty ?? 0) + clean(line.qty), name: line.name, productId });
    }
  }

  for (const [variantId, request] of requestedByVariant) {
    const available = availability.get(request.productId)?.variants.get(variantId) ?? 0;
    if (request.qty > available) {
      throw new ProductUnavailableError(unavailableMessage(request.name, available), request.productId);
    }
  }
  for (const [productId, qty] of requestedByProduct) {
    const available = availability.get(productId)?.available ?? 0;
    if (qty > available) {
      const name = relevant.find((line) => line.productId === productId)?.name ?? "Ce produit";
      throw new ProductUnavailableError(unavailableMessage(name, available), productId);
    }
  }
}

function unavailableMessage(name: string, available: number) {
  return available > 0
    ? `Stock épuisé pour « ${name.trim()} » : il n'en reste que ${available}. Réduisez la quantité.`
    : `« ${name.trim()} » n'est plus disponible : stock épuisé.`;
}

type AnnotatableProduct = {
  id: string;
  stock?: number | null;
  stockMode?: string | null;
  variants?: Array<{ id: string; stock?: number | null }>;
};

/**
 * Pour les écrans de saisie de commande : remplace le stock des produits en
 * « Stock bloquant » par le stock disponible et ajoute `soldOut` (produit et
 * variantes) pour griser ce qui ne peut plus être commandé.
 */
export async function annotateBlockingStock<T extends AnnotatableProduct>(products: T[], db: Db = prisma) {
  const blockingIds = products.filter((p) => p.stockMode === "BLOCKING").map((p) => p.id);
  if (blockingIds.length === 0) return products;
  const availability = await getProductAvailability(blockingIds, db);
  return products.map((product) => {
    const status = availability.get(product.id);
    if (!status?.blocking) return product;
    return {
      ...product,
      stock: status.available,
      stockBlocking: true,
      soldOut: status.available <= 0,
      variants: product.variants?.map((variant) => {
        const available = status.variants.get(variant.id) ?? 0;
        return { ...variant, stock: available, soldOut: available <= 0 };
      }),
    };
  });
}
