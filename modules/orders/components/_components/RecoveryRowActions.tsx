"use client";

// Actions d'une ligne de la page « Commandes récupérées » : modifier ou retirer.

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/components/Toast";
import { clearOrderRecovery } from "@/modules/orders/actions/recovery-actions";
import RecoveryModal from "./RecoveryModal";

const buttonStyle: React.CSSProperties = {
  height: 30,
  padding: "0 10px",
  fontSize: 12,
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
};

export default function RecoveryRowActions({
  order,
}: {
  order: { id: string; ref: string | null; customerName: string; commercialName: string | null };
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const label = order.ref || order.customerName;

  const remove = () => {
    if (!window.confirm(`Retirer ${label} des commandes récupérées ?\n\nLa commande n'est pas supprimée et garde son statut actuel. Le retrait sera noté dans son historique.`)) return;
    startTransition(async () => {
      try {
        const result = await clearOrderRecovery(order.id);
        if (!result.success) {
          showToast(result.error, "error");
          return;
        }
        showToast(`${label} retirée des commandes récupérées.`, "success");
        router.refresh();
      } catch {
        showToast("Le retrait n'a pas pu être enregistré. Réessayez.", "error");
      }
    });
  };

  return (
    <>
      <div style={{ display: "flex", gap: 6 }}>
        <button type="button" className="btn-secondary" style={buttonStyle} onClick={() => setEditing(true)} disabled={isPending} aria-label={`Modifier la récupération de ${label}`}>
          <Pencil size={13} /> Modifier
        </button>
        <button type="button" className="btn-secondary" style={{ ...buttonStyle, color: "var(--red, #DC2626)" }} onClick={remove} disabled={isPending} aria-label={`Retirer ${label} des commandes récupérées`}>
          <Trash2 size={13} /> {isPending ? "Retrait…" : "Retirer"}
        </button>
      </div>
      {editing && <RecoveryModal order={order} onClose={() => setEditing(false)} onSaved={() => router.refresh()} />}
    </>
  );
}
