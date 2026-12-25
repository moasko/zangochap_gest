"use client";

// T-029 : déclarer, corriger ou retirer la récupération d'une commande
// retournée ou reprogrammée par un commercial.

import React, { useEffect, useState, useTransition } from "react";
import { AlertTriangle, Check, RotateCcw, Trash2 } from "lucide-react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { reloadOnStaleServerAction } from "@/lib/stale-server-action";
import { ConfirmDialog, useDialogKeys } from "@/app/zangochap-manager/admin/delivery/DeliveryDialogs";
import { RECOVERY_NOTE_MAX, type RelaunchPlan } from "../../recovery";
import {
  clearOrderRecovery,
  getOrderRecovery,
  saveOrderRecovery,
  type RecoveryCommercial,
  type RecoveryInfo,
} from "../../actions/recovery-actions";
import "@/app/zangochap-manager/admin/delivery/delivery-screen.css";
import "../recovered/recovered.css";

/** Actions remplaçables pour l'aperçu local fictif ; par défaut les Server Actions. */
export type RecoveryModalActions = {
  get?: typeof getOrderRecovery;
  save?: typeof saveOrderRecovery;
  clear?: typeof clearOrderRecovery;
};

function dayInput(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function todayInput() {
  return dayInput(new Date());
}

/** Demain, sauf le dimanche (reporté au lundi). */
function nextDeliveryInput() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return dayInput(date);
}

