"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { logoutAction } from "@/modules/auth/actions";
import { ROLE_LABELS } from "@/lib/constants";
import { hasSeenRiderAlert, markRiderAlertSeen, playRiderMessageSound, showBrowserNotification } from "@/lib/client-alerts";
import { useToast } from "@/components/Toast";
import RiderMessageAlertOverlay, { type RiderMessageAlert } from "@/components/RiderMessageAlertOverlay";
import { useRiderAlertQueue } from "@/lib/use-rider-alert-queue";
import { openTeamChat } from "@/components/GlobalChatAccess";
import { openStaffNotes, NOTES_DUE_COUNT_EVENT } from "@/components/GlobalNotesAccess";
import type { SidebarCounts } from "@/modules/orders/actions/sidebar-counts";
import { getUnreadRiderAlerts } from "@/modules/chat/actions";
import { isStaleServerActionError, markAppOutdated } from "@/lib/stale-server-action";

import {
  LayoutDashboard, ShoppingBag, Package, Truck, Box, Users, BarChart3, Smile, RotateCcw, MapPin, CalendarClock,
  Upload, FileText, LogOut, ClipboardList,
  AlertTriangle, Settings, ChevronRight, ChevronLeft, ChevronDown, History, Wallet, Warehouse,
  Image as ImageIcon, Menu, X, Bell, WifiOff, Landmark,
  CheckCircle, Plus, Tag, MessageCircle, Undo2, Store, Zap, StickyNote, Trash2, CalendarDays, BellRing, Smartphone, MonitorPlay
} from "lucide-react";

interface SidebarProps {
  user: {
    id?: string;
    name: string;
    email: string;
    role: string;
    initials: string;
  };
  counts?: SidebarCounts;
}

type NavItem = {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: number;
};

type NavSection = {
  title?: string;
  items: NavItem[];
};

