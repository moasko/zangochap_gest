"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/constants";
import { Product } from "@/lib/types";
import { useCart } from "@/lib/CartContext";
import { ShoppingBag, Check } from "lucide-react";
import { getImageUrl } from "@/lib/utils";
import PublicVariantModal from "./PublicVariantModal";
import { useRouter } from "next/navigation";

export default function ProductCard({ p }: { p: Product }) {
  const { addToCart } = useCart();
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const [modalType, setModalType] = useState<"cart" | "buy" | null>(null);

  const productHref = `/product/${p.slug || p.id}`;
  const discount = p.oldPrice ? Math.round((1 - Number(p.price) / Number(p.oldPrice)) * 100) : 0;
  // Produit sans choix a faire (une seule variante) : on evite le modal et on
  // agit directement, exactement comme un vrai "ajout rapide".
  const soleVariant = p.variants?.length === 1 ? p.variants[0] : null;

  const doAddToCart = (variant: any, qty: number) => {
    addToCart({
      productId: p.id,
      variantId: variant.id,
      name: p.name,
      price: Number(p.price),
      qty,
      size: variant.size,
      color: variant.color,
      image: getImageUrl(variant.image || p.images?.[0]?.url),
    });
    setModalType(null);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = (variant: any, qty: number) => {
    sessionStorage.setItem("zangochap_buy_now", JSON.stringify({
      productId: p.id,
      variantId: variant.id,
      name: p.name,
      price: Number(p.price),
      qty,
      size: variant.size,
      color: variant.color,
      image: getImageUrl(variant.image || p.images?.[0]?.url),
    }));
    setModalType(null);
    router.push("/cart?buyNow=1");
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (soleVariant) doAddToCart(soleVariant, 1);
    else setModalType("cart");
  };

  const handleBuyClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (soleVariant) handleBuyNow(soleVariant, 1);
    else setModalType("buy");
  };

  return (
    <article className="group block relative no-underline text-inherit">
      <Link href={productHref} aria-label={p.name} className="block relative aspect-[3.5/4.5] bg-[#F7F6F3] overflow-hidden mb-4 rounded-sm">
        {p.images?.[0] ? (
          <img
            src={getImageUrl(p.images[0].url)}
            alt={p.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl font-extralight text-[#D5D0C8]">Z</div>
        )}

        {discount > 0 && (
          <div className="absolute top-3 left-3 bg-[#D4541C] text-white px-2 py-1 text-[10px] font-extrabold rounded-sm">
            -{discount}%
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 bg-white/90 text-[#1A1614] py-3 text-center text-[10px] font-extrabold tracking-widest translate-y-full transition-transform duration-300 group-hover:translate-y-0">
          VOIR LES DÉTAILS
        </div>
      </Link>

      <div className="px-1">
        <span className="text-[9px] font-bold text-[#D4541C] uppercase tracking-widest mb-1.5 block truncate">
          {p.category?.name || 'Mode'}
        </span>
        <h3 className="text-sm font-normal text-[#333] mb-1.5 leading-snug line-clamp-2 min-h-[2.5em]">
          <Link href={productHref} className="no-underline text-inherit hover:text-[#D4541C] transition-colors">
            {p.name}
          </Link>
        </h3>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-bold text-[#1A1614]">{formatPrice(Number(p.price))}</span>
          {p.oldPrice && (
            <span className="text-xs text-[#999] line-through">{formatPrice(Number(p.oldPrice))}</span>
          )}
        </div>
        {/* Achat rapide : panier (icone) + acheter, sur une seule ligne meme sur petit ecran */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={!p.variants?.length}
            aria-label={added ? "Ajouté au panier" : `Ajouter ${p.name} au panier`}
            title="Ajouter au panier"
            className={`flex h-10 w-11 shrink-0 items-center justify-center border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${added ? "border-[#2D8A4E] bg-[#2D8A4E] text-white" : "border-[#1A1614] bg-white text-[#1A1614] hover:bg-[#1A1614] hover:text-white"}`}
          >
            {added ? <Check size={16} /> : <ShoppingBag size={16} />}
          </button>
          <button
            type="button"
            onClick={handleBuyClick}
            disabled={!p.variants?.length}
            className="h-10 flex-1 bg-[#D4541C] px-2 text-[11px] font-bold tracking-[0.1em] text-white uppercase transition-colors hover:bg-[#B33D0E] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {p.variants?.length ? "Acheter" : "Indisponible"}
          </button>
        </div>
      </div>
      <PublicVariantModal
        product={modalType ? p : null}
        onClose={() => setModalType(null)}
        onConfirm={modalType === "buy" ? handleBuyNow : doAddToCart}
        title={modalType === "buy" ? "Acheter ce produit" : "Choisir la variante"}
        actionLabel={modalType === "buy" ? "Acheter" : "Valider le panier"}
      />
    </article>
  );
}