export default function RecoveryModal({
  order,
  onClose,
  onSaved,
  actions,
}: {
  order: { id: string; ref?: string | null; customerName?: string | null; commercialName?: string | null };
  onClose: () => void;
  onSaved?: () => void;
  actions?: RecoveryModalActions;
}) {
  const getAction = actions?.get ?? getOrderRecovery;
  const saveAction = actions?.save ?? saveOrderRecovery;
  const clearAction = actions?.clear ?? clearOrderRecovery;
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
  const [plan, setPlan] = useState<RelaunchPlan | null>(null);
  const [deliveryDate, setDeliveryDate] = useState(nextDeliveryInput());
  const [askClear, setAskClear] = useState(false);
  // Augmenté pour relire la commande sans fermer la fenêtre.
  const [version, setVersion] = useState(0);
  // Retirée sans être encore ressaisie : la liste est relue à la fermeture, pas pendant la saisie.
  const [clearedHere, setClearedHere] = useState(false);
  const close = () => {
    if (clearedHere) onSaved?.();
    onClose();
  };
  useDialogKeys(close, isPending || askClear);
  // Déjà saisie : seuls un administrateur ou un développeur peuvent la changer.
  const readOnly = Boolean(recovery) && !canManage;
  const relaunch = !recovery && plan?.mode === "relaunch";
  const blocked = !recovery && plan?.mode === "blocked";
  // Récupération déjà saisie, mais la commande est revenue (ou date d'avant la relance automatique).
  const needsNewRecovery = Boolean(recovery) && plan?.mode === "relaunch";

  useEffect(() => {
    let cancelled = false;
    getAction(order.id)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setLoadError(result.error);
          return;
        }
        setCommercials(result.commercials);
        setRecovery(result.recovery);
        setCanManage(result.canManage);
        setPlan(result.plan);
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
  }, [order.id, version, getAction]);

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
    if (relaunch && !deliveryDate) {
      showToast("Choisissez la nouvelle date de livraison.", "error");
      return;
    }
    startTransition(async () => {
      try {
        const result = await saveAction(order.id, { commercialId, interventionDate, note, deliveryDate: relaunch ? deliveryDate : null });
        if (!result.success) {
          showToast(result.error, "error");
          return;
        }
        finish(result.relaunched ? `${order.ref || "Commande"} relancée : collecte et emballage à refaire` : result.changed ? "Récupération enregistrée" : "Aucun changement à enregistrer.");
      } catch (error: unknown) {
        if (reloadOnStaleServerAction(error)) return;
        showToast("La récupération n'a pas pu être enregistrée. Réessayez.", "error");
      }
    });
  };

  const clear = () => {
    startTransition(async () => {
      try {
        const result = await clearAction(order.id);
        if (!result.success) {
          showToast(result.error, "error");
          return;
        }
        setAskClear(false);
        if (!needsNewRecovery) {
          finish("Récupération retirée");
          return;
        }
        // La commande est revenue : la fenêtre reste ouverte pour la relancer tout de suite.
        setLoaded(false);
        setInterventionDate(todayInput());
        setNote("");
        setClearedHere(true);
        setVersion((value) => value + 1);
      } catch (error: unknown) {
        if (reloadOnStaleServerAction(error)) return;
        showToast("Le retrait n'a pas pu être enregistré. Réessayez.", "error");
      }
    });
  };

  return (
    <>
      <Modal
        isOpen
        onClose={isPending ? () => undefined : close}
        className="dl-modal rec-modal"
        title={`${recovery ? "Récupération de" : "Récupérer"} ${order.ref || "la commande"}`}
        footer={
          <>
            {recovery && canManage && !needsNewRecovery && (
              <button type="button" className="dl-btn is-danger dl-push-left" onClick={() => setAskClear(true)} disabled={isPending}>
                <Trash2 size={15} aria-hidden /> Retirer
              </button>
            )}
            <button type="button" className="dl-btn" onClick={close} disabled={isPending}>Fermer</button>
            {!readOnly && !blocked && !loadError && (
              <button type="button" className={`dl-btn${needsNewRecovery ? "" : " is-primary"}`} onClick={save} disabled={isPending || !loaded}>
                <Check size={15} aria-hidden /> {isPending ? "Enregistrement…" : relaunch ? "Récupérer et relancer" : needsNewRecovery ? "Corriger seulement" : "Enregistrer"}
              </button>
            )}
            {needsNewRecovery && canManage && (
              <button type="button" className="dl-btn is-primary" onClick={() => setAskClear(true)} disabled={isPending}>
                <RotateCcw size={15} aria-hidden /> Retirer et relancer
              </button>
            )}
          </>
        }
      >
        <p className="dl-modal-intro">
          {order.customerName || "Client sans nom"}{order.commercialName ? ` · vendue par ${order.commercialName}` : ""}
        </p>

        {loadError && <p className="rec-modal-error" role="alert">{loadError}</p>}
        {!loaded && !loadError && <p className="dl-modal-intro">Chargement…</p>}
        {loaded && blocked && <p className="rec-modal-error" role="alert">{plan?.reason}</p>}

        {loaded && !blocked && (
          <>
            {relaunch && (
              <p className="dl-modal-text">
                <strong>La commande repart avec la même référence.</strong> Collecte, emballage et étiquette sont à refaire, et le livreur à réattribuer. Articles, prix et historique sont conservés.
              </p>
            )}
            {!recovery && plan?.mode === "note" && <p className="dl-notice">{plan.reason}</p>}
            {needsNewRecovery && (
              <p className="dl-notice">
                <AlertTriangle size={15} aria-hidden />
                <span>Cette commande n&apos;est pas livrée. {canManage ? "« Retirer et relancer » efface cette récupération, puis vous permet d'en saisir une nouvelle." : "Pour la relancer, un administrateur doit d'abord retirer cette récupération."}</span>
              </p>
            )}
            {readOnly && <p className="dl-notice">Déjà saisie : seul un administrateur peut la modifier ou la retirer.</p>}
            <label className="dl-field">
              Commercial qui a rappelé le client
              <select value={commercialId} onChange={(event) => setCommercialId(event.target.value)} disabled={isPending || readOnly}>
                <option value="">Choisir…</option>
                {commercials.map((commercial) => <option key={commercial.id} value={commercial.id}>{commercial.name}</option>)}
              </select>
            </label>
            <div className="rec-modal-dates">
              <label className="dl-field">
                Date de l&apos;intervention
                <input type="date" value={interventionDate} max={todayInput()} onChange={(event) => setInterventionDate(event.target.value)} disabled={isPending || readOnly} />
              </label>
              {relaunch && (
                <label className="dl-field">
                  Nouvelle date de livraison
                  <input type="date" value={deliveryDate} min={todayInput()} onChange={(event) => setDeliveryDate(event.target.value)} disabled={isPending} />
                </label>
              )}
            </div>
            <label className="dl-field">
              Commentaire (facultatif)
              <textarea rows={3} maxLength={RECOVERY_NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} disabled={isPending || readOnly} placeholder="Ex. : client rappelé, nouvelle date convenue" />
            </label>
            <p className="dl-modal-hint">
              La commande compte comme récupérée une fois livrée.
              {recovery && ` Saisie par ${recovery.createdByName || "—"}${recovery.updatedByName && recovery.updatedByName !== recovery.createdByName ? `, modifiée par ${recovery.updatedByName}` : ""}, le ${new Date(recovery.updatedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.`}
            </p>
          </>
        )}
      </Modal>
      {askClear && (
        <ConfirmDialog
          title={needsNewRecovery ? "Retirer puis relancer ?" : "Retirer cette récupération ?"}
          message={needsNewRecovery
            ? "La récupération actuelle est retirée tout de suite et notée dans l'historique. Vous saisirez ensuite la nouvelle, avec sa date de livraison."
            : "La commande garde son statut. Le retrait est noté dans son historique."}
          confirmLabel="Retirer" danger busy={isPending} onClose={() => setAskClear(false)} onConfirm={clear}
        />
      )}
    </>
  );
}
