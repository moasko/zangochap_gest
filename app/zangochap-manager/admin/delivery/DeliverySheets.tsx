"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Download, FileText, MapPin, Phone, Printer, Share2, Truck } from "lucide-react";
import { useToast } from "@/components/Toast";
import { formatPrice, getInitials } from "@/lib/constants";
import {
  buildWordDocument, isUnpacked, orderAmount, plural, shortRef, sumAmount,
  type DeliveryAdminOrder, type DeliverySheet,
} from "./delivery-utils";

function SheetTable({ orders, startIndex }: { orders: DeliveryAdminOrder[]; startIndex: number }) {
  return (
    <table className="sheet-table">
      <thead>
        <tr>
          <th className="col-n">N°</th><th className="col-ref">Réf</th><th className="col-client">Client / Adresse</th>
          <th className="col-phone">Téléphone</th><th>Articles</th><th className="col-total">Montant</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order, index) => (
          <tr key={order.id}>
            <td className="col-n">{startIndex + index}</td>
            <td className="col-ref">{shortRef(order.ref)}</td>
            <td className="col-client">
              <strong>{order.customerName}</strong>
              {order.customerLocation && <div className="sheet-addr">{order.customerLocation}</div>}
              {order.deliveryNote && <div className="sheet-note">Note : {order.deliveryNote}</div>}
              {(order.type || isUnpacked(order)) && (
                <div className="sheet-tags">
                  {order.type && <span>{order.type}</span>}
                  {isUnpacked(order) && <span className="is-warning">Pas encore emballé</span>}
                </div>
              )}
            </td>
            <td className="col-phone">
              <a href={`tel:${order.customerPhone?.replace(/[^\d+]/g, "")}`}>{order.customerPhone}</a>
              {order.customerPhone2 && <div>{order.customerPhone2}</div>}
            </td>
            <td className="col-items">
              {order.items?.map((item, i) => (
                <div key={i}>{item.name} <span>{item.size}/{item.color}</span> ×{item.qty}</div>
              ))}
            </td>
            <td className="col-total">{formatPrice(orderAmount(order))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DeliverySheets({ sheets, dateLabel, fileDate, accountingHref, isFiltered, onClearFilters }: {
  sheets: DeliverySheet[]; dateLabel: string; fileDate: string; accountingHref: string | null; isFiltered: boolean; onClearFilters: () => void;
}) {
  const { showToast } = useToast();

  const exportWord = (selection: DeliverySheet[]) => {
    const url = URL.createObjectURL(new Blob(["\ufeff", buildWordDocument(selection, dateLabel)], { type: "application/msword" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = selection.length === 1
      ? `Fiche_${selection[0].driver.name.replace(/[^\p{L}\p{N}]+/gu, "_")}_${fileDate}.doc`
      : `Fiches_livraison_${fileDate}.doc`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Fiche exportée en Word", "success");
  };

  const print = (driverId?: string) => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>(".delivery-sheet"));
    document.body.classList.add("delivery-print-mode");
    elements.forEach((element) => element.classList.toggle("print-hidden", Boolean(driverId) && element.id !== `sheet-${driverId}`));
    const cleanup = () => {
      document.body.classList.remove("delivery-print-mode");
      elements.forEach((element) => element.classList.remove("print-hidden"));
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  if (sheets.length === 0) {
    return (
      <div className="dl-card dl-empty">
        <Truck size={28} aria-hidden />
        <h2>Aucune fiche à afficher</h2>
        <p>{isFiltered ? "Aucun colis attribué ne correspond aux filtres." : "Attribuez des colis à un livreur : sa fiche apparaîtra ici."}</p>
        {isFiltered && <button type="button" className="dl-btn" onClick={onClearFilters}>Effacer les filtres</button>}
      </div>
    );
  }

  return (
    <div className="delivery-sheets-container">
      <div className="dl-sheet-bar no-print">
        <nav aria-label="Aller à la fiche d'un livreur">
          {sheets.map(({ driver, orders }) => (
            <button key={driver.id} type="button" onClick={() => document.getElementById(`sheet-${driver.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {driver.name} <b>{orders.length}</b>
            </button>
          ))}
        </nav>
        <div className="dl-panel-actions">
          {accountingHref && <Link href={accountingHref} className="dl-btn"><FileText size={15} aria-hidden /> Valider en compta</Link>}
          <button type="button" className="dl-btn" onClick={() => exportWord(sheets)}><Download size={15} aria-hidden /> Tout en Word</button>
          <button type="button" className="dl-btn is-primary" onClick={() => print()}><Printer size={15} aria-hidden /> Tout imprimer</button>
        </div>
      </div>
      {isFiltered && (
        <p className="dl-notice no-print">
          <AlertTriangle size={15} aria-hidden /> Fiches partielles : des filtres sont actifs, certains colis manquent.
          <button type="button" className="dl-text-btn" onClick={onClearFilters}>Effacer les filtres</button>
        </p>
      )}
      {sheets.map((sheet) => {
        const { driver, orders, groups, shared } = sheet;
        const total = sumAmount(orders);
        const fees = orders.reduce((sum, order) => sum + Number(order.deliveryFee || 0), 0);
        const starts = groups.map((_, i) => groups.slice(0, i).reduce((sum, group) => sum + group.orders.length, 1));
        return (
          <article key={driver.id} id={`sheet-${driver.id}`} className="delivery-sheet">
            <header className="sheet-header">
              <i className="dl-avatar" aria-hidden>{getInitials(driver.name)}</i>
              <div>
                <h2>{driver.name}</h2>
                <p>{dateLabel}{driver.phone && <> · <Phone size={12} aria-hidden /> {driver.phone}</>}</p>
              </div>
              <div className="dl-panel-actions no-print">
                <button type="button" className="dl-btn" onClick={() => exportWord([sheet])}><Download size={15} aria-hidden /> Word</button>
                <button type="button" className="dl-btn" onClick={() => print(driver.id)}><Printer size={15} aria-hidden /> Imprimer</button>
              </div>
            </header>
            {groups.map((group, i) => (
              <section key={group.commune}>
                <h3 className="sheet-commune"><MapPin size={13} aria-hidden /> {group.commune} <span>{group.orders.length}</span></h3>
                <SheetTable orders={group.orders} startIndex={starts[i]} />
              </section>
            ))}
            {shared.length > 0 && (
              <section>
                <h3 className="sheet-commune is-shared">
                  <Share2 size={13} aria-hidden /> Colis BJ partagés avec toute l&apos;équipe <span>{shared.length}</span>
                  <em>non comptés dans le total</em>
                </h3>
                <SheetTable orders={shared} startIndex={1} />
              </section>
            )}
            <footer className="sheet-footer">
              <div><span>Colis</span><strong>{orders.length}</strong></div>
              <div><span>Produits</span><strong>{formatPrice(total - fees)}</strong></div>
              <div><span>Livraison</span><strong>{formatPrice(fees)}</strong></div>
              <div className="is-total"><span>Total à encaisser</span><strong>{formatPrice(total)}</strong></div>
            </footer>
          </article>
        );
      })}
      <p className="dl-foot no-print">{plural(sheets.length, "fiche")} · {plural(sheets.reduce((sum, sheet) => sum + sheet.orders.length, 0), "colis", "colis")}</p>
    </div>
  );
}