const NAV_FOR_ROLE: Record<string, (counts: SidebarCounts) => NavSection[]> = {
  commercial: (counts) => [
    { items: [{ label: 'Mes échanges', href: '/zangochap-manager/orders/exchanges', icon: <CalendarClock size={18} />, badge: counts.exchangePending }] },
    { items: [{ label: 'Dashboard', href: '/zangochap-manager/dashboard', icon: <LayoutDashboard size={18} /> }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
    { title: 'Commandes', items: [{ label: 'Toutes les commandes', href: '/zangochap-manager/orders', icon: <ShoppingBag size={18} />, badge: counts.orders }, { label: 'À traiter (site)', href: '/zangochap-manager/orders/to-process', icon: <AlertTriangle size={18} />, badge: counts.toProcess }, { label: 'Fiche de rappel', href: '/zangochap-manager/orders/non-packed', icon: <Package size={18} /> }, { label: 'Commandes récupérées', href: '/zangochap-manager/orders/recovered', icon: <RotateCcw size={18} /> }, { label: 'Nouvelle commande', href: '/zangochap-manager/orders/new', icon: <ClipboardList size={18} /> }] },
    { title: 'Application', items: [{ label: 'Mon lien appli', href: '/zangochap-manager/app-referral', icon: <Smartphone size={18} /> }] },
    { title: 'Catalogue', items: [{ label: 'Tous les produits', href: '/zangochap-manager/products', icon: <Box size={18} /> }, { label: 'Ajouter un produit', href: '/zangochap-manager/products/new', icon: <Plus size={18} /> }] },
    { title: 'Clients', items: [{ label: 'CRM Clients', href: '/zangochap-manager/admin/crm', icon: <Users size={18} /> }] },
  ],
  packing: (counts) => [
    { items: [{ label: 'Dashboard', href: '/zangochap-manager/dashboard', icon: <LayoutDashboard size={18} /> }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
    { title: 'Commandes', items: [{ label: 'Toutes les commandes', href: '/zangochap-manager/orders', icon: <ShoppingBag size={18} />, badge: counts.orders }] },
    { title: 'Logistique', items: [{ label: 'Emballage', href: '/zangochap-manager/logistics/packing', icon: <Package size={18} />, badge: counts.packing }, { label: 'Fiche vérification', href: '/zangochap-manager/logistics/verification', icon: <FileText size={18} /> }, { label: 'Étiquettes', href: '/zangochap-manager/logistics/labels', icon: <Tag size={18} /> }] },
    { title: 'Catalogue', items: [{ label: 'Tous les produits', href: '/zangochap-manager/products', icon: <Box size={18} /> }, { label: 'Ajouter un produit', href: '/zangochap-manager/products/new', icon: <ClipboardList size={18} /> }] },
  ],
  collection: (counts) => [
    { items: [{ label: 'Dashboard', href: '/zangochap-manager/dashboard', icon: <LayoutDashboard size={18} /> }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
    { title: 'Logistique', items: [{ label: 'Collecte', href: '/zangochap-manager/logistics/collection', icon: <Truck size={18} />, badge: counts.collection }, { label: 'Point relais', href: '/zangochap-manager/boutique', icon: <Store size={18} /> }] },
  ],
  stock: () => [
    { items: [{ label: 'Dashboard', href: '/zangochap-manager/dashboard', icon: <LayoutDashboard size={18} /> }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
    { title: 'Inventaire', items: [{ label: 'Tous les produits', href: '/zangochap-manager/products', icon: <Box size={18} /> }, { label: 'Ruptures de stock', href: '/zangochap-manager/products/shortages', icon: <AlertTriangle size={18} /> }, { label: 'Historique stock', href: '/zangochap-manager/inventory/history', icon: <History size={18} /> }, { label: 'Entrepôts', href: '/zangochap-manager/logistics/warehouses', icon: <Warehouse size={18} /> }] },
  ],
  point_relais: (counts) => [
    { items: [{ label: 'Colis en boutique', href: '/zangochap-manager/boutique', icon: <Store size={18} /> }, { label: 'Collecte', href: '/zangochap-manager/logistics/collection', icon: <Truck size={18} />, badge: counts.collection }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
  ],
  comptable: () => [
    { items: [{ label: 'Dashboard', href: '/zangochap-manager/dashboard', icon: <LayoutDashboard size={18} /> }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
    { title: 'Comptabilité', items: [{ label: 'Sessions comptables', href: '/zangochap-manager/accounting', icon: <Landmark size={18} /> }, { label: 'Règlements', href: '/zangochap-manager/admin/settlements', icon: <Wallet size={18} /> }] },
  ],
  admin: (counts) => [
    { items: [{ label: 'Dashboard', href: '/zangochap-manager/dashboard', icon: <LayoutDashboard size={18} /> }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
    {
      title: 'Commandes', items: [
        { label: 'Toutes les commandes', href: '/zangochap-manager/orders', icon: <ShoppingBag size={18} />, badge: counts.orders },
        { label: 'Échanges', href: '/zangochap-manager/orders/exchanges', icon: <CalendarClock size={18} />, badge: counts.exchangePending },
        { label: 'À traiter (site)', href: '/zangochap-manager/orders/to-process', icon: <AlertTriangle size={18} />, badge: counts.toProcess },
        { label: 'Fiche de rappel', href: '/zangochap-manager/orders/non-packed', icon: <Package size={18} /> },
        { label: 'Commandes récupérées', href: '/zangochap-manager/orders/recovered', icon: <RotateCcw size={18} /> },
        { label: 'Nouvelle commande', href: '/zangochap-manager/orders/new', icon: <ClipboardList size={18} /> },
        { label: 'Corbeille', href: '/zangochap-manager/orders/trash', icon: <Trash2 size={18} /> }
      ]
    },
    {
      title: 'Logistique', items: [
        { label: 'Emballage', href: '/zangochap-manager/logistics/packing', icon: <Package size={18} />, badge: counts.packing },
        { label: 'Collecte', href: '/zangochap-manager/logistics/collection', icon: <Truck size={18} />, badge: counts.collection },
        { label: 'Point relais', href: '/zangochap-manager/boutique', icon: <Store size={18} /> },
        { label: 'Entrepôts', href: '/zangochap-manager/logistics/warehouses', icon: <Warehouse size={18} /> },
        { label: 'Vérification', href: '/zangochap-manager/logistics/verification', icon: <CheckCircle size={18} /> },
        { label: 'Étiquettes', href: '/zangochap-manager/logistics/labels', icon: <Tag size={18} /> }
      ]
    },
    {
      title: 'Livraisons', items: [
        { label: 'Gestion des livraisons', href: '/zangochap-manager/admin/delivery', icon: <Truck size={18} /> },
        { label: 'Planning livreurs', href: '/zangochap-manager/admin/delivery/planning', icon: <CalendarDays size={18} /> },
        { label: 'Carte des livreurs', href: '/zangochap-manager/admin/rider-map', icon: <MapPin size={18} /> },
        { label: 'Dépôts expédition', href: '/zangochap-manager/admin/expeditions/deposits', icon: <Warehouse size={18} /> },
        { label: 'Corrections livraison', href: '/zangochap-manager/admin/delivery/corrections', icon: <Undo2 size={18} /> },
        { label: "Fiche d'expédition", href: '/zangochap-manager/admin/delivery-sheet', icon: <FileText size={18} /> }
      ]
    },
    {
      title: 'Catalogue & stock', items: [
        { label: 'Produits', href: '/zangochap-manager/products', icon: <Box size={18} /> },
        { label: 'Ruptures', href: '/zangochap-manager/products/shortages', icon: <AlertTriangle size={18} /> },
        { label: 'Historique stock', href: '/zangochap-manager/inventory/history', icon: <History size={18} /> }
      ]
    },
    {
      title: 'Clients & marketing', items: [
        { label: 'CRM Clients', href: '/zangochap-manager/admin/crm', icon: <Users size={18} /> },
        { label: 'WhatsApp Business', href: '/zangochap-manager/admin/whatsapp', icon: <MessageCircle size={18} /> },
        { label: 'Notifications push', href: '/zangochap-manager/admin/push', icon: <BellRing size={18} /> },
        { label: 'Automatisations', href: '/zangochap-manager/admin/automations', icon: <Zap size={18} /> },
        { label: 'Codes promo', href: '/zangochap-manager/admin/promos', icon: <Tag size={18} /> },
        { label: 'Installations appli', href: '/zangochap-manager/app-referral', icon: <Smartphone size={18} /> },
        { label: 'CMS public', href: '/zangochap-manager/admin/cms', icon: <FileText size={18} /> },
        { label: 'Galerie média', href: '/zangochap-manager/media', icon: <ImageIcon size={18} /> }
      ]
    },
    {
      title: 'Statistiques', items: [
        { label: 'Performance équipe', href: '/zangochap-manager/admin/performance', icon: <BarChart3 size={18} /> },
        { label: 'Top produits', href: '/zangochap-manager/admin/top-products', icon: <BarChart3 size={18} /> },
        { label: 'Satisfaction produits', href: '/zangochap-manager/admin/satisfaction', icon: <Smile size={18} /> },
        { label: 'Bilan du mois (écran)', href: '/zangochap-manager/admin/monthly-recap', icon: <MonitorPlay size={18} /> }
      ]
    },
    {
      title: 'Finance', items: [
        { label: 'Comptabilité', href: '/zangochap-manager/accounting', icon: <Landmark size={18} /> },
        { label: 'Règlements', href: '/zangochap-manager/admin/settlements', icon: <Wallet size={18} /> }
      ]
    },
    {
      title: 'Administration', items: [
        { label: 'Équipe & personnel', href: '/zangochap-manager/admin/settings/team', icon: <Users size={18} /> },
        { label: 'Paramètres', href: '/zangochap-manager/admin/settings', icon: <Settings size={18} /> },
        { label: 'Importation de données', href: '/zangochap-manager/admin/import', icon: <Upload size={18} /> }
      ]
    },
  ],
  livreur: (counts) => [
    { items: [{ label: 'Mes Livraisons', href: '/zangochap-rider', icon: <Truck size={18} />, badge: counts.myDeliveries }, { label: 'Répertoire', href: '/zangochap-manager/directory', icon: <Users size={18} /> }] },
  ],
  developer: (counts) => {
    const adminNav = NAV_FOR_ROLE.admin(counts);
    return [
      ...adminNav,
      {
        title: 'Développement',
        items: [
          { label: 'Logs Système', href: '/zangochap-manager/developer/logs', icon: <FileText size={18} /> }
        ]
      }
    ];
  },
};

const DASHBOARD_HREF = '/zangochap-manager/dashboard';
const COLLAPSED_STORAGE_KEY = 'zc.sidebar.collapsed';
const CLOSED_SECTIONS_STORAGE_KEY = 'zc.sidebar.closedSections';

/** Une entrée est active sur sa page exacte ou ses sous-pages (sauf le dashboard). */
function matchesPath(pathname: string, href: string) {
  if (pathname === href) return true;
  return href !== DASHBOARD_HREF && pathname.startsWith(`${href}/`);
}

/** Entrée la plus précise pour la page : une seule entrée surlignée à la fois. */
function findActiveHref(pathname: string, sections: NavSection[]) {
  let best: string | null = null;
  for (const section of sections) {
    for (const item of section.items) {
      if (matchesPath(pathname, item.href) && (!best || item.href.length > best.length)) best = item.href;
    }
  }
  return best;
}

function readStored(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée, quota) : la préférence reste en mémoire.
  }
}

type NotificationEntry = {
  key: string;
  label: string;
  count: number;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
};

export default function Sidebar({ user, counts: initialCounts }: SidebarProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [closedSections, setClosedSections] = useState<string[]>([]);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [hasNewNotifications, setHasNewNotifications] = useState(false);
  const [isNarrowDesktop, setIsNarrowDesktop] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const { activeAlert, pendingCount, enqueueAlert, closeActiveAlert } = useRiderAlertQueue();
  const { showToast } = useToast();
  const [notesDueCount, setNotesDueCount] = useState(0);

  // Badge des rappels dus, publié par GlobalNotesAccess
  useEffect(() => {
    const handleDueCount = (event: Event) => {
      setNotesDueCount(Number((event as CustomEvent).detail) || 0);
    };
    window.addEventListener(NOTES_DUE_COUNT_EVENT, handleDueCount);
    return () => window.removeEventListener(NOTES_DUE_COUNT_EVENT, handleDueCount);
  }, []);

  const defaultCounts: SidebarCounts = { orders: 0, packing: 0, collection: 0, toProcess: 0, myDeliveries: 0, chatUnread: 0, riderChatUnread: 0 };

  // Fetch counts via a lightweight API. The API derives the user from the session.
  const { data: counts = defaultCounts } = useQuery<SidebarCounts>({
    queryKey: ['sidebar-counts'],
    queryFn: async () => {
      const res = await fetch('/api/sidebar-counts');
      if (!res.ok) return defaultCounts;
      return (await res.json()) as SidebarCounts;
    },
    initialData: initialCounts || defaultCounts,
    refetchInterval: 8_000,
    staleTime: 5_000,
    refetchOnWindowFocus: false,
  });

  const roleKey = user.role?.toLowerCase() || 'admin';
  const canUseNotes = ['admin', 'commercial', 'developer'].includes(roleKey);
  const sections = useMemo(() => (NAV_FOR_ROLE[roleKey] || NAV_FOR_ROLE.admin)(counts), [roleKey, counts]);
  const activeHref = useMemo(() => findActiveHref(pathname, sections), [pathname, sections]);
  const roleLabel = ROLE_LABELS[user.role] || user.role;
  // Le mode réduit ne concerne que le bureau : le tiroir mobile garde toujours ses libellés.
  const effectiveCollapsed = isDesktop && (isCollapsed || isNarrowDesktop);

  const notificationEntries = useMemo(() => {
    const entries: NotificationEntry[] = [];
    const seen = new Set<string>();
    for (const section of sections) {
      for (const item of section.items) {
        if (typeof item.badge !== 'number' || item.badge <= 0 || seen.has(item.href)) continue;
        seen.add(item.href);
        entries.push({ key: item.href, label: item.label, count: item.badge, icon: item.icon, href: item.href });
      }
    }
    if (counts.riderChatUnread > 0) {
      entries.push({ key: 'rider-chat', label: 'Messages livreurs', count: counts.riderChatUnread, icon: <Truck size={18} />, href: '/zangochap-manager/chat' });
    }
    if (counts.chatUnread > 0) {
      entries.push({ key: 'team-chat', label: 'Chat équipe', count: counts.chatUnread, icon: <MessageCircle size={18} />, onClick: openTeamChat });
    }
    if (canUseNotes && notesDueCount > 0) {
      entries.push({ key: 'notes', label: 'Rappels dus', count: notesDueCount, icon: <StickyNote size={18} />, onClick: openStaffNotes });
    }
    return entries;
  }, [sections, counts.riderChatUnread, counts.chatUnread, canUseNotes, notesDueCount]);

  const showRiderAlert = useCallback((alert: RiderMessageAlert) => {
    if (!alert.body.includes("[ALERTE LIVREUR]")) return;
    if (hasSeenRiderAlert(alert.id)) return;

    if (pathname === "/zangochap-manager/chat") return;
    markRiderAlertSeen(alert.id);

    setHasNewNotifications(true);
    playRiderMessageSound();
    showToast("Nouveau message d'un livreur", "success");
    showBrowserNotification("Message livreur ZangoChap", `${alert.senderName}: ${alert.body.slice(0, 140)}`);
    enqueueAlert(alert);
  }, [enqueueAlert, pathname, showToast]);

  // Online/offline status, desktop breakpoints and stored preferences
  useEffect(() => {
    setMounted(true);
    setIsOffline(!navigator.onLine);
    setIsCollapsed(readStored(COLLAPSED_STORAGE_KEY) === true);
    const storedSections = readStored(CLOSED_SECTIONS_STORAGE_KEY);
    if (Array.isArray(storedSections)) setClosedSections(storedSections.filter((value): value is string => typeof value === 'string'));

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const narrowDesktopQuery = window.matchMedia("(min-width: 1024px) and (max-width: 1180px)");
    const handleDesktopChange = () => setIsDesktop(desktopQuery.matches);
    const handleNarrowDesktopChange = () => setIsNarrowDesktop(narrowDesktopQuery.matches);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    handleDesktopChange();
    handleNarrowDesktopChange();
    desktopQuery.addEventListener('change', handleDesktopChange);
    narrowDesktopQuery.addEventListener('change', handleNarrowDesktopChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      desktopQuery.removeEventListener('change', handleDesktopChange);
      narrowDesktopQuery.removeEventListener('change', handleNarrowDesktopChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const source = new EventSource("/api/chat/rider-alerts/stream");

    source.addEventListener("rider-alert", (event) => {
      try {
        showRiderAlert(JSON.parse((event as MessageEvent).data) as RiderMessageAlert);
      } catch {
        // Keep the fallback polling path alive if an event is malformed.
      }
    });

    return () => source.close();
  }, [showRiderAlert]);

  // Database catch-up also works when SSE is disconnected or another worker sent the alert.
  useEffect(() => {
    if (pathname === "/zangochap-manager/chat") return;
    let stopped = false;
    let running = false;
    let cursor: { id: string; createdAt: string } | undefined;
    const poll = async () => {
      if (stopped || running) return;
      running = true;
      try {
        const alerts = await getUnreadRiderAlerts(cursor);
        if (stopped) return;
        for (const alert of alerts) showRiderAlert(alert);
        const last = alerts[alerts.length - 1];
        if (last) cursor = { id: last.id, createdAt: last.createdAt };
      } catch (error) {
        // Onglet sur une ancienne version apres un deploiement : inutile de reessayer
        // en boucle (le serveur ne connait plus l'action) — on propose de recharger.
        if (isStaleServerActionError(error)) {
          stopped = true;
          markAppOutdated();
        }
        // Sinon : retry the same cursor after a network failure; SSE stays active independently.
      } finally {
        running = false;
      }
    };
    void poll();
    const timer = window.setInterval(() => { void poll(); }, 8_000);
    const resume = () => { void poll(); };
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("online", resume);
      window.removeEventListener("focus", resume);
    };
  }, [showRiderAlert, pathname, user.id]);

  // Counts tracking
  const prevCounts = useRef<SidebarCounts | null>(null);
  useEffect(() => {
    if (!prevCounts.current) {
      prevCounts.current = counts;
      return;
    }

    const newPacking = (counts.packing || 0) > (prevCounts.current.packing || 0);
    const newOrders = (counts.orders || 0) > (prevCounts.current.orders || 0);
    const newRiderMessage = (counts.riderChatUnread || 0) > (prevCounts.current.riderChatUnread || 0);

    if (newPacking || newOrders || newRiderMessage) setHasNewNotifications(true);

    prevCounts.current = counts;
  }, [counts]);

  useEffect(() => {
    setIsMobileOpen(false);
    setShowNotifications(false);
  }, [pathname]);

  // Le panneau des notifications se ferme au clic extérieur et avec Échap.
  useEffect(() => {
    if (!showNotifications) return;
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest?.('[data-sidebar-notifications]')) setShowNotifications(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowNotifications(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showNotifications]);

  const toggleNotifications = () => {
    setShowNotifications((open) => !open);
    setHasNewNotifications(false);
  };

  const toggleCollapsed = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    writeStored(COLLAPSED_STORAGE_KEY, next);
  };

  const toggleSection = (title: string) => {
    const next = closedSections.includes(title)
      ? closedSections.filter((value) => value !== title)
      : [...closedSections, title];
    setClosedSections(next);
    writeStored(CLOSED_SECTIONS_STORAGE_KEY, next);
  };

  const notificationTotal = notificationEntries.reduce((sum, entry) => sum + entry.count, 0);
  const renderNotificationPanel = (placement: string) => (
    <div
      data-sidebar-notifications
      role="dialog"
      aria-label="Notifications"
      className={`${placement} w-[300px] max-w-[calc(100vw-24px)] bg-white text-[#1C1C1E] rounded-2xl border border-[#E5E5EA] shadow-[0_20px_50px_rgba(0,0,0,0.25)] overflow-hidden`}
    >
      <div className="px-4 py-3 border-b border-[#F2F2F7] flex items-center justify-between">
        <span className="text-[13px] font-extrabold">À traiter</span>
        <span className="text-[11px] font-semibold text-[#8E8E93]">
          {notificationTotal > 0 ? `${notificationTotal} en attente` : 'À jour'}
        </span>
      </div>
      {notificationEntries.length === 0 ? (
        <div className="px-4 py-6 text-center text-[12px] text-[#8E8E93]">Rien en attente pour le moment.</div>
      ) : (
        <ul className="max-h-[360px] overflow-y-auto py-1.5 m-0 p-0 list-none">
          {notificationEntries.map((entry) => {
            const content = (
              <>
                <span className="flex items-center text-[#FF6B2C] shrink-0">{entry.icon}</span>
                <span className="flex-1 min-w-0 truncate">{entry.label}</span>
                <span className="bg-[#FF6B2C] text-white text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0">{entry.count}</span>
              </>
            );
            const rowClass = "w-full flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold text-[#1C1C1E] no-underline bg-transparent border-none cursor-pointer text-left hover:bg-[#F2F2F7]";
            return (
              <li key={entry.key}>
                {entry.href ? (
                  <Link href={entry.href} className={rowClass} onClick={() => setShowNotifications(false)}>{content}</Link>
                ) : (
                  <button type="button" className={rowClass} onClick={() => { setShowNotifications(false); entry.onClick?.(); }}>{content}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const headerButtonClass = "bg-white/5 border-none w-9 h-9 rounded-[10px] flex items-center justify-center relative cursor-pointer transition-all duration-200 hover:bg-white/10 hover:text-white";

  return (
    <>
      <AnimatePresence>
        {activeAlert && (
          <RiderMessageAlertOverlay
            alert={activeAlert}
            pendingCount={pendingCount}
            onClose={closeActiveAlert}
          />
        )}
      </AnimatePresence>

      {/* MOBILE TOP BAR */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-[60px] bg-white border-b border-[#E5E5EA] flex items-center justify-between px-4 z-[9999] text-[#1C1C1E]">
        <button className="bg-transparent border-none p-2 relative" onClick={() => setIsMobileOpen(true)} aria-label="Ouvrir le menu" aria-expanded={isMobileOpen}><Menu size={24} /></button>
        <div className="flex items-center">
          <img src="/logo.png" alt="Logo" width="100" height="30" className="h-auto block object-contain" />
          {mounted && isOffline && <WifiOff size={14} color="#FF3B30" className="ml-2" />}
        </div>
        <div className="flex items-center">
          {canUseNotes && (
            <button className="bg-transparent border-none p-2 relative" onClick={openStaffNotes} aria-label="Ouvrir les notes et rappels" title="Notes & rappels (Alt+N)">
              <StickyNote size={22} color={mounted && notesDueCount > 0 ? 'var(--orange)' : '#8E8E93'} />
              {mounted && notesDueCount > 0 && (
                <span className="absolute -top-0.5 right-0 min-w-[16px] h-4 px-0.5 bg-[#FF3B30] rounded-full border-2 border-white text-white text-[9px] font-black flex items-center justify-center leading-none">
                  {notesDueCount}
                </span>
              )}
            </button>
          )}
          <button className="bg-transparent border-none p-2 relative" onClick={openTeamChat} aria-label="Ouvrir le chat équipe" title="Chat équipe (Alt+C)">
            <MessageCircle size={22} color={mounted && counts.chatUnread > 0 ? 'var(--orange)' : '#8E8E93'} />
            {mounted && counts.chatUnread > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#FF3B30] rounded-full border-2 border-white" />}
          </button>
          <button
            data-sidebar-notifications
            className="bg-transparent border-none p-2 relative"
            onClick={toggleNotifications}
            aria-label="Notifications"
            aria-expanded={showNotifications}
            title="Notifications"
          >
            <Bell size={22} color={mounted && hasNewNotifications ? 'var(--orange)' : '#8E8E93'} />
            {mounted && hasNewNotifications && <span className="absolute top-2 right-2 w-2 h-2 bg-[#FF3B30] rounded-full border-2 border-white" />}
          </button>
        </div>
      </div>

      {/* Panneau des notifications (mobile) */}
      {showNotifications && !isDesktop && renderNotificationPanel("fixed top-[64px] right-3 z-[100000]")}

      {/* OVERLAY */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[10000] lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        className={`
          fixed inset-y-0 left-0 z-[99999] w-[280px] bg-[#0F1115] text-white flex flex-col border-r border-white/5 transition-all duration-300 ease-in-out
          ${isMobileOpen ? 'translate-x-0 shadow-[20px_0_50px_rgba(0,0,0,0.5)]' : '-translate-x-full'}
          lg:translate-x-0 lg:relative lg:h-screen ${showNotifications ? 'lg:z-40' : 'lg:z-10'}
          ${effectiveCollapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'}
        `}
      >
        <div className={`flex items-center ${effectiveCollapsed ? 'flex-col gap-3 py-5 px-0' : 'p-5 justify-between'}`}>
          <div className="flex items-center">
            <Link href={DASHBOARD_HREF} className="flex items-center" aria-label="Tableau de bord">
              {!effectiveCollapsed ? (
                <img src="/logo.png" alt="ZANGOCHAP" width="140" height="40" className="h-auto block" />
              ) : (
                <div className="w-10 h-10 bg-[#FF6B2C] rounded-xl flex items-center justify-center font-black text-[22px] text-white">Z</div>
              )}
            </Link>
          </div>

          <div className={`flex gap-2 items-center ${effectiveCollapsed ? 'flex-col' : ''}`}>
            {mounted && isOffline && (
              <div className="bg-red-500/10 text-red-500 w-8 h-8 rounded-[10px] flex items-center justify-center" title="Mode hors-ligne">
                <WifiOff size={16} />
              </div>
            )}
            {canUseNotes && (
              <button
                className={`${headerButtonClass} ${mounted && notesDueCount > 0 ? 'text-[#FF6B2C] bg-white/10' : 'text-white/50'}`}
                onClick={openStaffNotes}
                aria-label="Ouvrir les notes et rappels"
                title="Notes & rappels (Alt+N)"
              >
                <StickyNote size={20} />
                {mounted && notesDueCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-[#FF3B30] rounded-full border-2 border-[#0F1115] text-white text-[9px] font-black flex items-center justify-center leading-none">
                    {notesDueCount}
                  </span>
                )}
              </button>
            )}
            <button
              className={`${headerButtonClass} ${mounted && counts.chatUnread > 0 ? 'text-[#FF6B2C] bg-white/10' : 'text-white/50'}`}
              onClick={openTeamChat}
              aria-label="Ouvrir le chat équipe"
              title="Chat équipe (Alt+C)"
            >
              <MessageCircle size={20} />
              {mounted && counts.chatUnread > 0 && (
                <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-[#FF3B30] rounded-full border-2 border-[#0F1115]" />
              )}
            </button>
            <button
              data-sidebar-notifications
              className={`${headerButtonClass} ${(mounted && hasNewNotifications) || showNotifications ? 'text-[#FF6B2C] bg-white/10' : 'text-white/50'}`}
              onClick={toggleNotifications}
              aria-label="Notifications"
              aria-expanded={showNotifications}
              title="Notifications"
            >
              <Bell size={20} />
              {mounted && hasNewNotifications && (
                <span className="absolute top-0.5 right-0.5 w-2 h-2 bg-[#FF3B30] rounded-full border-2 border-[#0F1115]" />
              )}
            </button>
            <button className="lg:hidden flex bg-white/5 border-none text-white w-8 h-8 rounded-lg items-center justify-center" onClick={() => setIsMobileOpen(false)} aria-label="Fermer le menu"><X size={20} /></button>
          </div>
        </div>

        {/* Panneau des notifications (bureau), à droite de la barre latérale */}
        {showNotifications && isDesktop && renderNotificationPanel("absolute top-4 left-[calc(100%+8px)] z-50")}

        {/* OFFLINE STATUS BANNER */}
        {mounted && isOffline && (
          <div className="bg-[#FF3B30] text-white text-[10px] font-extrabold uppercase p-1.5 flex items-center justify-center gap-1.5 tracking-wider">
            <WifiOff size={12} />
            {!effectiveCollapsed && <span>Mode hors-ligne</span>}
          </div>
        )}

        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3.5 py-2 scrollbar-hide">
          <div className={`flex flex-col ${effectiveCollapsed ? 'gap-2' : 'gap-4'}`}>
            {sections.map((section, sIdx) => {
              const title = section.title;
              const containsActive = section.items.some((item) => item.href === activeHref);
              const isOpen = effectiveCollapsed || !title || containsActive || !closedSections.includes(title);
              const sectionBadges = section.items.reduce((sum, item) => sum + (item.badge || 0), 0);
              const listId = `sidebar-section-${sIdx}`;
              return (
                <div key={title || sIdx}>
                  {effectiveCollapsed && sIdx > 0 && <div className="mx-2 mb-2 border-t border-white/10" aria-hidden="true" />}
                  {title && !effectiveCollapsed && (
                    <button
                      type="button"
                      onClick={() => toggleSection(title)}
                      disabled={containsActive}
                      aria-expanded={isOpen}
                      aria-controls={listId}
                      title={containsActive ? 'Section de la page actuelle' : isOpen ? 'Replier la section' : 'Déplier la section'}
                      className="w-full flex items-center justify-between px-3 py-1 mb-1.5 bg-transparent border-none text-[10px] font-extrabold uppercase tracking-wider text-white/35 cursor-pointer transition-colors hover:text-white/70 disabled:cursor-default disabled:hover:text-white/35"
                    >
                      <span>{title}</span>
                      <span className="flex items-center gap-1.5">
                        {!isOpen && mounted && sectionBadges > 0 && (
                          <span className="bg-[#FF6B2C] text-white text-[9px] font-black px-1.5 py-0.5 rounded-md normal-case tracking-normal">{sectionBadges}</span>
                        )}
                        {!containsActive && <ChevronDown size={12} className={`transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`} />}
                      </span>
                    </button>
                  )}
                  {isOpen && (
                    <div id={listId} className="flex flex-col gap-0.5">
                      {section.items.map((item) => {
                        const isActive = item.href === activeHref;
                        const hasBadge = mounted && typeof item.badge === "number" && item.badge > 0;
                        const collapsedLabel = hasBadge ? `${item.label} (${item.badge})` : item.label;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive ? 'page' : undefined}
                            aria-label={effectiveCollapsed ? collapsedLabel : undefined}
                            title={effectiveCollapsed ? collapsedLabel : undefined}
                            className={`
                              relative flex items-center ${effectiveCollapsed ? 'justify-center' : 'justify-between'} p-[10px_12px] rounded-xl text-[13px] font-semibold transition-all duration-200 no-underline
                              ${isActive ? 'bg-[#FF6B2C]/10 text-[#FF6B2C] font-bold' : 'text-white/60 hover:bg-white/[0.05] hover:text-white'}
                            `}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className={`flex items-center shrink-0 ${isActive ? 'text-[#FF6B2C]' : 'opacity-80'}`}>{item.icon}</span>
                              {!effectiveCollapsed && <span className="truncate">{item.label}</span>}
                            </div>
                            {hasBadge && (effectiveCollapsed ? (
                              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#FF6B2C] rounded-full" aria-hidden="true" />
                            ) : (
                              <span className="bg-[#FF6B2C] text-white text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0 ml-2">
                                {item.badge}
                              </span>
                            ))}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        <div className={`flex flex-col gap-3 ${effectiveCollapsed ? 'p-3' : 'p-4'}`}>
          <Link
            href="/zangochap-manager/chat"
            aria-current={pathname === "/zangochap-manager/chat" ? 'page' : undefined}
            aria-label={effectiveCollapsed ? 'Chat équipe' : undefined}
            title={effectiveCollapsed ? 'Chat équipe' : undefined}
            className={`
              relative flex items-center ${effectiveCollapsed ? 'justify-center' : 'justify-between'} p-[11px_12px] rounded-xl text-[13px] font-semibold transition-all duration-200 no-underline
              ${pathname === "/zangochap-manager/chat" ? "bg-[#FF6B2C]/10 text-[#FF6B2C] font-bold" : "bg-white/[0.03] text-white/60 hover:bg-white/[0.06] hover:text-white"}
            `}
          >
            <div className="flex items-center gap-3">
              <MessageCircle size={18} />
              {!effectiveCollapsed && <span>Chat équipe</span>}
            </div>
            {mounted && counts.chatUnread > 0 && (effectiveCollapsed ? (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#FF6B2C] rounded-full" aria-hidden="true" />
            ) : (
              <span className="bg-[#FF6B2C] text-white text-[10px] font-black px-1.5 py-0.5 rounded-md">
                {counts.chatUnread}
              </span>
            ))}
          </Link>
          <div className={`flex items-center gap-3 bg-white/[0.03] border border-white/[0.06] p-2.5 rounded-2xl ${effectiveCollapsed ? 'flex-col' : ''}`}>
            <div className="flex items-center gap-2.5 flex-1 min-w-0" title={effectiveCollapsed ? `${user.name} — ${roleLabel}` : undefined}>
              <div className="w-[38px] h-[38px] shrink-0 bg-[#FF6B2C] rounded-[10px] flex items-center justify-center font-extrabold text-[13px] text-white">
                {user.initials}
              </div>
              {!effectiveCollapsed && (
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-bold text-white whitespace-nowrap overflow-hidden text-ellipsis">
                    {user.name}
                  </div>
                  <div className="text-[#FF6B2C] text-[9px] font-extrabold uppercase">
                    {roleLabel}
                  </div>
                </div>
              )}
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                aria-label="Se déconnecter"
                title="Se déconnecter"
                className="w-8 h-8 flex items-center justify-center rounded-[10px] bg-white/5 text-white/50 border-none cursor-pointer transition-colors hover:bg-red-500 hover:text-white"
              >
                <LogOut size={14} />
              </button>
            </form>
          </div>
          {!isNarrowDesktop && (
            <button
              type="button"
              className={`hidden lg:flex bg-transparent border-none text-white/40 text-[11px] font-bold p-[8px_12px] cursor-pointer items-center gap-2 transition-colors hover:text-white ${effectiveCollapsed ? 'justify-center' : ''}`}
              onClick={toggleCollapsed}
              aria-label={effectiveCollapsed ? 'Agrandir la barre latérale' : 'Réduire la barre latérale'}
              aria-expanded={!effectiveCollapsed}
              title={effectiveCollapsed ? 'Agrandir' : 'Réduire'}
            >
              {effectiveCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
              {!effectiveCollapsed && <span>Réduire</span>}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
