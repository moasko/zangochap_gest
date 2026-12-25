import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_CONTACT, LegalPage, LegalSection } from "@/components/public/LegalPage";
import { SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `Politique de confidentialité — ${SITE_NAME}`,
  description: `Quelles données ${SITE_NAME} collecte sur son site et son application mobile, pourquoi, et comment les faire corriger ou supprimer.`,
  alternates: { canonical: "/politique-confidentialite" },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      intro="Cette page explique quelles données Zangochap collecte sur son site et dans son application mobile, à quoi elles servent, et comment les faire corriger ou supprimer."
      updatedAt="25 décembre 2026"
    >
      <LegalSection title="Qui est responsable de vos données">
        <p>
          Zangochap, boutique de mode en ligne en Côte d&apos;Ivoire, est responsable des données décrites ici. Pour toute question :{" "}
          <a href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</a> ou <a href={`tel:${LEGAL_CONTACT.phone}`}>{LEGAL_CONTACT.phoneLabel}</a>.
        </p>
      </LegalSection>

      <LegalSection title="Les données que nous collectons">
        <ul>
          <li><strong>Votre compte :</strong> nom, numéro de téléphone, adresse e-mail et mot de passe. Le mot de passe est conservé sous forme chiffrée (hachée) : nous ne pouvons pas le lire.</li>
          <li><strong>Vos commandes :</strong> nom, numéros de téléphone, commune, adresse et repère de livraison, articles, montants, statut et échanges liés à la commande.</li>
          <li><strong>Le paiement :</strong> le mode de paiement utilisé et, en cas d&apos;acompte par Mobile Money, le numéro d&apos;envoi et la référence de la transaction. Nous ne collectons pas de numéro de carte bancaire.</li>
          <li><strong>L&apos;application mobile :</strong> un identifiant de notification si vous acceptez les notifications, un identifiant d&apos;appareil conservé sous forme hachée, la version de l&apos;application et, le cas échéant, le code du conseiller qui vous a invité.</li>
          <li><strong>La navigation sur le site :</strong> des cookies nécessaires à la connexion et des statistiques de visite.</li>
        </ul>
        <p>L&apos;application n&apos;accède pas à votre position GPS, à vos contacts ni à vos photos. Vos favoris et vos recherches récentes restent sur votre téléphone.</p>
      </LegalSection>

      <LegalSection title="À quoi elles servent">
        <ul>
          <li>préparer, confirmer, livrer et suivre vos commandes ;</li>
          <li>gérer votre compte et répondre à vos demandes ;</li>
          <li>vous informer de l&apos;avancement de vos commandes et, si vous l&apos;acceptez, de nos offres ;</li>
          <li>prévenir la fraude, tenir notre comptabilité et améliorer nos services.</li>
        </ul>
        <p>Vous pouvez désactiver les notifications à tout moment dans l&apos;application ou dans les réglages de votre téléphone.</p>
      </LegalSection>

      <LegalSection title="Qui peut y accéder">
        <p>Nous ne vendons pas vos données. Y accèdent uniquement, pour les besoins décrits plus haut :</p>
        <ul>
          <li>nos équipes et les livreurs chargés de votre commande ;</li>
          <li>nos prestataires techniques : hébergement du site et des données, envoi des notifications (Expo, Google Firebase, Apple) et messages WhatsApp (Meta) ;</li>
          <li>nos outils de mesure sur le site : Google Analytics et, lorsqu&apos;il est activé, le pixel Meta ;</li>
          <li>les autorités, lorsque la loi nous y oblige.</li>
        </ul>
        <p>Certains de ces prestataires peuvent traiter des données en dehors de la Côte d&apos;Ivoire.</p>
      </LegalSection>

      <LegalSection title="Combien de temps nous les gardons">
        <p>
          Les données de votre compte sont conservées tant que celui-ci existe. Les données de commande sont conservées le temps nécessaire à la livraison, au service après-vente et à nos obligations comptables et légales.
        </p>
      </LegalSection>

      <LegalSection title="Comment elles sont protégées">
        <p>Les échanges avec le site et l&apos;application sont chiffrés (HTTPS) et l&apos;accès à nos outils internes est réservé aux personnes autorisées.</p>
      </LegalSection>

      <LegalSection title="Vos droits">
        <p>
          Conformément à la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel, vous pouvez demander à consulter, corriger ou supprimer vos données, ou vous opposer à leur utilisation. Écrivez-nous à{" "}
          <a href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</a>.
        </p>
        <p>
          Pour supprimer votre compte, suivez la page <Link href="/suppression-compte">Supprimer mon compte et mes données</Link>. Vous pouvez aussi saisir l&apos;ARTCI, l&apos;autorité ivoirienne de protection des données.
        </p>
      </LegalSection>

      <LegalSection title="Modifications">
        <p>Si cette politique change, la nouvelle version sera publiée sur cette page avec sa date de mise à jour.</p>
      </LegalSection>
    </LegalPage>
  );
}
