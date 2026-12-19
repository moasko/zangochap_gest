"use client";

// T-029 : déclarer, corriger ou retirer la récupération d'une commande
// retournée ou reprogrammée par un commercial.

import React, { useEffect, useState, useTransition } from "react";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { RECOVERY_NOTE_MAX } from "../../recovery";
import {
  clearOrderRecovery,
  getOrderRecovery,
  saveOrderRecovery,
  type RecoveryCommercial,
  type RecoveryInfo,
} from "../../actions/recovery-actions";

function todayInput() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function RecoveryModal({
  order,
  onClose,
  onSaved,
}: {
  order: { id: string; ref?: string | null; customerName?: string | null; commercialName?: string | null };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const [commercials, setCommercials] = useState<RecoveryCommercial[]>([]);
  const [commercialId, setCommercialId] = useState("");
  const [interventionDate, setInterventionDate] = useState(todayInput());
  const [note, setNote] = useState("");
  const [canManage, setCanManage] = useState(false);
  // Déjà saisie : seuls un administrateur ou un développeur peuvent la changer.
  const readOnly = Boolean(recovery) && !canManage;

  useEffect(() => {
    let cancelled = false;
    getOrderRecovery(order.id)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setLoadError(result.error);
          return;
        }
        setCommercials(result.commercials);
        setRecovery(result.recovery);
        setCanManage(result.canManage);
        if (result.recovery) {
          setCommercialId(result.recovery.commercialId || "");
          setInterventionDate(result.recovery.interventionAt.slice(0, 10));
          setNote(result.recovery.note || "");
        } else {
          setCommercialId(result.orderCommercialId && result.commercials.some((c) => c.id === result.orderCommercialId) ? result.orderCommercialId : "");
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Impossible de charger la commande.");
      });
    return () => { cancelled = true; };
  }, [order.id]);

  const finish = (message: string) => {
    showToast(message, "success");
    onSaved?.();
    onClose();
  };

  const save = () => {
    if (!commercialId) {
      showToast("Choisissez le commercial qui a récupéré la commande.", "error");
      return;
    }
    startTransition(async () => {
      const result = await saveOrderRecovery(order.id, { commercialId, interventionDate, note });
      if (!result.success) {
        showToast(result.error, "error");
        return;
      }
      finish(result.changed ? "Récupération enregistrée ✓" : "Aucun changement à enregistrer.");
    });
  };

  const clear = () => {
    if (!window.confirm("Retirer la récupération de cette commande ? Le retrait sera noté dans l'historique.")) return;
    startTransition(async () => {
      const result = await clearOrderRecovery(order.id);
      if (!result.success) {
        showToast(result.error, "error");
        return;
      }
      finish("Récupération retirée.");
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <RotateCcw size={18} /> Commande récupérée · {order.ref || ""}
        </span>
      }
      footer={
        <>
          {recovery && canManage && (
            <button type="button" className="btn-secondary" onClick={clear} disabled={isPending} style={{ marginRight: "auto", color: "var(--red, #DC2626)" }}>
              <Trash2 size={14} /> Retirer
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isPending}>Fermer</button>
          {!readOnly && (
            <button type="button" className="btn-orange" onClick={save} disabled={isPending || !loaded}>
              <Check size={14} /> {isPending ? "Enregistrement..." : "Enregistrer"}
            </button>
          )}
        </>
      }
    >
      <div style={{ display: "grid", gap: 14 }}>
        <div style={{ fontSize: 13, color: "var(--brown-soft, #6b4838)" }}>
          Client : <strong style={{ color: "var(--ink, #1A1410)" }}>{order.customerName || "—"}</strong>
          {order.commercialName ? <> · Commercial de la commande : <strong style={{ color: "var(--ink, #1A1410)" }}>{order.commercialName}</strong></> : null}
          <br />
          Indiquez le commercial qui a rappelé le client. La commande comptera comme récupérée quand elle sera livrée.
        </div>

        {loadError && <div style={{ color: "var(--red, #DC2626)", fontWeight: 700 }}>{loadError}</div>}
        {!loaded && !loadError && <div style={{ fontSize: 13 }}>Chargement…</div>}

        {loaded && (
          <>
            {readOnly && <div style={{ fontSize: 13, fontWeight: 700 }}>Récupération déjà saisie : seul un administrateur peut la modifier ou la retirer.</div>}
            <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}>
              Commercial intervenant
              <select className="field-input" value={commercialId} onChange={(event) => setCommercialId(event.target.value)} disabled={isPending || readOnly}>
                <option value="">Choisir…</option>
                {commercials.map((commercial) => <option key={commercial.id} value={commercial.id}>{commercial.name}</option>)}
              </select>
            </label>
            <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}>
              Date de l&apos;intervention
              <input type="date" className="field-input" value={interventionDate} max={todayInput()} onChange={(event) => setInterventionDate(event.target.value)} disabled={isPending || readOnly} />
            </label>
            <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 700 }}>
              Commentaire (facultatif)
              <textarea className="field-input" rows={3} maxLength={RECOVERY_NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} disabled={isPending || readOnly} placeholder="Ex. : client rappelé, nouvelle date de livraison convenue" />
            </label>
            {recovery && (
              <div style={{ fontSize: 11, color: "var(--brown-soft, #6b4838)" }}>
                Saisie par {recovery.createdByName || "—"}
                {recovery.updatedByName && recovery.updatedByName !== recovery.createdByName ? `, modifiée par ${recovery.updatedByName}` : ""}
                , dernière modification le {new Date(recovery.updatedAt).toLocaleString("fr-FR")}.
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
