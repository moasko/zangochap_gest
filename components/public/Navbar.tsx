"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShoppingBag, Search, Menu, X, Phone, Smartphone, ChevronRight } from "lucide-react";
import { useCart } from "@/lib/CartContext";
import { useRouter } from "next/navigation";

export default function Navbar() {
  const router = useRouter();
  const { cart } = useCart();
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [announcement, setAnnouncement] = useState<string>("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });

    // Fetch dynamic announcement from DB
    fetch("/api/public/cms")
      .then((res) => res.json())
      .then((data) => {
        if (data?.content?.announcement) {
          setAnnouncement(data.content.announcement);
        }
      })
      .catch((err) => console.error("Error fetching CMS announcement:", err));

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Menu ou recherche ouverts : Echap ferme ; le menu bloque le defilement de la page.
  useEffect(() => {
    if (!mobileOpen && !searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMobileOpen(false);
      setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    if (mobileOpen) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen, searchOpen]);

  return (
    <>
      {/* ANNOUNCEMENT BAR */}
      {announcement && (
        <div className="bg-[#1A1614] text-white text-center py-2.5 px-4 text-[11px] font-medium tracking-[0.12em] uppercase md:text-[11px] text-[9px]">
          <span>{announcement}</span>
        </div>
      )}

      <nav className={`sticky top-0 z-[1000] bg-white/96 backdrop-blur-[24px] border-b border-black/5 transition-all duration-400 ${scrolled ? "shadow-[0_1px_20px_rgba(0,0,0,0.06)]" : ""}`}>
        <div className="max-w-[1440px] mx-auto h-[64px] md:h-[80px] grid grid-cols-[1fr_auto_1fr] items-center px-4 md:px-8 w-full">
          {/* LEFT: Mobile menu + Search */}
          <div className="flex items-center gap-2">
            <button type="button" className="md:hidden w-11 h-11 flex items-center justify-center text-[#1A1614] rounded-full hover:bg-black/5" onClick={() => { setSearchOpen(false); setMobileOpen(true); }} aria-label="Ouvrir le menu" aria-expanded={mobileOpen}>
              <Menu size={22} />
            </button>
            <button type="button" className={`w-11 h-11 flex items-center justify-center rounded-full hover:bg-black/5 ${searchOpen ? "bg-black/5 text-[#D4541C]" : "text-[#1A1614]"}`} onClick={() => setSearchOpen(!searchOpen)} aria-label={searchOpen ? "Fermer la recherche" : "Rechercher"} aria-expanded={searchOpen}>
              <Search size={20} />
            </button>
            <div className="hidden md:flex items-center gap-8 ml-4">
              <Link href="/shop" className="text-[#555] text-[12px] font-medium uppercase tracking-widest transition-colors hover:text-[#1A1614] relative group">
                Boutique
                <span className="absolute -bottom-1 left-0 w-0 h-px bg-[#1A1614] transition-all duration-300 group-hover:w-full"></span>
              </Link>
              <Link href="/#news" className="text-[#555] text-[12px] font-medium uppercase tracking-widest transition-colors hover:text-[#1A1614] relative group">
                Nouveautés
                <span className="absolute -bottom-1 left-0 w-0 h-px bg-[#1A1614] transition-all duration-300 group-hover:w-full"></span>
              </Link>
              <Link href="/#featured" className="text-[#555] text-[12px] font-medium uppercase tracking-widest transition-colors hover:text-[#1A1614] relative group">
                Sélection
                <span className="absolute -bottom-1 left-0 w-0 h-px bg-[#1A1614] transition-all duration-300 group-hover:w-full"></span>
              </Link>
              <Link href="/downloads" className="text-[#555] text-[12px] font-medium uppercase tracking-widest transition-colors hover:text-[#1A1614] relative group">
                App
                <span className="absolute -bottom-1 left-0 w-0 h-px bg-[#1A1614] transition-all duration-300 group-hover:w-full"></span>
              </Link>
            </div>
          </div>

          {/* CENTER: Logo */}
          <Link href="/" className="flex justify-center items-center no-underline">
            <img src="/logo.png" alt="ZANGOCHAP" className="h-[45px] md:h-[55px] w-auto object-contain" />
          </Link>

          {/* RIGHT: Actions */}
          <div className="flex items-center justify-end gap-3">
            <a href="tel:+2250757330000" className="hidden md:flex w-11 h-11 items-center justify-center text-[#1A1614] rounded-full hover:bg-black/5" aria-label="Appeler le service client">
              <Phone size={19} />
            </a>
            <Link href="/cart" className="relative w-11 h-11 flex items-center justify-center text-[#1A1614] rounded-full hover:bg-black/5" aria-label={itemCount > 0 ? `Panier, ${itemCount} article(s)` : "Panier"}>
              <ShoppingBag size={20} />
              {itemCount > 0 && (
                <span className="absolute top-1 right-0 bg-[#D4541C] text-white text-[9px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white leading-none">
                  {itemCount > 99 ? "99+" : itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* SEARCH OVERLAY */}
        {searchOpen && (
          <div className="absolute top-full left-0 right-0 bg-white border-b border-gray-100 py-5 px-8 animate-[slideDown_0.25s_ease]">
            <form 
              className="max-w-[600px] mx-auto flex items-center gap-3.5 border-b-2 border-[#1A1614] pb-3"
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const q = String(formData.get("search") || "");
                if (q) {
                  router.push(`/search?q=${encodeURIComponent(q)}`);
                  setSearchOpen(false);
                }
              }}
            >
              <Search size={20} className="text-gray-400" aria-hidden="true" />
              <input name="search" autoFocus type="search" enterKeyHint="search" aria-label="Rechercher un produit" placeholder="Que recherchez-vous ?" className="flex-1 min-w-0 border-none outline-none text-base text-[#1A1614] font-light tracking-wide bg-transparent" />
              <button type="submit" className="hidden sm:inline-flex h-9 items-center px-4 bg-[#1A1614] text-white text-[11px] font-semibold tracking-wider uppercase rounded-sm">Rechercher</button>
              <button type="button" className="w-9 h-9 flex items-center justify-center cursor-pointer text-gray-400 hover:text-[#1A1614]" onClick={() => setSearchOpen(false)} aria-label="Fermer la recherche"><X size={20} /></button>
            </form>
          </div>
        )}

      </nav>

      {/* MOBILE MENU — hors du <nav> : son backdrop-blur ferait de la barre le conteneur
          des elements « fixed », et le tiroir serait coupe a 64 px de haut. */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-[1100] bg-black/40 animate-fade-in"
          onClick={() => setMobileOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="bg-white w-[86vw] max-w-[320px] h-[100dvh] flex flex-col animate-[slideInLeft_0.3s_ease] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-[64px] items-center justify-between border-b border-gray-100 px-4">
              <img src="/logo.png" alt="ZANGOCHAP" className="h-[38px] w-auto object-contain" />
              <button
                type="button"
                className="w-11 h-11 flex items-center justify-center text-[#1A1614] rounded-full hover:bg-black/5"
                onClick={() => setMobileOpen(false)}
                aria-label="Fermer le menu"
              >
                <X size={22} />
              </button>
            </div>
            <div className="flex flex-col px-6 py-2 overflow-y-auto">
              {MENU_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="no-underline text-[#1A1614] text-base font-medium py-4 border-b border-gray-100 tracking-wide flex items-center justify-between"
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    {link.href === "/downloads" && <Smartphone size={17} />}
                    {link.label}
                  </span>
                  <ChevronRight size={16} className="text-gray-300" />
                </Link>
              ))}
              <Link
                href="/cart"
                className="no-underline text-[#1A1614] text-base font-medium py-4 border-b border-gray-100 tracking-wide flex items-center justify-between"
                onClick={() => setMobileOpen(false)}
              >
                <span>Mon panier</span>
                {itemCount > 0 && (
                  <span className="bg-[#D4541C] text-white text-[11px] font-bold min-w-[22px] h-[22px] px-1.5 rounded-full flex items-center justify-center">
                    {itemCount}
                  </span>
                )}
              </Link>
            </div>
            <div className="mt-auto border-t border-gray-100 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              <a
                href="tel:+2250757330000"
                className="flex items-center justify-center gap-2.5 no-underline bg-[#1A1614] text-white text-[13px] font-semibold tracking-wide h-12 rounded-sm"
              >
                <Phone size={16} /> Appeler le service client
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const MENU_LINKS = [
  { href: "/shop", label: "Boutique" },
  { href: "/#news", label: "Nouveautés" },
  { href: "/#featured", label: "Sélection" },
  { href: "/downloads", label: "Application" },
];
