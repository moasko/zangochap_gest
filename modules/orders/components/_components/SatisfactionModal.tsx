"use client";

// T-027 : saisie de la satisfaction du client, produit par produit, sur une
// commande livrée. Une ligne sans réponse n'est pas envoyée ; une ligne déjà
// renseignée peut être corrigée (l'ancienne réponse reste dans l'historique).

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { Check, Smile, ThumbsDown, ThumbsUp } from "lucide-react";
import Modal from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { getImageUrl } from "@/lib/utils";
import { SATISFACTION_COMMENT_MAX } from "../../satisfaction";
import {
  getOrderSatisfaction,
  saveOrderSatisfaction,
  type SatisfactionLine,
} from "../../actions/satisfaction-actions";

type Answer = { satisfied: boolean | null; comment: string };

export default function SatisfactionModal({
  order,
  onClose,
  onSaved,
}: {
  order: { id: string; ref?: string | null; customerName?: string | null; customerPhone?: string | null };
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [lines, setLines] = useState<SatisfactionLine[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});

  useEffect(() => {
    let cancelled = false;
    getOrderSatisfaction(order.id)
      .then((result) => {
        if (cancelled) return;
        if (!result.success) {
          setLoadError(result.error);
          return;
        }
        setLines(result.lines);
        setAnswers(Object.fromEntries(result.lines.map((line) => [line.orderItemId, {
          satisfied: line.satisfaction?.satisfied ?? null,
          comment: line.satisfaction?.comment ?? "",
        }])));
      })
      .catch(() => {
        if (!cancelled) setLoadError("Impossible de charger les produits de la commande.");
      });
    return () => { cancelled = true; };
  }, [order.id]);

  const deliveredLines = useMemo(() => (lines || []).filter((line) => line.isDelivered), [lines]);
  const answeredCount = deliveredLines.filter((line) => answers[line.orderItemId]?.satisfied !== null && answers[line.orderItemId]?.satisfied !== undefined).length;

  const setAnswer = (orderItemId: string, patch: Partial<Answer>) => {
    setAnswers((current) => ({ ...current, [orderItemId]: { ...current[orderItemId], ...patch } }));
  };

  const markAll = (satisfied: boolean) => {
    setAnswers((current) => {
      const next = { ...current };
      for (const line of deliveredLines) next[line.orderItemId] = { ...next[line.orderItemId], satisfied };
      return next;
    });
  };

  const save = () => {
    const entries = deliveredLines
      .filter((line) => typeof answers[line.orderItemId]?.satisfied === "boolean")
      .map((line) => ({
        orderItemId: line.orderItemId,
        satisfied: answers[line.orderItemId].satisfied as boolean,
        comment: answers[line.orderItemId].comment,
      }));
    if (entries.length === 0) {
      showToast("Choisissez Satisfait ou Non satisfait pour au moins un produit.", "error");
      return;
    }
    startTransition(async () => {
      const result = await saveOrderSatisfaction(order.id, entries);
      if (!result.success) {
        showToast(result.error, "error");
        return;
      }
      showToast(result.saved > 0 ? `Satisfaction enregistrée (${result.saved} produit${result.saved > 1 ? "s" : ""}) ✓` : "Aucun changement à enregistrer.", "success");
      onSaved?.();
      onClose();
    });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      large
      title={
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Smile size={18} /> Satisfaction client · {order.ref || ""}
        </span>
      }
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isPending}>Fermer</button>
          <button type="button" className="btn-orange" onClick={save} disabled={isPending || !lines || answeredCount === 0}>
            <Check size={14} /> {isPending ? "Enregistrement..." : "Enregistrer"}
          </button>
        </>
      }
    >
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ fontSize: 13, color: "var(--brown-soft, #6b4838)" }}>
          Client : <strong style={{ color: "var(--ink, #1A1410)" }}>{order.customerName || "—"}</strong>
          {order.customerPhone ? <> · {order.customerPhone}</> : null}
          <br />
          Pour chaque produit dont le client a parlé, choisissez sa réponse. Les produits laissés sans réponse ne sont pas enregistrés.
        </div>

        {loadError && <div className="satisfaction-error" style={{ color: "var(--red, #DC2626)", fontWeight: 700 }}>{loadError}</div>}
        {!lines && !loadError && <div style={{ fontSize: 13 }}>Chargement des produits…</div>}

        {deliveredLines.length > 1 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn-secondary" onClick={() => markAll(true)} disabled={isPending}>
              <ThumbsUp size={14} /> Tous satisfaits
            </button>
            <button type="button" className="btn-secondary" onClick={() => markAll(false)} disabled={isPending}>
              <ThumbsDown size={14} /> Tous non satisfaits
            </button>
          </div>
        )}

        {lines?.map((line) => {
          const answer = answers[line.orderItemId] || { satisfied: null, comment: "" };
          const disabled = !line.isDelivered || isPending;
          const image = line.image ? getImageUrl(line.image) : null;
          return (
            <div
              key={line.orderItemId}
              style={{
                border: "1px solid var(--line, #E8DED4)",
                borderRadius: 10,
                padding: 12,
                display: "grid",
                gap: 8,
                opacity: line.isDelivered ? 1 : 0.55,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {image ? (
                  // Domaine R2 dynamique : next/image exigerait une config remotePatterns.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover" }} />
                ) : null}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{line.name}</div>
                  <div style={{ fontSize: 11, color: "var(--brown-soft, #6b4838)" }}>
                    {[line.size, line.color].filter(Boolean).join(" · ")} · Qté {line.qty}
                    {line.isGift ? " · Cadeau" : ""}
                    {!line.isDelivered ? " · Non livré" : ""}
                  </div>
                  {line.satisfaction && (
                    <div style={{ fontSize: 11, color: "var(--brown-soft, #6b4838)" }}>
                      Saisi par <strong>{line.satisfaction.authorName || "—"}</strong>, le {new Date(line.satisfaction.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                      {line.satisfaction.updatedByName && (
                        <>
                          <br />
                          Modifié par <strong>{line.satisfaction.updatedByName}</strong>, le {new Date(line.satisfaction.updatedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
                        </>
                      )}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 6 }} role="group" aria-label={`Satisfaction pour ${line.name}`}>
                  <button
                    type="button"
                    className={answer.satisfied === true ? "btn-orange" : "btn-secondary"}
                    aria-pressed={answer.satisfied === true}
                    onClick={() => setAnswer(line.orderItemId, { satisfied: answer.satisfied === true ? null : true })}
                    disabled={disabled}
                  >
                    <ThumbsUp size={14} /> Satisfait
                  </button>
                  <button
                    type="button"
                    className={answer.satisfied === false ? "btn-orange" : "btn-secondary"}
                    aria-pressed={answer.satisfied === false}
                    onClick={() => setAnswer(line.orderItemId, { satisfied: answer.satisfied === false ? null : false })}
                    disabled={disabled}
                  >
                    <ThumbsDown size={14} /> Non satisfait
                  </button>
                </div>
              </div>
              {answer.satisfied !== null && line.isDelivered && (
                <textarea
                  className="field-input"
                  rows={2}
                  maxLength={SATISFACTION_COMMENT_MAX}
                  placeholder={answer.satisfied ? "Commentaire (facultatif)" : "Motif du mécontentement (conseillé)"}
                  value={answer.comment}
                  onChange={(event) => setAnswer(line.orderItemId, { comment: event.target.value })}
                  disabled={isPending}
                />
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
