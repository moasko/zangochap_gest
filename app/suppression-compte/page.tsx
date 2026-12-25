import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_CONTACT, LegalPage, LegalSection } from "@/components/public/LegalPage";
import { SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `Supprimer mon compte et mes données — ${SITE_NAME}`,
  description: `Comment demander la suppression de votre compte ${SITE_NAME} ou de certaines de vos données, et ce qui est supprimé ou conservé.`,
  alternates: { canonical: "/suppression-compte" },
};

const mailto = (subject: string, body: string) =>
  `mailto:${LEGAL_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

const ACCOUNT_MAIL = mailto(
  "Suppression de mon compte Zangochap",
  "Bonjour,\n\nJe demande la suppression de mon compte Zangochap et des données associées.\n\nNom :\nNuméro de téléphone du compte :\n",
);
const DATA_MAIL = mailto(
  "Suppression de certaines de mes données",
  "Bonjour,\n\nJe souhaite garder mon compte, mais faire supprimer les données suivantes :\n\n\nNom :\nNuméro de téléphone du compte :\n",
);

const BUTTON = "mt-2 inline-flex min-h-12 items-center justify-center rounded-md bg-[#1A1614] px-6 py-3 text-[15px] font-semibold text-white no-underline transition-colors hover:bg-[#3D3733]";

export default function AccountDeletionPage() {
  return (
    <LegalPage
      title="Supprimer mon compte et mes données"
      intro="Vous pouvez demander à tout moment la suppression de votre compte Zangochap, créé sur le site ou dans l’application mobile zangochap, ou seulement de certaines données."
      updatedAt="25 décembre 2026"
    >
      <LegalSection title="Supprimer mon compte" id="compte">
        <ol>
          <li>
            Écrivez à <a href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</a> ou appelez le <a href={`tel:${LEGAL_CONTACT.phone}`}>{LEGAL_CONTACT.phoneLabel}</a>.
          </li>
          <li>Indiquez votre nom et le numéro de téléphone de votre compte. Ne nous envoyez jamais votre mot de passe.</li>
          <li>Nous vous contactons à ce numéro pour vérifier que la demande vient bien de vous.</li>
          <li>Votre compte est supprimé dans un délai de 30 jours au maximum après cette vérification.</li>
        </ol>
        <a href={ACCOUNT_MAIL} className={BUTTON} style={{ color: "#fff", textDecoration: "none" }}>
          Demander la suppression par e-mail
        </a>
      </LegalSection>

      <LegalSection title="Supprimer certaines données sans fermer mon compte" id="donnees">
        <p>Vous pouvez par exemple faire retirer un second numéro de téléphone ou votre identifiant de notification. Précisez dans votre message ce que vous voulez supprimer.</p>
        <p>
          <a href={DATA_MAIL}>Demander la suppression de certaines données</a>
        </p>
      </LegalSection>

      <LegalSection title="Ce qui est supprimé">
        <ul>
          <li>votre compte : nom, téléphone, adresse e-mail et mot de passe ;</li>
          <li>les identifiants de notification et d&apos;appareil liés à votre compte.</li>
        </ul>
        <p>Vos favoris, vos adresses enregistrées et votre panier dans l&apos;application sont stockés sur votre téléphone : désinstallez l&apos;application pour les effacer.</p>
      </LegalSection>

      <LegalSection title="Ce qui est conservé">
        <p>
          Les informations des commandes déjà passées (nom, téléphone, adresse de livraison, articles et montants) peuvent être conservées le temps exigé par nos obligations comptables et légales, ou pour traiter un litige. Elles ne servent plus à vous envoyer des offres.
        </p>
        <p>Si une commande est en cours, la suppression est effectuée une fois celle-ci terminée.</p>
      </LegalSection>

      <LegalSection title="En savoir plus">
        <p>
          Consultez notre <Link href="/politique-confidentialite">politique de confidentialité</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
