// Module serveur interne (pas une Server Action) : transforme le panier envoye par le
// navigateur en commande fiable. Le client choisit des articles et des quantites ; nom, prix,
// image, frais de livraison et remise viennent toujours de la base.
import { z } from "zod";
import prisma from "@/lib/prisma";
import { getBestAutomaticDiscount, validatePromoCode } from "@/lib/promo-engine";
import { getImageUrl } from "@/lib/utils";
import type { OrderCreationInput } from "./order-creation-service";

// z.object retire les champs inconnus : ref, type, isGift, isCustom, total... sont ignores.
const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((value) => value || undefined);
const checkoutSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  customerPhone: z.string().trim().min(8).max(30),
  customerPhone2: optionalText(30),
  customerLocation: z.string().trim().min(1).max(500),
  commune: z.string().trim().min(1).max(80),
  deliveryNote: optionalText(500),
  notes: optionalText(500),
  promoCode: optionalText(40),
  // Montants affiches au client : compares au calcul du serveur, jamais enregistres.
  deliveryFee: z.coerce.number().optional().default(0),
  discount: z.coerce.number().optional().default(0),
  items: z.array(z.object({
    productId: z.string().min(1).max(64),
    variantId: z.string().max(64).nullish(),
    size: z.string().max(60).nullish(),
    color: z.string().max(60).nullish(),
    qty: z.coerce.number().int().min(1).max(100),
    price: z.coerce.number(),
  })).min(1).max(50),
});

export type PublicCheckoutInput = {
  customerName: string;
  customerPhone: string;
  customerPhone2?: string;
  customerLocation: string;
  commune: string;
  deliveryFee?: number;
  deliveryNote?: string;
  notes?: string;
  promoCode?: string;
  discount?: number;
  items: Array<{
    productId: string;
    variantId?: string;
    name?: string;
    size?: string;
    color?: string;
    qty: number;
    price: number;
    image?: string;
  }>;
};

type Discount = Awaited<ReturnType<typeof getBestAutomaticDiscount>>;

/** Montants a jour, renvoyes quand le panier affichait un autre total. */
export type CheckoutQuote = {
  prices: Record<string, number>;
  deliveryFee: number;
  discount: Discount;
};

export type PublicCheckoutResult =
  | { ok: true; order: OrderCreationInput }
  | { ok: false; error: string; quote?: CheckoutQuote };

export async function buildPublicOrder(input: unknown): Promise<PublicCheckoutResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Informations de commande incomplètes. Vérifiez vos coordonnées et votre panier." };
  }
  const data = parsed.data;

  const [products, commune] = await Promise.all([
    prisma.product.findMany({
      where: { id: { in: [...new Set(data.items.map((item) => item.productId))] }, status: "PUBLISHED", isGift: false },
      select: {
        id: true, name: true, price: true, categoryId: true, emoji: true,
        images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
        variants: { select: { id: true, size: true, color: true, image: true } },
      },
    }),
    prisma.commune.findFirst({ where: { name: data.commune, isActive: true }, select: { name: true, deliveryFee: true } }),
  ]);
  if (!commune) return { ok: false, error: "Cette commune n'est plus desservie. Actualisez la page et choisissez-en une autre." };

  const productById = new Map(products.map((product) => [product.id, product]));
  const lines: Array<OrderCreationInput["items"][number] & { productId: string; categoryId?: string }> = [];
  for (const item of data.items) {
    const product = productById.get(item.productId);
    if (!product) return { ok: false, error: "Un article de votre panier n'est plus en vente. Retirez-le pour continuer." };
    const variant = product.variants.find((candidate) => candidate.id === item.variantId)
      ?? product.variants.find((candidate) => candidate.size === item.size && candidate.color === item.color);
    if (!variant && product.variants.length > 0) {
      return { ok: false, error: `« ${product.name.trim()} » n'existe plus dans cette taille ou cette couleur. Retirez-le puis ajoutez-le à nouveau.` };
    }
    const image = variant?.image || product.images[0]?.url;
    lines.push({
      productId: product.id,
      variantId: variant?.id,
      categoryId: product.categoryId ?? undefined,
      name: product.name,
      size: variant?.size ?? (item.size || "-"),
      color: variant?.color ?? (item.color || "-"),
      qty: item.qty,
      price: Number(product.price),
      emoji: product.emoji ?? undefined,
      image: image ? getImageUrl(image) : undefined,
    });
  }

  const cart = lines.map((line) => ({ productId: line.productId, categoryId: line.categoryId, price: line.price, qty: line.qty }));
  const quote = (discount: Discount): CheckoutQuote => ({
    prices: Object.fromEntries(products.map((product) => [product.id, Number(product.price)])),
    deliveryFee: commune.deliveryFee,
    discount,
  });

  let discount: Discount;
  if (data.promoCode) {
    const result = await validatePromoCode(data.promoCode, cart, data.customerPhone);
    if (!result.success || !result.discount) {
      return {
        ok: false,
        error: result.error || "Code promo invalide.",
        quote: quote(await getBestAutomaticDiscount(cart, data.customerPhone)),
      };
    }
    discount = result.discount;
  } else {
    discount = await getBestAutomaticDiscount(cart, data.customerPhone);
  }

  // Le client ne doit jamais commander a un montant different de celui qu'il a vu.
  const total = (subtotal: number, fee: number, reduction: number) => Math.max(0, subtotal + fee - reduction);
  const serverTotal = total(cart.reduce((sum, line) => sum + line.price * line.qty, 0), commune.deliveryFee, discount.amount);
  const shownTotal = total(data.items.reduce((sum, item) => sum + item.price * item.qty, 0), data.deliveryFee, data.discount);
  if (serverTotal !== shownTotal) {
    return { ok: false, error: "Le total a été mis à jour. Vérifiez-le puis validez à nouveau.", quote: quote(discount) };
  }

  return {
    ok: true,
    order: {
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerPhone2: data.customerPhone2,
      customerLocation: data.customerLocation,
      commune: commune.name,
      deliveryFee: commune.deliveryFee,
      deliveryNote: data.deliveryNote,
      notes: data.notes,
      promoCode: discount.code ?? undefined,
      discount: discount.amount,
      items: lines.map((line) => ({
        productId: line.productId, variantId: line.variantId, name: line.name, size: line.size, color: line.color,
        qty: line.qty, price: line.price, emoji: line.emoji, image: line.image,
      })),
      source: "public",
      status: "TO_PROCESS",
    },
  };
}
