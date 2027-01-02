# Journal de mémoire IA

## 2027-01-02 — App Emballage (`zangochap_packing`) et API `packing/v1` (local, non publiées)

- Nouvelle app Android au style de l'app livreurs, mêmes fonctions que `/zangochap-manager/logistics/packing`. Aucune migration.
- API : `app/api/packing/v1/*`, règles dans `modules/packing-app/{auth,api,live}.ts`. Elle délègue aux actions de la page web. Jeton d'audience `PACKING_APP_AUDIENCE`.
- `/live` : commandes modifiées (`Order.updatedAt`), stock bougé (`StockMovement`) et présence des emballeurs (mémoire du processus). Demandé toutes les 2,5 s. Verrou par commande en mémoire : suppose un seul processus Next.
- `getPackingOrders` accepte des limites facultatives (statuts, recherche, nombre, identifiants) ; la page web est inchangée.
- « Tout » et longues périodes : 400 commandes ouvertes et 200 emballées les plus récentes, le reste par la recherche.
- Galerie et envoi de photos : refusés au rôle packing par `modules/media/actions` ; sur la page web les boutons s'affichent mais échouent, l'app les masque.
- Essais : API simulée seulement (`npm run demo:api`, port 3198).

## 2027-01-02 — App livreurs 1.1.0 refaite (`zangochap_rider`, local, non publiée)

- Aucun changement d'API ni de base. Expo 58.1.5, React Native 0.88.2. Permission micro retirée.
- File d'envoi (`features/offline/lib/flush.ts`) : si elle était vide au premier passage, `running` n'était jamais libéré et plus aucune livraison ne partait. Reproduit sur l'ancien code avec l'API simulée, corrigé. L'envoi est tenté même si Android annonce « internet injoignable ». Une livraison envoyée ne réapparaît plus avant la réponse du serveur (`lib/apply-entries.ts`).
- Actions en file et cache rattachés au livreur (téléphone partagé). Confirmation bloquée tant que la photo se prépare.
- Ordre d'affichage d'une commande : référence, lieu, client. Preuve non obligatoire : l'app ne le mentionne pas.
- Ordre de tournée au choix (commune ou arrêt), monnaie à rendre, deux numéros dans un même champ, retards visibles par défaut.
- Style : fond gris clair, cartes blanches, orange de marque, coins peu arrondis, sans ombre (`shared/theme/tokens.ts`).
- Essais sans production : `npm run demo:api` (port 3199, données fictives).
- Reste : notifications push inactives tant que `com.zangochap.livreur` n'est pas dans Firebase et sur EAS.

## 2027-01-01 — Une seule commande par client et par jour

- Demande du propriétaire : les commerciaux enregistraient plusieurs fois le même client le même jour. `modules/orders/helpers/same-day-order.ts` refuse toute nouvelle commande si le numéro (principal ou second) en a déjà une créée aujourd'hui, heure d'Abidjan. Vaut pour le back-office, le site et l'application, quels que soient les articles et le rôle.
- Autorisés : échange et reprogrammation (reconnue à la référence REPRO posée par le serveur, pas au type choisi à l'écran). Une commande annulée ou supprimée, et les références ECHANGE / REPRO du jour, ne bloquent pas.
- Contrôle avant toute écriture, puis sous verrou `pg_advisory_xact_lock` par numéro dans la transaction (deux commerciaux en même temps). Le personnel voit la référence, l'heure et le commercial ; le public un message neutre.
- L'ancien contrôle des expéditions identiques reste, pour le cas d'une reprogrammation du jour. L'import de fichiers n'est pas concerné. Simulation en lecture seule sur 90 jours : 379 commandes auraient été refusées sur 16 930, dont 92 où les deux ont été livrées.

## 2026-12-28 — Codes promo : site et application seulement

- Demande du propriétaire : une commande créée par le personnel (nouvelle vente, duplication, échange, reprogrammation) ne reçoit plus aucun code promo ni remise automatique.
- `NewOrderClient.tsx` ne cherche plus de remise automatique. Côté serveur, `createOrder` refuse un code promo (page restée ouverte) et `createOrderWithContext` le retire, avec sa remise, si la commande n'est pas `source: public`. Site (`public-checkout.ts`) et application (`mobile-api/orders.ts`) inchangés ; leur remise reste quand le call center confirme la commande.
- Contrôle : fin de `scripts/test-order-exchanges.mjs`. Les commandes déjà créées ne sont pas modifiées.

## 2026-12-26 — Écran Livraisons : retour à l'ancienne interface

- Demande du client : il préfère l'interface d'avant le 25/12 sur `admin/delivery`. `AdminDeliveryClient.tsx` et `admin-delivery-client.css` repris du commit `d90c891` ; `DeliveryList`, `DeliveryBoard`, `DeliverySheets`, `DeliveryArchives` supprimés (dans l'historique : `f9d4ecb`). Planning, Commandes récupérées et Corrections ne changent pas.
- Calculs corrigés le 25/12 gardés (`delivery-utils.ts`) : colis BJ partagés hors du total à encaisser, texte client échappé dans Word, archives au jour réel de clôture avec le montant reçu, report réservé aux colis emballés ou en livraison, recherche par téléphone.
- `delivery-screen.css`, `DeliveryDialogs.tsx` et `delivery-utils.ts` restent utilisés par d'autres pages : ne pas les supprimer.
- Disparus avec la nouvelle interface : raccourcis « en retard » et « sans date », vue et filtres dans l'adresse.

## 2026-12-25 — Commandes récupérées refaites (`orders/recovered`)

- Page serveur réduite à la lecture ; écran `modules/orders/components/recovered/` (vues Commandes et Commerciaux), règles d'affichage pures `modules/orders/recovery-view.ts`. Période et type de date lus par le serveur, le reste filtré à l'écran et gardé dans l'adresse (`state`, `q`, `commercialId`, `orderCommercialId`, `fromStatus`, `view`). Ancien lien `state=pending` = « En cours ».
- « En attente » est séparé en « En cours », « À relancer » (retournée, reprogrammée, repro-dispo, indisponible) et « Annulées ». Le montant récupéré et le classement ne comptent toujours que les commandes livrées.
- `RecoveryModal` (partagée avec la liste des commandes) : confirmation dans l'écran, erreurs réseau traitées, « Retirer et relancer » enchaîne le retrait et la nouvelle saisie. Le retrait est enregistré avant la nouvelle saisie : fermer entre les deux laisse la commande sans récupération.
- Règles, droits et actions serveur inchangés. `RecoveryRowActions.tsx` n'est plus utilisé (fichier laissé en place).
- Vérifié sur `/dev/delivery-preview?view=recovered` (`&role=commercial`), tsc, eslint, `test-recovery-relaunch`. Non vérifié avec la vraie base.

## 2026-12-25 — Planning des livreurs refait (`admin/delivery/planning`)

- `PlanningClient` (vues Semaine et Communes), `PlanningDialogs` (absence d'un jour, livreurs d'une commune, planning complet), règles pures dans `helpers/week.ts`. Boutons, fenêtres et panneau repris de `admin/delivery/delivery-screen.css` et `DeliveryDialogs.tsx`.
- Alerte « Communes sans livreur présent » : même règle que le moteur (si tous les affectés manquent, pas de repli sur les livreurs habituels). Un jour où aucun livreur planifié ne travaille n'est pas signalé.
- Sans planning, un livreur actif est proposé tous les jours, dimanche compris : l'écran l'affiche ainsi. Le marquer absent ou l'affecter à une commune lui crée un planning du lundi au samedi (annoncé dans la fenêtre).
- Format enregistré et actions serveur inchangés (accents des messages seulement). Affecter une commune à plusieurs livreurs enregistre un livreur après l'autre.
- Vérifié sur `/dev/delivery-preview?view=planning` (ordinateur, tablette, mobile), tsc, eslint, `test-delivery-dispatch`. Non vérifié avec la vraie base.

## 2026-12-25 — Écran Livraisons refait (`admin/delivery`)

- Demande du propriétaire : écran plus simple et plus propre. Découpé en `AdminDeliveryClient` (état, actions), `DeliveryList`, `DeliveryBoard`, `DeliverySheets`, `DeliveryArchives`, `DeliveryDialogs`, règles pures dans `delivery-utils.ts`, styles `delivery-screen.css`. `admin-delivery-client.css` ne garde que les styles partagés avec les fenêtres de répartition et la page Corrections.
- Vue, date, statut, livreur et commune sont dans l'adresse (`vue`, `date`, `statut`, `livreur`, `commune`). Raccourcis « en retard » et « sans date ». Une action groupée ne porte que sur les colis visibles.
- « À attribuer » compte aussi les repro-dispo (ils gardent leur ancien livreur). Report possible seulement pour un colis emballé ou en livraison.
- Fiches : un colis BJ attribué compte chez son livreur ; les autres BJ restent montrés à tous, à part, hors du total à encaisser. Le filtre de statut ne s'applique plus aux fiches. Texte client échappé dans l'export Word.
- Archives : période propre, classées au jour réel de clôture, encaissé = `amountReceived` sinon montant attendu, livraisons partielles comprises.
- Attribuer notifie le livreur : pas de bouton « annuler », mais un choix explicite du livreur. Retirer un livreur ne change pas le statut (texte de l'écran aligné sur le serveur).
- `page.tsx` n'envoie plus l'historique des commandes au navigateur. Actions serveur inchangées. Non traités : `assignOrderToDeliveryman` sans verrou ; `reopenDeliveryOrder` ne ressort pas le stock d'un retour.
- Vérifié sur `/dev/delivery-preview` (données fictives enrichies) : ordinateur, tablette, mobile, impression, Word ; tsc, eslint, `test-delivery-dispatch`. Non vérifié avec la vraie base ni une vraie session.

## 2026-12-25 — Caisse : les livraisons comptent le jour réel

- Décision du propriétaire : l'argent compte le jour où la livraison est validée (`deliveredAt`), plus le jour prévu (`deliveryDate`). Règle dans `modules/accounting/delivery-day.ts`, test `scripts/test-accounting-day.mjs`.
- Bascule au lundi 28/12/2026 : les livraisons validées avant gardent le jour prévu, pour ne pas compter deux fois celles des sessions closes. Cette date doit rester postérieure à la mise en ligne.
- Une livraison du dimanche compte le lundi (aucune session le dimanche).
- Non traité : les livraisons déjà validées après la clôture de leur journée prévue.

## 2026-12-25 — Pages légales demandées par Google Play

- Ajout de `/politique-confidentialite` et `/suppression-compte` (mise en page commune `components/public/LegalPage.tsx`), liens dans le pied de page et le sitemap.
- `next.config.ts` redirige les adresses de l'ancien site déclarées sur Google Play (`/politique-confidentialite.html`, `/contact.html`) vers ces pages.
- La suppression se fait sur demande (e-mail ou téléphone), sous 30 jours : aucun outil de suppression automatique n'existe. Textes et mise en ligne validés par le propriétaire.

## 2026-12-25 — Popup « Notes & Rappels » retiré

- Demande du propriétaire : annonce retirée de `modules/changelog/entries.ts`. L'outil Notes (icône en haut) et le système d'annonces restent en place.

## 2026-12-25 — Vitesse des écrans (étape 2 de l'analyse)

- Rappels : « Aujourd'hui » et « Hier » ne lisent que les commandes modifiées depuis le début de la période ; « Tout » est préfiltré par la base et relu une fois par minute.
- Emballage : `/api/orders/packing?from=&to=` ne charge que la période affichée (un jour de marge, le filtre exact reste à l'écran). Pause quand l'onglet est masqué, « Toutes » une fois par minute, historique réduit aux alternatives. Changer de période vide la sélection.
- Vérification : toujours toutes les 3 s, mais `/api/delivery-sheet` répond 204 si rien n'a changé (`version` = nombre + dernière modification) ; relecture complète chaque minute.
- Espace livreur web : `/api/rider-missions-version` toutes les 10 s, page rechargée seulement si l'empreinte change ou toutes les 2 minutes. `loadRiderOrders` ne lit plus l'historique. L'application livreur garde le même format.
- Tableau de bord admin : totaux calculés par la base, détail limité au mois et aux 7 derniers jours. `generateUniqueRef` : la base cherche le premier numéro libre.
- Index à appliquer par le propriétaire : `prisma/manual-migrations/add_performance_indexes.sql` (facultatif pour le code).
- Vérifié : ancien et nouveau code comparés en lecture seule sur les mêmes données réelles, mêmes résultats. Une écriture SQL directe qui ne touche pas `updatedAt` n'est vue qu'à la relecture complète.

## 2026-12-25 — Sécurité des accès (points 1 à 3 de l'analyse)

- Comptes clients exclus du back-office : refus à la connexion, dans `getSession` et dans `lib/staff-route-guard.ts` (un ancien jeton client est coupé). Compte supprimé avec jeton encore valide : le tableau de bord affiche « Session terminée ».
- Mots de passe hachés jamais lus par défaut (`omit` global dans `lib/prisma.ts`) ; une connexion les demande explicitement. `commercial` retiré de la liste des commandes, `createdBy` réduit à id et nom. La liste du personnel n'inclut plus les comptes clients.
- Entrepôts : session exigée partout ; créer, modifier, supprimer, transférer et ajuster réservés à admin et stock. `requirePageRole` (`lib/page-access.ts`) protège CRM, inventaire, marketing, ruptures, impression de vérification, entrepôts, paramètres et commandes, selon les accès du menu. `/api/orders`, `/to-process` et `/non-packed` contrôlent aussi le rôle.
- Commande du site : `modules/orders/actions/public-checkout.ts` recalcule nom, prix, frais et remise depuis la base et ignore les autres champs. Si le total affiché diffère, la commande est refusée et le panier se met à jour. `createOrder` n'accepte plus `source: "public"`. API mobile inchangée.
- Connexion du personnel : 8 échecs par compte et adresse, 60 par adresse, sur 15 minutes (`lib/rate-limit.ts`, en mémoire du processus : remis à zéro au redémarrage). La connexion client du site n'est pas limitée.
- Vérifié : `node scripts/test-access-security.mjs` (base simulée) ; scripts mobile-api, order-exchanges et order-reprogramming réparés (module non simulé). À faire par le propriétaire après déploiement : changer les mots de passe des commerciaux, dont les hachages étaient exposés.

## 2026-12-19 — « Récupérer » relance la commande avec la même référence

- Demande du propriétaire : une commande récupérée repart comme une nouvelle (collecte, emballage, livraison) en gardant sa référence et son contenu. Plan validé par lui avant le code. Aucun changement de schéma.
- `relaunchPlan` (`modules/orders/recovery.ts`) : retournée, reprogrammée, repro-dispo, indisponible → relance ; déjà dans le circuit, en livraison, livrée → récupération seulement notée ; refus si une commande REPRO… issue d'elle est active ou livrée, si elle est rattachée à un règlement, ou si une partie a déjà été livrée.
- `relaunchOrder` (`recovery-actions.ts`), en une transaction avec verrou sur `updatedAt` : statut Confirmée, `confirmedAt` du jour, nouvelle date de livraison, articles à emballer et vérifier, étiquette à refaire, livreur retiré, stock rendu seulement s'il était encore sorti. Puis automatisations « changement de statut » et attribution automatique, comme une confirmation normale.
- L'entrée d'historique « Relance après récupération » ouvre un nouveau passage : `currentCycleHistory` fait ignorer à la collecte, à l'emballage et à la fiche de rappel les « collecté », « indisponible » et alternatives d'avant. La collecte charge aussi les commandes récupérées au-delà des 300 dernières et les classe à la date de relance. Badge « Récupérée » à la collecte et à l'emballage.
- Corriger une récupération ne relance rien ; la retirer ne change pas le statut. Commande revenue une seconde fois, ou récupération saisie avant ce changement : un admin la retire, puis on la récupère à nouveau.
- Vérifié : `node scripts/test-recovery-relaunch.mjs` (données simulées), TypeScript OK, lint sans nouvelle erreur. `scripts/test-order-exchanges.mjs` échoue au démarrage (module `@/modules/products/availability` non simulé dans le script), sans lien avec ce changement. Non vérifié : relance réelle (la base locale est celle de production), compte commercial.

## 2026-12-19 — Commandes récupérées : tout afficher par défaut

- `/zangochap-manager/orders/recovered` semblait vide : elle ne montrait par défaut que les commandes déjà livrées. Par défaut elle montre maintenant toutes les récupérations saisies (livrées ou en attente), période selon la date d'intervention. Les totaux et montants ne comptent toujours que les commandes livrées.
- Même page : boutons « Modifier » et « Retirer » sur chaque ligne (`RecoveryRowActions.tsx`), réservés aux administrateurs et développeurs (demande du propriétaire ; `canManageRecovery`, contrôlé aussi dans `saveOrderRecovery` et `clearOrderRecovery`). Le call center peut toujours déclarer une récupération ; une fois saisie, la fenêtre est en lecture seule pour lui. Le retrait demande confirmation, ne supprime pas la commande et est noté dans son historique.
- Hébergement : la production est sur Dokploy, pas sur Vercel (précisé par le propriétaire).

## 2026-12-18 — Gestion des livreurs : le samedi n'est plus sauté

- `AdminDeliveryClient.tsx`, `getNextDeliveryDate` : la date proposée est demain, sauf le dimanche (reporté au lundi). Avant, un vendredi proposait lundi. Vaut pour la date proposée en Repro-dispo et pour la date affichée par défaut sur la page (même fonction).
- Calcul vérifié sur les 7 jours de la semaine (vendredi → samedi, samedi → lundi, dimanche → lundi). TypeScript OK, lint OK.
- App livreur web (`app/zangochap-rider/DeliveryClient.tsx`) : même règle ; avant, une reprogrammation faite le samedi proposait dimanche. Le livreur peut toujours choisir une autre date. Non vérifié à l'écran.

## 2026-12-18 — Commandes récupérées ouvertes à tout le call center

- Demande du propriétaire : tout commercial (call center) peut déclarer, corriger ou retirer la récupération de n'importe quelle commande éligible (retournée, reprogrammée, ou livrée après un retour), même s'il ne l'a pas enregistrée.
- `modules/orders/actions/recovery-actions.ts` : contrôle `checkOrderAccess` (propriétaire) retiré ; rôle et éligibilité toujours contrôlés. `OrdersClient.tsx` : bouton « Commande récupérée » sans la condition admin/propriétaire.
- Page `/orders/recovered` : tout le call center voit toutes les récupérations, comme l'admin (demande du propriétaire, `restrictToUserId` n'est plus passé). Filtres ajoutés : recherche (réf., nom ou téléphone du client), commercial de la commande, statut lors de la saisie, raccourcis de période (Aujourd'hui, Hier, 7 jours, Ce mois, Mois dernier, Tout) ; « Effacer » indique le nombre de filtres actifs.
- TypeScript OK, lint sans nouvelle erreur. Non vérifié dans le navigateur (session locale expirée) ni avec un compte commercial. Fusionné dans master (PR #34).
- Ensuite (demande du propriétaire) : toute commande non annulée est éligible, quel que soit son statut (`isRecoveryEligible`) ; elle ne compte comme récupérée qu'une fois livrée. Vérifié en local : bouton présent sur YP33302 (emballée). Le bouton, renommé « Récupérer » (l'infobulle dit qui l'a récupérée), est dans la fiche de la commande → « Actions de la commande ». TypeScript OK, lint OK. Vérifié en local (développeur) : bouton présent sur une commande livrée sans retour ; page `/orders/recovered` avec les nouveaux filtres, raccourci « Ce mois » (01/12 → 18/12) actif ; aucune erreur console ; aucune récupération enregistrée en base pour l'instant. Non vérifié : enregistrement d'une récupération, compte commercial.

## 2026-12-05 — Satisfaction client ouverte à tout le call center

- Demande du propriétaire : tout commercial (call center) peut saisir la satisfaction client de n'importe quelle commande livrée ou partiellement livrée, pas seulement celui qui l'a enregistrée. Admin et développeur inchangés ; livreur, emballage, stock et collecte toujours exclus.
- `modules/orders/actions/satisfaction-actions.ts` : contrôle `checkOrderAccess` (propriétaire de la commande) retiré, le contrôle du rôle et du statut reste. `OrdersClient.tsx` : bouton « Satisfaction client » affiché sans la condition admin/propriétaire. L'historique de la commande garde le nom de celui qui a saisi l'avis.
- Le commercial trouve les commandes des autres avec la vue « toutes » de la liste. TypeScript OK, lint sans nouvelle erreur. Non vérifié dans le navigateur avec un compte commercial.
- Qui a saisi / qui a modifié : colonnes `updatedById`, `updatedByName` sur `ProductSatisfaction` (SQL `prisma/manual-migrations/add_satisfaction_updated_by.sql`, à appliquer AVANT le déploiement). L'auteur (`authorId`, `authorName`) n'est plus écrasé à la modification. Affiché dans la fenêtre de saisie (« Saisi par X le… / Modifié par Y le… ») et dans le détail des avis de `/admin/satisfaction` ; le classement par auteur compte celui qui a saisi en premier. Les avis modifiés avant ce changement gardent comme auteur le dernier qui les a modifiés (le vrai premier auteur reste lisible dans l'historique de la commande). TypeScript OK, lint OK. SQL appliqué le 05/12 par le propriétaire. Vérifié en local (développeur) : page `/admin/satisfaction` et détail des avis chargés, fenêtre de saisie affiche « Saisi par … le … », aucune erreur console. Non vérifié : l'enregistrement d'une modification (pour ne pas écrire dans une vraie commande) et un compte commercial.

## 2026-12-04 — Bilan du mois pour l'écran de l'équipe

- Page `/zangochap-manager/admin/monthly-recap` (admin et développeur ; menu Statistiques → « Bilan du mois (écran) ») : diaporama plein écran animé (framer-motion) qui enchaîne introduction → bilan global → pour chaque équipe active (commerciale, livraison, emballage, collecte) un bilan d'équipe avec podium puis une diapositive par personne → champions du mois.
- Aucun montant d'argent affiché (demande du propriétaire) : les montants ne sont même pas envoyés au navigateur. Commerciaux classés par commandes livrées, livreurs par colis livrés, emballage par colis emballés, collecte par articles collectés. Distinctions : n°1, meilleur taux (volume suffisant), plus forte progression.
- Chiffres : `getPerformanceStats` (mêmes règles que la page Performance) sur le mois et sur la période de comparaison (mois précédent, ou mêmes jours du mois précédent pour un mois en cours). Règles pures dans `modules/monthly-recap/recap.ts` ; jusqu'au 5 du mois, le mois précédent est montré par défaut ; sélecteur des 12 derniers mois.
- Charge base : calculs l'un après l'autre et cache mémoire (`modules/monthly-recap/recap.server.ts`, 10 min pour le mois en cours, 6 h pour un mois passé). Deux calculs en parallèle ont dépassé le `statement_timeout` (60 s) pendant les essais alors que les requêtes prennent ~1,5 s au calme : pic de charge, en partie dû aux rechargements répétés. En cas d'erreur, la page réessaie seule après 1 min.
- Écran : ← → pour naviguer, Espace pour la pause, F pour le plein écran ; commandes et curseur masqués après 3 s ; l'écran ne se met pas en veille (Wake Lock) ; mois en cours rafraîchi à chaque tour.
- Vérifié en local sur novembre 2026 (43 diapositives : commerciaux et livreurs, aucune activité d'emballage ni de collecte enregistrée) : intro, global, équipe + podium, personnes, champions, navigation rapide. TypeScript OK, lint sans erreur. Non vérifié : sur une vraie télé en 1920 × 1080, mois avec emballage et collecte.

## 2026-12-04 — Barre latérale du back-office

- `components/Sidebar.tsx` : menu admin regroupé (l'ancienne section « Pilotage » de 20 entrées est répartie en Livraisons, Clients & marketing, Statistiques, Finance, Administration ; doublon « Répertoire » retiré ; « Settings » → « Paramètres » ; accents corrigés pour point relais et comptable).
- Une seule entrée active : l'entrée dont le lien est le plus long à correspondre (page exacte ou sous-page `href/…`, dashboard exact), avec `aria-current="page"`.
- Sections repliables (titre cliquable, total des badges affiché quand la section est repliée) ; la section de la page actuelle reste ouverte. Choix gardés dans `localStorage` (`zc.sidebar.closedSections`, `zc.sidebar.collapsed`).
- Mode réduit : bureau seulement (le tiroir mobile garde ses libellés), infobulles et aria-label sur les liens, badge en point, séparateurs, déconnexion toujours accessible, bouton « Réduire » masqué quand l'écran force le mode réduit (1024–1180 px).
- La cloche ouvre maintenant un panneau « À traiter » (entrées avec badge, messages livreurs, chat équipe, rappels dus) ; fermeture au clic extérieur, avec Échap ou en changeant de page. Contraste des libellés relevé, aria-label sur les boutons icônes.
- Vérifié en local (admin, 1266 px) : une seule entrée active sur `/admin/delivery/planning`, section repliée gardée, panneau au-dessus de la page, mode réduit gardé après rechargement ; mobile (375 px) : panneau sous la barre du haut. TypeScript OK, lint sans erreur (2 avertissements `<img>` existants). Non vérifié : rôles autres que développeur/admin.

## 2026-12-04 — Lien de téléchargement de l'app par commercial (T-033)

- Tables `AppReferralCode` (un code par commercial, ex. AWA12, créé à la première visite de sa page), `AppReferralClick` (clics, empreinte visiteur hachée par jour, pas d'IP), `AppInstall` (une ligne par appareil, identifiant haché : une réinstallation ne recompte pas et ne change pas le commercial). SQL `prisma/manual-migrations/add_app_referral.sql` à appliquer AVANT le déploiement.
- Lien court public `/app/<CODE>` (`app/app/[code]/route.ts`) : clic enregistré (aperçus WhatsApp/Facebook et robots exclus), Android → Google Play avec `referrer=utm_source=zangochap&utm_medium=commercial&utm_campaign=<CODE>`, iPhone et ordinateur → `/downloads?conseiller=<CODE>` qui affiche le code à saisir.
- API mobile : `POST /api/mobile/v1/install` (premier lancement, Install Referrer Android) ; `auth/register` accepte `advisorCode`, `deviceId`, `platform` (code inconnu refusé `INVALID_ADVISOR_CODE` ; le code saisi n'attribue l'appareil que s'il n'a pas déjà un commercial).
- Page `/zangochap-manager/app-referral` : commercial « Mon lien appli » (lien, copier, QR code via le paquet `qrcode`, ses chiffres) ; admin « Installations appli » (Pilotage) : clics, visiteurs, installations (dont par code), comptes, premières commandes (première commande non annulée avec le numéro du compte après l'installation) et montant, par période ; bouton pour créer les liens manquants.
- App mobile (`zangochap_mobile`, branche `feat/app-install-referral`) : `expo-application` ajouté (nouvelle build native nécessaire), `src/features/install/install-tracking.ts`, champ « Code conseiller (facultatif) » à l'inscription, pré-rempli si le lien Android l'a fourni.
- À valider avec le client : ce qui compte pour une éventuelle prime (installation, compte ou commande), version iPhone.
- Attribution automatique iPhone (demande du propriétaire, 04/12) : chaque clic garde l'IP hachée par HMAC avec `JWT_SECRET` (`ipHash`, SQL `prisma/manual-migrations/add_app_referral_ip.sql` à appliquer avant le déploiement). Au premier lancement sans code (iPhone, ou Android sans referrer), clics de la même IP et de la même plateforme dans les 2 heures : attribution (`source = ip_match`) seulement si un seul commercial correspond (IP partagées par les opérateurs). Le code conseiller reste en secours. Colonne « dont iPhone (réseau) » dans la page.
- SQL `add_app_referral_ip.sql` appliqué le 04/12 par le propriétaire. Testé en local (IP de documentation 203.0.113.x) : un seul commercial → attribué `ip_match` ; deux commerciaux même IP → aucun ; clic Android puis installation iPhone → aucun ; IP sans clic → aucun ; Android sans referrer → attribué ; même commercial cliqué deux fois → attribué ; fenêtre +1 h oui, +3 h non. Données de test supprimées (6 installations, 6 clics).
- SQL appliqué en production le 04/12 par le propriétaire ; les 26 codes commerciaux ont été créés depuis la page admin. Testé en local sur la base réelle : redirections Android / iPhone / ordinateur / code inconnu, aperçu WhatsApp non compté, installation par referrer, doublon d'appareil, installation organique, données invalides, code conseiller inconnu refusé, rattachement à l'inscription (premier commercial conservé, code saisi sur installation organique, iPhone sans installation connue), statistiques admin, bannière `/downloads`. Données de test supprimées (3 installations, 3 clics sur COM97). Non testé : vue commercial (pas de compte commercial de test), premières commandes, appli mobile sur un vrai appareil.

## 2026-12-04 — Commandes récupérées par un commercial (T-029)

- Table `OrderRecovery` (une ligne par commande : commercial intervenant, date d'intervention, commentaire, statut lors de la saisie, auteurs). SQL `prisma/manual-migrations/add_order_recovery.sql` appliqué en production le 04/12 par le propriétaire. Sans la table, la liste des commandes marche (badge absent), la fenêtre affiche « Impossible de charger » et la page « Données indisponibles ».
- Règles `modules/orders/recovery.ts` : saisie possible sur RETURNED, REPROGRAMMED, REPRO_DISPO, sur une commande de type « Reprogrammé », sur une commande livrée dont l'historique montre un retour (saisie après coup), ou si une récupération existe déjà ; « récupérée » = DELIVERED ou PARTIALLY_DELIVERED. Rôles commercial (ses commandes), admin, developer ; tout autorisé peut corriger ou retirer, chaque changement est écrit dans `Order.history`.
- Actions `getOrderRecovery` / `saveOrderRecovery` / `clearOrderRecovery` (`modules/orders/actions/recovery-actions.ts`), fenêtre `_components/RecoveryModal.tsx`, bouton dans « Actions de la commande », badge « Récupérée · nom » dans la liste. Page `orders/recovered` (menu Commandes) : filtres état, période (livraison finale ou intervention), commercial ; total par commercial (nombre, montant encaissé) et détail (dates de retour, d'intervention, de livraison). Le commercial n'y voit que ses récupérations et ses commandes.
- Choix par défaut à valider avec le client : rôles (pas les autres services), commandes annulées puis relancées non comptées, pas de validation admin pour une prime.
- Testé le 04/12 en local sur la base réelle (AB31313, retournée puis livrée, commentaire « TEST T-029 ») : saisie, badge, historique, page (total 1 commande, 16 500 F, dates de retour / intervention / livraison), filtres, correction vers un autre commercial, retrait ; la récupération de test est retirée, ses 3 lignes restent dans l'historique de AB31313. Noms d'utilisateurs avec espace final : nettoyés à l'enregistrement.

## 2026-12-04 — Statistiques de satisfaction par produit (T-028)

- Page `admin/satisfaction` (menu Pilotage « Satisfaction produits »), réservée admin et developer en attendant la réponse du client. Lecture serveur `modules/orders/satisfaction-stats.server.ts` (pas une Server Action), calculs purs `modules/orders/satisfaction-stats.ts` (par produit, classements, par auteur, CSV).
- Filtres par URL : période selon la date de l'appel (`createdAt` de l'avis) ou de livraison (`Order.deliveredAt`, chaîne ISO, filtrée en JS, repli `updatedAt`), catégorie, commercial de la commande, avis minimum `?min=` (défaut 5). Pas de filtre marque : le modèle Product n'a pas de champ marque.
- Classements « plus / moins appréciés » limités aux produits ayant au moins `min` avis ; clic sur un produit = liste des avis ; export CSV (« ; », BOM) du tableau affiché ; tableau par personne qui a saisi (commandes appelées, avis, taux). Pas de migration. Calculs vérifiés par script ; page vérifiée en local le 04/12 sur la base réelle (1 avis AB31862) : totaux, filtres date d'appel / livraison / catégorie / commercial, seuil, détail des avis, export CSV avec BOM, entrée de menu. Accès refusé aux autres rôles non testé.

## 2026-12-04 — Satisfaction client par produit (T-027)

- Table `ProductSatisfaction` (une ligne par article de commande, `orderItemId` unique : une correction remplace la réponse, l'ancienne valeur reste dans `Order.history`). SQL `prisma/manual-migrations/add_product_satisfaction.sql` à appliquer AVANT le déploiement ; non appliqué au 04/12.
- Règles dans `modules/orders/satisfaction.ts` : statuts DELIVERED et PARTIALLY_DELIVERED ; rôles commercial (ses commandes, via `checkOrderAccess`), admin, developer. Actions `getOrderSatisfaction` / `saveOrderSatisfaction` (`modules/orders/actions/satisfaction-actions.ts`), erreurs renvoyées comme données.
- Écran : bouton « Satisfaction client » dans « Actions de la commande », fenêtre `_components/SatisfactionModal.tsx` (Satisfait / Non satisfait + commentaire par produit, articles non livrés grisés), badge « Satisfaction saisie » dans la liste (`satisfactionCount` ajouté par `getOrdersListData`, requête protégée si la table manque).
- Choix par défaut à faire valider par le client : rôles commercial + admin, pas de note 1 à 5, « non satisfait » = statistique seulement (stats dans T-028). Non vérifié en navigateur : la table n'existe pas encore en base.

## 2026-12-04 — Blocage des produits en « Stock bloquant » (T-032)

- Règle unique `modules/products/availability.ts` : stock disponible = stock physique − quantités des commandes actives non encore emballées (`stockDecremented = false`, hors statuts terminés, cadeaux et articles perso). Uniquement pour `stockMode = BLOCKING` ; MANAGED et ALWAYS_AVAILABLE inchangés (rupture commandable).
- Contrôle final dans la transaction de `createOrderWithContext` (verrou `FOR UPDATE` sur les produits concernés), sauf reprogrammations ; contrôle aussi dans `updateOrderDetails` pour les quantités augmentées. `createOrder` renvoie l'erreur comme donnée (message masqué par Next.js sinon).
- Masqués : boutique (accueil, shop, recherche), catalogue mobile (cache 60 s) ; page produit / fiche mobile par lien direct à 0 « Indisponible » ; panier mobile refusé (`OUT_OF_STOCK`) ; back-office : carte et variantes grisées « Stock épuisé ».
- Testé en production le 04/12 (VESTE B78 à 0, BLAZER ORANGE à 1, commande test annulée) : masquage, refus serveur au-delà du stock, retour après annulation. Correctif suivant : le « + » du panier back-office (`NewOrderClient.tsx`, `getBlockingRemaining`) est plafonné au stock disponible ; non vérifié en navigateur avant déploiement.

## 2026-12-04 — Type de stock par produit (T-031)

- Champ `Product.stockMode` (`MANAGED` par défaut, `ALWAYS_AVAILABLE`, `BLOCKING`), libellés dans `modules/products/stock-mode.ts`, choix sur la fiche produit, badge, filtre `?stockMode=` et modification en masse (`bulkUpdateProductStockMode`) dans la liste. Chaque changement est tracé dans `DeveloperAuditLog` (action `product.stock_mode.change`). Le mode n'agit pas encore sur les commandes (T-032). SQL `prisma/manual-migrations/add_product_stock_mode.sql` à appliquer avant le déploiement ; non appliqué au 04/12. Raison : demande client du 30/11.

## 2026-10-26 — API mobile v1.1.1

- Ruptures commandables, retrait en boutique refusé, comptes clients (`modules/mobile-api/customer.ts`, routes `auth/*`, `me`, `me/orders`). Raison : demande du propriétaire pour la mise à jour 1.1.1 de l'app.

## 2026-10-23 — Notifications push mobiles

- `modules/push/`, console `admin/push`, routes `api/mobile/v1/push/*`, hook dans `triggerAutomations` et tick minute. Stockage CmsContent (pas de migration). Raison : demande du propriétaire (« push notifications avancées et gérables depuis zangochap gest »).

## 2026-10-18 — API mobile client

- `/api/mobile/v1` (catalogue, accueil CMS, zones, points relais, panier, promo, commande idempotente, suivi) pour l’app Expo ; totaux recalculés côté serveur. Raison : brancher l’application mobile sur les vraies données. Deux commandes de test sur la base de dev à annuler.

## 2026-10-09 — Correction d’un mauvais partage

- Bouton « Contrôler » sur l’écran Livraisons : détecte absent / hors zone / plafond / alternance déséquilibrée sur les colis attribués et propose un livreur de la zone ; l’admin coche et applique. Raison : demande du propriétaire (« système de correction en cas de mauvais partage »).

## 2026-10-09 — Partage par commune, onglets périmés

- Répartition : alternance par commune entre livreurs affectés/habituels, sans équilibrage global ni débordement hors zone ; plafond facultatif. Déploiement : clé `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` stable recommandée (Dokploy) ; bandeau de rechargement ; journal des refus de rôle. Raison : demande du propriétaire + erreurs de prod du 08–09/10.


## 2026-10-06 — Attribution à la validation call center

- `auto-assign-on-confirm.ts` appelé après chaque passage en CONFIRMED (4 chemins), derrière l’interrupteur du planning (off par défaut). Règles partagées via `dispatch-context.ts`. Raison : le propriétaire veut que la commande validée par le call center soit attribuée immédiatement.


## 2026-10-06 — Partage égal par commune

- Communes affectées (planning) = partage à parts égales ; Hors Abidjan exclusif (affecté ou livreur habituel, sinon à l’admin). `bulkAssignOrders` sécurisé (séquentiel, verrou optimiste, bilan). Raison : règle de répartition demandée par le propriétaire.


## 2026-10-05 — Planning des livreurs

- `modules/delivery-planning/` + page `admin/delivery/planning` ; données dans `CmsContent` `delivery-dispatch:planning` (pas de table). Utilisé par `getDeliveryDispatchPlan` pour la présence, les zones fixes et les plafonds. Raison : programmer jours, absences et zones des livreurs pour la répartition automatique.


## 2026-10-05 — Répartition automatique des livraisons

- Moteur `modules/orders/helpers/delivery-dispatch.ts`, actions proposer/appliquer dans `delivery-actions.ts`, fenêtre `DeliveryDispatchModal.tsx`, écran Livraisons allégé. Raison : l’ancienne répartition donnait des colis aux comptes dormants et son aperçu différait du résultat. Test : `node scripts/test-delivery-dispatch.mjs`.


## 2026-10-05 — Base dev copiée depuis la prod

- Dev (port 5434, base `dev`) = copie de la prod au 2026-10-05. `next dev` l’utilise via `.env.development.local` (WhatsApp neutralisé). Prisma CLI lit `.env` = PROD. Raison : tester la répartition des livraisons sur des données réelles sans risque pour la prod.


## 2026-10-04 — Index de navigation du code

- `docs/CODE_INDEX.md` généré par `npm run index:code` (`scripts/gen-code-index.mjs`) : arbre, symboles exportés `nom:ligne`, plan des gros fichiers. Raison : réduire la lecture de fichiers lors des prochaines interventions.


## 2026-09-22 — Consultation par défaut et actions en haut

- `RiderPersonnelForm` ouvre la vue détaillée en premier, y compris en aperçu. Boutons de mode et action principale déplacés sous l’en-tête, avant la synthèse ; enregistrement toujours associé au formulaire. Barre persistante en haut sur grand écran et statique sur mobile.
- TypeScript, lint ciblé et diff-check passent. Lint global : dette historique inchangée. Vérification visuelle non réalisée, aucun déploiement.


## 2026-09-22 — Harmonisation ZangoChap et ergonomie

- Fiche, synthèses et annuaire harmonisés avec orange/crème/navy ZangoChap. Focus clavier et rubrique ciblée visibles ; petites largeurs et saisie mobile ajustées.
- Recherche par rôle effectivement prise en charge. Dates affichées en jour/mois/année. Consultation propose de revenir à la modification ; sauvegarde désactivée sans changement sur une fiche existante et changement de mode bloqué pendant traitement.
- TypeScript, lint ciblé, tests isolés personnel et diff-check passent. Lint global : dette préexistante inchangée. Pas de vérification visuelle navigateur, migration ou déploiement.


## 2026-09-22 — Style inspiré de la référence utilisateur

- Palette bleue et surfaces blanches, avatar circulaire, progression en anneau, trois cartes synthétiques alimentées par les champs réels et navigation horizontale. Cartes de l’annuaire harmonisées. Aucun ajout de paie/évaluation fictive ni changement métier.
- Lint ciblé et diff-check valides ; lint global inchangé (744 erreurs / 83 avertissements). Recette visuelle interactive non confirmée ; aucun déploiement ni migration.


## 2026-09-22 — Annuaire et complétude du personnel

- Cartes et vue liste avec pourcentage enregistré, progression, compte des éléments et statut. Chargement groupé des profils/documents (catégories seulement) ; requête séparée pour garder l’équipe utilisable si tables absentes. Données indisponibles/invalides affichées comme inconnues, jamais comme 0 %. Profil absent = dossier à créer à 0 %.
- Formulaire avec bascule saisie/vue détaillée, navigation et barre d’enregistrement conservées. Aperçu annuaire fictif `/dev/personnel-preview?view=team`, création/modification de comptes désactivées dans cet aperçu.
- Tests isolés incluant résumés passent ; lint ciblé valide, lint global inchangé (744 erreurs / 83 avertissements). Aucun déploiement ni migration. Recette navigateur authentifiée et stockage réel restent à faire sur base autorisée.


## 2026-09-22 — Interface professionnelle de la fiche

- En-tête identité/rôle/statut, navigation par ancres, progression compacte, champs harmonisés, pièces privées structurées et barre d’enregistrement persistante. Indication des modifications non enregistrées ; formulaire associé au bouton externe par identifiant HTML. Adaptation mobile à une colonne avec navigation horizontale.
- TypeScript, lint ciblé, tests isolés personnel et diff-check passent. Lint global : dette préexistante. Serveur aperçu arrêté lors de la vérification ; relance isolée autorisée et réussie après blocage spawn EPERM ; aperçu commercial HTTP 200, navigation et bouton associé au formulaire présents. Recette visuelle interactive non confirmée. Aucune écriture métier ni migration.


## 2026-09-22 — Accès visible aux fiches du personnel

- Vérification : le menu principal admin portait le libellé « Settings » ; l’accès à la fiche était une icône seule dans la carte du membre. Ancien chemin `/admin/team` redirige vers `/admin/settings/team`.
- Ajout du raccourci « Équipe & personnel » au menu admin (hérité par développeur) et d’un lien textuel « Ouvrir la fiche du personnel » sur chaque carte staff. Sous-menu équipe : « Fiches & accès ».
- Lint global : dette inchangée, 744 erreurs / 83 avertissements ; diff-check valide. Pas de déploiement, migration ni recette avec compte admin réel. Le serveur local isolé ne permet pas la connexion aux comptes de production.


## 2026-09-22 — Fiches pour toute l’équipe

- Fiche et progression étendues à tous les rôles staff, hors CUSTOMER. Cinq rubriques communes ; permis, véhicule et justificatifs associés réservés aux livreurs dans l’interface et à l’upload serveur. Valeurs historiques conservées lors d’un changement de rôle. Comptes développeurs réservés aux développeurs, y compris documents.
- Tests isolés `node scripts/test-rider-personnel.mjs`, TypeScript, lint ciblé et diff-check passent. Lint global : 744 erreurs / 83 avertissements préexistants. Aperçu HTTP commercial : 200, 32 champs, progression présente, aucun champ véhicule.
- Noms techniques des tables/actions livreur conservés pour compatibilité ; aucun changement supplémentaire de schéma. Aucune migration ou écriture sur la base distante. Pas de recette interactive authentifiée ni de sauvegarde réelle confirmée.
- Suite : autoriser et préparer une base de test, appliquer la création initiale des tables après sauvegarde et accord explicite, vérifier enregistrement et justificatifs pour commercial/livreur/admin.


Les entrées les plus récentes sont placées en premier.

## 2026-09-22 — Serveur local de test personnel

- Next.js démarré sur 127.0.0.1:3100 avec URL DB locale inactive, sans toucher la base distante. Aperçu développement fictif ajouté, HTTP 200/42 champs/barre 0 % vérifiés ; routes privées 403/307 sans session. Tests isolés passent. Navigation visuelle bloquée par transport outil fermé ; vraie sauvegarde en attente d’une base de test autorisée.

## 2026-09-22 — Progression fiche livreur

- Barre de remplissage en direct, compteur et liste des informations manquantes. Calcul conditionnel des justificatifs et du départ, données invalides non comptées, versions de documents dédupliquées. Pas de nouvelle migration.

## 2026-09-22 — Dossiers livreurs

- Fiche à six rubriques, accès depuis équipe, validation et protections de concurrence. Justificatifs privés avec versions conservées, limites de taille et routes protégées. Schéma Prisma et migration manuelle prêts ; aucune migration exécutée. Tests simulés et TS/lint ciblé passent, dette globale inchangée ; procédure dans `docs/RIDER_PERSONNEL.md`.

## 2026-09-20 — Apparence du rappel

- Rappel commercial rouge et pulsation douce CSS, également en mode réduit ; préférence de réduction des animations respectée.

## 2026-09-20 — Carte de rappel lisible

- Correction du flex qui comprimait le texte à côté du bouton : grille à positions explicites, action sur une ligne distincte, titre et aide raccourcis. Carte flottante et réduction conservées. Aucun changement de données.

## 2026-09-20 — Rappel commercial flottant

- `ExchangePendingReminder` dans le layout manager commercial : carte réductible en pastille, visible hors défilement tant que des échanges attendent. API `order-exchange-reminder` compte les seules demandes PENDING du compte connecté ; polling visible 20 s et événement après soumission. Sans mutation de données ni déploiement. Test isolé d’autorisation/filtrage passe.

## 2026-09-18 — Classification des erreurs d’approbation

- Échanges : contrôles catalogue transactionnels et messages distincts (original, attribution, compte, variante, paiement, date/adresse). Diagnostic technique traduit par code Prisma sans détails sensibles. Tests simulés étendus passent et TypeScript valide. Incident production non attribué à une cause sans logs ; aucun accès données.


## 2026-09-18 — Correction contrôlée des demandes d’échange

- Lecture JSON sécurisée, signalement des demandes illisibles, chargement récupérable et diagnostic UUID/étape/code sans contenu sensible. Admin : correction de date/adresse à l’approbation, trace avant/après, droits et garde de version conservés. Échecs externes/cache après commit isolés. Tests étendus/TS/lint ciblé passent ; lint global 744 erreurs/83 avertissements historiques. Aucun accès production/base ni migration ; problèmes de déploiement non déclarés résolus.

## 2026-09-18 — Audit des demandes d’échange

- Rapport `docs/EXCHANGES_AUDIT.md` : parcours complet et restrictions vérifiés, risques JSON/montants/concurrence/diagnostic documentés. Deux suites simulées passent. Aucun code applicatif ni donnée modifiés ; production et parcours navigateur non vérifiés. Reprise dans `docs/PROGRESS.md`.

## 2026-09-18 — Action serveur obsolète dans les logs joints

- Échecs répétés de résolution d'une action, pas de détail métier dans l'extrait. Écran échanges raccordé au rechargement protégé existant ; stockage navigateur bloqué géré sans boucle ni rejeu de mutation. Production : contrôler cohérence des builds/onglets/cache, aucun accès ou déploiement effectué.

## 2026-09-18 — Validation admin des échanges : erreurs lisibles

- Façade `reviewOrderExchangeForUi` + écran : erreurs attendues retournées au lieu d'exceptions masquées en production ; cas Zod/date expirée expliqué. Suite isolée couvre échec sans création, demande conservée et refus motivé. Aucun déploiement ou accès base réelle.

## 2026-09-17 — Adresse requise pour le nouvel échange

- `OrdersClient.tsx`, `types/exchange.ts` : adresse obligatoire mieux signalée, contrôle client avec focus du champ vide et explication serveur. Les originales peuvent avoir une adresse nulle ; l’adresse du nouvel échange doit être complétée sans modifier l’original. Suite simulée passe, aucun accès base réelle.

## 2026-09-17 — Retour lisible des erreurs de demande d’échange

- Façade `duplicateOrderForUi`, affichage client et validation qualifiée par champ : erreurs métier retournées en données pour éviter leur masquage Next.js en production. Erreurs inattendues restent génériques. Suite simulée et TypeScript passent ; lint global inchangé. Cause exacte du digest « Invalid input » utilisateur toujours à confirmer après déploiement.

## 2026-09-17 — Explication du bouton échange désactivé

- `OrdersClient.tsx` : motif commercial obligatoire signalé dans le champ et les actions, aide accessible ; bouton désactivé pour motif vide/panier vide/action en cours, indépendamment de l’âge. Restrictions serveur conservées.

## 2026-09-17 — Audit échange d’une ancienne commande

- Pas de limite d’âge dans le parcours ; test isolé `test-order-exchanges.mjs` ajouté pour original 2020 livré/réglé (commercial + admin), passe ; lint ciblé lancé, résultat attendu. Incident réel encore à identifier via erreur/étape ; protections intactes, aucune opération base réelle.

## 2026-09-17 — Interface des demandes d’échange

- Ajustements utilisateur : cartes compactes en grille de deux colonnes, une colonne sous 1000 px ; détails repliables et boutons adaptés aux cartes.

- `ExchangeRequestsClient.tsx`, `exchanges.css`, page exchanges : filtres/compteurs, recherche locale, cartes structurées, contenu proposé repliable et décision mise en évidence ; adaptation mobile et CSS dédié. Règles serveur conservées. Lint ciblé passe ; rendu navigateur réel restant à contrôler.

## 2026-09-17 — Fixture de demande d’échange préparée

- Script `scripts/create-test-exchange-request.mjs`, aperçu sans DB et insertion explicite/idempotente de données fictives après choix de cible. Aperçu/lint ciblé vérifiés ; pas d’insertion effectuée, confirmation de l’environnement attendue selon AGENT.md. Pas de secret ni identité du compte cible enregistrés dans la mémoire.

## 2026-09-17 — Mise en page du modal d’échange

- `OrdersClient.tsx` : bandeau et champs de paiement intégrés à la colonne destinataire/logistique, champs encadrés ; paiement visible pour Hors Abidjan ou moyen renseigné. Corrige le bloc pleine largeur signalé par capture. Règles serveur inchangées, contrôle visuel navigateur après correction restant à effectuer.

## 2026-09-17 — Validation déplacée des reprogrammations vers les échanges

- Propriétaire : correction de vocabulaire confirmée. Demandes Echange commerciales avec décision admin/developer dans `/zangochap-manager/orders/exchanges`, CmsContent `order-exchange:` ; reprogrammation/REPRO_DISPO redevenus directs. Anciennes demandes préservées, consultables et refusables, nouvelles demandes/approbation legacy désactivées.
- `exchange-actions.ts`, `types/exchange.ts`, `ExchangeRequestsClient.tsx` ; facade, navigation/compteurs et modal adaptés. Paiement d'échange hors Abidjan renseignable ; exemption de l'antidoublon limitée aux échanges staff. Validation paiements et cadeaux conservée.
- `test-order-exchanges.mjs` couvre le workflow et les régressions directes ; six autres suites passent sur services simulés. Aucun accès base réel, migration ni déploiement. Voir le journal de reprise pour les validations finales et limites.

## 2026-09-17 — Secours durable des alertes rider

- `modules/chat/actions.ts` : `getUnreadRiderAlerts`, droits/visibilité/non-lus, pagination date/id et exclusion des alertes de groupe pour commerciaux en pause.
- `components/Sidebar.tsx` : rattrapage toutes les 8 s et au focus/retour réseau ; suppression du secours désactivé. `lib/client-alerts.ts` : stockage navigateur protégé ; route SSE : anti-buffering proxy.
- Test isolé `scripts/test-rider-alerts.mjs` et TypeScript passent ; lint ciblé sans erreur (2 avertissements existants). Lint global conserve 744 erreurs/83 avertissements. Aucun déploiement ni accès base réelle ; réception production à confirmer. Cartographie/journal actualisés.

## 2026-09-17 — Validation administrateur des reprogrammations commerciales

- Demandes commerciales en attente sans modifier la commande ; décision admin/developer, refus motivé, retour au demandeur et compteur dans Sidebar. Route `/zangochap-manager/orders/reprogramming` et écran métier `ReprogrammingRequestsClient`.
- `modules/orders/actions/reprogramming-actions.ts`, `modules/orders/types/reprogramming.ts` : validation, droits, verrous, idempotence et détection de commande modifiée. Stockage CmsContent existant ; aucune migration nécessaire ou exécutée.
- Création partagée dans `modules/orders/actions/order-creation-service.ts` pour intégrer commande/CRM/décision en transaction et déclencher les notifications après commit. Nouvelle commande attribuée au commercial demandeur, ou report de la commande existante pour REPRO_DISPO ; parcours directs admin/livreur conservés.
- Tests isolés de `scripts/test-order-reprogramming.mjs` et cinq tests existants passent sur base/services simulés. TypeScript et lint des nouveaux fichiers vérifiés ; lint global garde une dette historique, détails dans `docs/PROGRESS.md`.
- Dépendances installées selon lock et client Prisma généré avec URL factice sans connexion base. Aucun déploiement ou test UI authentifié réel ; pas de données de production modifiées. Documentation durable actualisée.

## 2026-08-31 — Grand livre regroupé par mois

- L'onglet Sessions du Grand livre regroupe les journées par mois et année, de la plus récente à la plus ancienne.
- Mois repliables avec compteur, le plus récent ouvert initialement; navigation vers les écritures et détails inchangée.
- Même règle de regroupement que les sessions clôturées. Aucun changement de données ni de calcul comptable.

## 2026-08-31 — Sessions comptables clôturées par mois

- Regroupement des sessions clôturées par mois et année de la journée comptable, puis par date décroissante.
- Groupes repliables avec compteur; le mois le plus récent est ouvert initialement. Accès au journal et au détail préservé.
- Modification d'affichage uniquement, sans changement des écritures ni des clôtures.

## 2026-08-31 — Séparation emballage et vérification

- Emballage utilise exclusivement `packingStatus`; la vérification utilise `isVerified` et `verifiedAt` sans modifier l'emballage.
- Les compteurs, cases et validations d'emballage complet/partiel ne dépendent plus de la vérification.
- Une commande emballée peut être vérifiée ensuite. Les droits et protections cadeaux/dépôts restent inchangés.
- Aucune donnée existante réinitialisée : les anciennes vérifications peuvent provenir du couplage précédent et doivent être revues humainement si nécessaire.

## 2026-08-28 — Visibilité des commandes du site

- Les commandes web `À traiter` ne sont plus exclues de la liste générale des commandes.
- Dans Emballage, le filtre du jour utilise la date de prise en charge lorsqu'elle existe, au lieu de toujours utiliser la date de création web.
- Une commande créée la veille mais prise en charge aujourd'hui apparaît maintenant dans la file d'emballage du jour.
- Une commande `À traiter` doit toujours être prise en charge avant de pouvoir entrer dans l'emballage.

## 2026-08-28 — État « Pas emballé » commutable

- Le bouton `Pas emballé` fonctionne maintenant comme un interrupteur par produit.
- Un premier clic active l'état; un second clic le retire et remet le produit en attente.
- Chaque bascule est enregistrée dans l'historique de la commande.

## 2026-08-28 — Actions du détail emballage mobile

- Les actions par produit sont sorties de la ligne trop étroite et placées dans une grille tactile sur toute la largeur.
- Les boutons `Emballé`, `Pas emballé`, `Modifier stock` et `Alternative` restent maintenant visibles sur petit écran.
- Les actions de bas de fenêtre ont une hauteur tactile minimale et leurs libellés peuvent revenir proprement à la ligne.

## 2026-08-28 — Droits stock élargis depuis l'emballage

- ADMIN, DEVELOPER, PACKING, STOCK et COLLECTION peuvent désormais modifier depuis l'emballage les quantités, les emplacements et les seuils d'alerte.
- Le bouton et l'autorisation serveur utilisent la même liste de rôles.

## 2026-08-28 — Livraison retirée aux commerciaux

- Le bouton `Livré` n'est plus présenté aux commerciaux dans le détail d'une commande.
- Le serveur refuse désormais toute tentative commerciale de passage à `DELIVERED` ou `PARTIALLY_DELIVERED`.
- Le circuit de livraison reste disponible pour les rôles opérationnels et administratifs autorisés.

## 2026-08-28 — Contrôle des dépôts pour les expéditions

- Les commandes staff `Hors Abidjan` exigent désormais le moyen de paiement et le numéro ayant effectué le dépôt; la référence de transaction reste facultative.
- Ajout d'une file administrateur `Alertes expédition` avec les décisions `Reçu`, `Non reçu` et `À corriger`.
- Une décision négative déclenche chez le commercial responsable une alerte sonore persistante, avec appel client et correction directe des informations.
- Une correction replace automatiquement le dépôt en attente de vérification.
- Les nouvelles expéditions contrôlées ne peuvent pas passer à `PACKED`, `ON_DELIVERY` ou livrée avant confirmation du dépôt côté serveur.
- Les anciennes commandes et les commandes du site restent compatibles : seules les commandes portant un état de vérification sont bloquées.
- Schéma Prisma et script SQL manuel préparés dans `prisma/manual-migrations/20260828_add_expedition_deposit_verification.sql`; aucune écriture de base n'a été exécutée.

## 2026-08-28 — Quotas mensuels de cadeaux commerciaux

- Ajout d'un quota mensuel en quantité et d'un plafond facultatif en valeur pour chaque commercial.
- Les cadeaux promotionnels officiels sont exclus du quota; les cadeaux manuels conservent leur valeur réelle pour le suivi.
- Dépassement : motif obligatoire, création d'une demande administrateur, alerte dans le chat admin et cadeau placé en attente.
- Écran `Configuration > Cadeaux` pour régler les quotas et autoriser/refuser les demandes.
- Verrou transactionnel par commercial afin d'empêcher deux commandes simultanées de consommer le même solde.
- Les cadeaux en attente ou refusés sont bloqués au service emballage, côté interface et côté serveur.
- Les commandes annulées ou supprimées ne consomment plus le quota mensuel.
- Schéma Prisma et script SQL manuel préparés dans `prisma/manual-migrations/20260828_add_gift_quotas.sql`.
- Sécurité production : aucune migration et aucune écriture directe sur la base n'ont été exécutées.

## 2026-08-28 — Fiabilisation du service Emballage

- Fichiers : page/API d'emballage, checklist logistique, changement de statut et édition de stock.
- Accès à la file d'emballage et aux vérifications limité aux rôles logistiques autorisés.
- Une commande ne peut plus être déclarée emballée tant que tous ses articles ne sont pas vérifiés, y compris lors d'un traitement groupé.
- L'emballage partiel exige désormais une vraie sélection partielle et un motif indiquant les articles ou quantités manquants.
- Les modifications concurrentes de statut sont détectées avant la sortie de stock.
- Les commandes `ALTERNATIVE` sont visibles, la limite silencieuse de 300 commandes est retirée et les stocks/produits sont rafraîchis avec la file.
- La modification du stock depuis le modal d'emballage est réservée aux administrateurs, développeurs et gestionnaires de stock.
- Interface : actions impossibles désactivées, erreurs serveur explicites, sélection groupée fiabilisée et affichage initial limité aux commandes du jour; les anciennes restent accessibles avec le filtre `Tout`.
- Vérifications : TypeScript réussi; lint ciblé sans erreur (avertissements historiques sur les balises image uniquement).

### Amélioration de l'interface emballage

- Refonte mobile de l'en-tête, de la recherche, des filtres de statut et de période.
- Ajout du filtre entrepôt sur mobile, d'une sélection tactile et d'une barre d'action groupée flottante.
- Cartes commandes plus lisibles : image compacte, statut, progression renforcée et actions distinctes.
- Modal mobile complété avec les actions `Indisponible`, `Partiel` et `Emballé`, progression visuelle et checklist modernisée.
- Amélioration légère de la version ordinateur et du modal d'édition des stocks.
- Ajout de styles adaptés aux très petits écrans et à la préférence de réduction des animations.
- Barre supérieure mobile compactée après retour terrain : titre sur une ligne, icône et compteur réduits, recherche et filtres moins hauts.
- Correction de l'erreur d'hydratation mobile : le serveur et le navigateur utilisent désormais le même premier rendu avant la détection de la largeur d'écran.
- Correction de conception après précision métier : `Pas emballé` est un état porté par chaque produit de commande, et non par la commande entière.
- Ajout de `OrderItem.packingStatus` (`PENDING`, `PACKED`, `NOT_PACKED`), de boutons par article et d'un filtre listant les commandes qui contiennent au moins un produit non emballé.
- Schéma Prisma et script PostgreSQL manuel préparés; aucune modification de la base de production n'a été exécutée automatiquement.

## 2026-08-28 — Fiabilisation de la page Performance Équipe

- Fichiers : `modules/orders/actions/analytics-actions.ts`,
  `modules/orders/actions/status-actions.ts`,
  `app/zangochap-manager/admin/performance/page.tsx` et `PerformanceClient.tsx`.
- Correction de l'attribution des collectes par email, des périodes de livraison,
  des livraisons partielles et du chiffre d'affaires réellement encaissé.
- Les résumés utilisent désormais toute la période même si le détail reste limité
  aux 50 lignes les plus récentes; les filtres URL et les détails sont synchronisés.
- Refonte légère de l'interface Performance : période active visible, raccourcis
  complets, chargement, recherche effaçable, accessibilité et responsive mobile.
- Enregistrement de `deliveredAt` pour les nouvelles livraisons complètes et partielles.
- Vérifications : TypeScript et lint ciblé serveur réussis.

## 2026-08-26 — Revalidation complète de la mémoire projet

- Fichiers : `memory/project-context.md`, `memory/change-log.md`.
- Analyse statique de l'architecture, du schéma Prisma, de l'authentification,
  des commandes, statuts, stocks, livraisons, settlements, API et déploiement.
- Actualisation des métriques et des flux métier critiques.
- Retrait des risques devenus obsolètes : singleton Prisma, revalidation de session,
  protection API promos et migration destructive au démarrage sont déjà corrigés.
- Ajout des risques encore actifs et des garde-fous à ne pas régresser.
- Vérification : `npx.cmd tsc --noEmit --incremental false` réussit.

## 2026-08-22 — Correction de la création des utilisateurs

- Alignement du formulaire équipe avec la règle serveur de huit caractères minimum pour les mots de passe.
- Conversion des champs téléphone et service facultatifs vides en `null`, afin de respecter les contraintes uniques sans bloquer plusieurs comptes sans numéro.
- Ajout de messages explicites lorsque l'email ou le numéro WhatsApp existe déjà.

## 2026-08-17 — Premier lot de réduction de dette

- Retrait de toute synchronisation Prisma automatique au démarrage de production.
- Alignement du port de démarrage sur le port Docker 3000.
- Rétablissement du singleton Prisma sans suppression de la valeur globale.
- Validation Zod et types Prisma ajoutés à la gestion des comptes staff.
- Longueur minimale des nouveaux mots de passe staff portée à huit caractères.
- Import réservé aux admins/développeurs, borné à 1 000 lignes et validé avant écriture.
- Les erreurs d'import par ligne sont désormais retournées au lieu d'être ignorées silencieusement.

## 2026-08-17 — Protection des données de production

- Ajout dans `AGENT.md` de l'interdiction d'exécuter une migration, un `prisma db push` ou une commande destructive sans information préalable et autorisation explicite du propriétaire.
- Priorité donnée aux audits en lecture seule et à la préservation absolue des données de production.

## 2026-08-17 — Initialisation

- Création de `AGENT.md` et du dossier `memory/`.
- Ajout du contexte architectural et métier issu d'une analyse statique complète.
- Aucun code applicatif ni comportement métier modifié.

## 2026-09-10 — Prise en main du portail livreur
- Historique dédié avec recherche serveur, période personnalisée / date précise, raccourcis, statut et pagination de 30 résultats. Contrôle du rôle et de l’attribution, dates d’événement en UTC (Abidjan), repli anciennes commandes.
- Missions : filtres jour / retard / commune, cartes adaptatives, actualisation manuelle. Compte : guide de tournée, navigation tactile et zoom accessibles.
- Encaissements non réglés chargés indépendamment des 300 commandes récentes ; résolution des anciens identifiants d’emballeur par email.
- Tests sans base : scripts/test-rider-history.mjs (bornes, ancienneté, droits, pagination, trois fuseaux). TypeScript et lint ciblé vérifiés ; lint global avec dette historique. Pas de validation visuelle sur session mobile authentifiée.

## 2026-09-10 — Démonstration Rider temporaire autorisée
- 12 commandes fictives TEST-RIDER insérées en transaction dans zangochapdb après confirmation explicite de la cible distante. Articles personnalisés sans lien au catalogue ou au stock ; aucun compte modifié.
- scripts/rider-demo.mjs propose audit et insert, refuse les doublons ; fixtures dans scripts/fixtures/rider-demo.json.
- L’utilisateur demande leur suppression après les essais. Le manifeste local ignoré par Git scratch/rider-demo-manifest.json contient les IDs exacts. Le conserver ; vérifier les liens comptables, articles et éventuels effets des essais avant suppression ciblée. Ne jamais supprimer par préfixe seul.
- Vérification après insertion : 12 références présentes, attribuées au livreur cible. Ne pas recopier les identifiants de compte ou mots de passe dans la mémoire.

## 2026-09-10 — Présentation mobile Rider
- En-tête compact, résumé de tournée dans la zone défilante, navigation inférieure ancrée dans le conteneur plein écran, zones de sécurité iOS/Android.
- Thème blanc / ardoise / orange dans app/zangochap-rider/rider.css, cartes et fiches arrondies, contrôles tactiles, focus visible et mouvement réduit.
- Refactoring de présentation uniquement ; filtres et actions conservés. TypeScript et lint ciblé contrôlés ; validation visuelle sur appareil non effectuée.

## 2026-09-10 — Densité visuelle Rider
- Arrondis réduits à 6–10 px, fiches à 12 px ; espacements, cartes, en-tête et navigation resserrés.
- Historique : raccourcis et recherche visibles, période personnalisée et statut dans un panneau repliable avec résumé des filtres actifs. Cibles tactiles conservées.

## 2026-09-10 — Cartes de livraison compactes
- Référence et statut en tête, adresse prioritaire, client séparé, note compacte, pied avec date / quantité / montant contextualisé.
- Angles à 7 px, repère latéral par état, libellés encaissé / à encaisser, dates Abidjan. Aucun changement de mutation ou de données.

## 2026-09-10 — Caisse Rider
- Total non régularisé toutes dates avec ventilation articles / frais inclus ; point du jour distinct.
- Filtres aujourd’hui par défaut / toutes dates, recherche et état du règlement ; liste progressive par 15, ouverture du détail.
- Limite de l’historique réglé explicitée. Aucune écriture comptable ou changement des règles de règlement.

## 2026-09-10 — Profil Rider compact
- Identité, rôle et email lisibles ; compteurs liés aux missions et livraisons du jour.
- Accès rapides fonctionnels aux missions, caisse, historique et messagerie ; guide et aide repliables, confirmation locale de déconnexion.
- Présentation compacte, angles discrets ; aucune modification de compte ou de données.

## 2026-09-10 — Carte administrateur et suivi GPS volontaire
- Ajout /zangochap-manager/admin/rider-map, entrée Sidebar, carte Leaflet/OSM avec précision et état récent/ancien, filtres livreur/jour/heures UTC, historique plafonné à 10 000 points et lecture du parcours.
- RiderTracking : activation volontaire, cadence ~10 s en mouvement / 60 s stationnaire, arrêt immédiat et retry des notifications d'arrêt, aucun démarrage automatique. Arrière-plan web non garanti.
- Routes GPS avec rôle/origine/identité serveur, validation, session d'appareil, sérialisation transactionnelle des points et arrêts, limitation d'envoi et déduplication.
- Deux modèles Prisma et migration manuelle 20260910_add_rider_tracking.sql préparés ; client généré localement, aucune migration appliquée. Accord explicite requis pour zangochapdb. Historique sans purge automatique.
- Tests GPS sur base simulée et tests historique OK, TypeScript OK, lint ciblé OK ; lint global : 755 erreurs / 83 avertissements préexistants. Validation sur téléphone restant à faire après activation.

## 2026-09-10 — Points livreurs nominatifs
- Carte directe : nom visible sur chaque repère, clic ou clavier pour ouvrir la fiche (statut, dernier point, précision, téléphone cliquable si renseigné). Fiche maintenue ouverte aux actualisations. Téléphone ajouté à la sélection API admin uniquement ; aucune migration supplémentaire.

## 2026-09-10 — GPS automatique et discret
- À la demande du propriétaire, démarrage GPS à l’ouverture du portail avec permission navigateur ; tentative à la reconnexion si nécessaire, pas de boucle après refus GPS. Contrôle compact avec état visible, arrêt et détails repliables. Arrêt manuel conservé dans cet onglet jusqu’à réactivation, sans stockage de coordonnées. Aucune modification de base.

## 2026-09-10 — Couleurs des parcours
- Couleur stable dérivée de l’ID livreur sur repère, fiche, légende et tracé historique ; états anciens/arrêtés signalés en texte et pointillés. Accès « Voir le tracé du jour » après sélection d’un livreur en direct. Aucun chargement global des historiques ni changement DB.

## 2026-09-10 — Réglage GPS dans le profil
- Activation/désactivation déplacée dans Profil > Paramètres · Localisation. Écran principal limité à l’état GPS et un accès Paramètres. Contrôleur GPS toujours monté : changer d’onglet ne redémarre ni ne coupe le suivi. Démarrage par défaut et arrêt manuel mémorisé conservés.

## 2026-09-10 — Suppression autorisée du lot de démonstration Rider
- À la demande explicite du propriétaire, audit des 12 IDs du manifeste : 13 articles personnalisés, aucun lien stock, règlement, client, promotion, collecte ou cadeau.
- Sauvegarde locale ignorée Git dans scratch, puis suppression transactionnelle ciblée via scripts/cleanup-rider-demo.mjs. Vérification : 0 commande et 0 article restants pour ces IDs. Aucun compte supprimé.
- Manifeste conservé et marqué deleted avec chemin de sauvegarde. Le lot temporaire est nettoyé ; ne pas répéter sa suppression ni le recréer sans demande.

## 2026-09-10 — Nom du lieu sur la carte
- Recherche inverse au clic sur un point actuel ou historique, API admin avec validation et cache borné, délai réseau et limitation par processus. Affiche « Lieu proche », message explicite en cas de manque de couverture/service.
- Geoapify préparé : GEOAPIFY_API_KEY serveur nécessaire, non configurée pendant cette intervention. Aucun appel réel de coordonnées ni modification DB. Pas de requête périodique de géocodage.

## 2026-09-10 — Activation locale du géocodage
- Clé fournie par le propriétaire enregistrée uniquement dans .env ignoré par Git. Aucun secret dans le code ou la mémoire.
- Test Geoapify sur une position publique d’Abidjan : HTTP 200 et adresse reçue ; aucune position de livreur transmise.
- Configuration locale validée. Variable GEOAPIFY_API_KEY à renseigner également dans l’environnement de production avant redéploiement ; production non modifiée ici.

## 2026-09-10 — Flux direct et maintien d’écran
- SSE administrateur via LISTEN/NOTIFY PostgreSQL : signal après commit start/stop/point, snapshot authentifié rechargé, reconnexion et polling de secours. Aucun trigger/migration ; connexion directe optionnelle RIDER_STREAM_DATABASE_URL passée par Docker.
- RiderTracking utilise watchPosition avec rythme d’envoi conservé et heartbeat stationnaire. Paramètre optionnel « Garder l’écran allumé » via Wake Lock, libéré à l’arrêt ou arrière-plan, indépendant du montage des réglages.
- TypeScript, lint ciblé et tests GPS/SSE simulés passent. Tests physiques et déploiement non effectués ; aucune modification DB exécutée.

## 2026-09-10 — Comparaison de parcours et filtres GPS
- Comparaison jusqu’à 5 livreurs sélectionnés, couleurs stables et tracés masquables. API bornée à 2 000 points/personne en multi (10 000 en mono), totaux et avertissements explicites.
- Tracés regroupés par livreur avant découpe des sessions/interruptions ; lecture avec identification du livreur courant.
- Centrage automatique optionnel en direct, interrompu par navigation manuelle ; filtres par état GPS et âge des positions en secondes/minutes/heures.
- TypeScript et lint ciblé OK ; tests simulés API multi et segments OK. Aucun accès DB ni déploiement effectué.

## 2026-09-10 — Position administrateur et liaison locale
- Bouton Afficher ma position avec autorisation navigateur, précision/horodatage, masquage et liaison à vol d’oiseau au livreur ou au point historique sélectionné. Centrage explicite sur les deux points. Position conservée uniquement en mémoire de page, sans écriture DB.
- L’approbation automatique a rejeté le routage Geoapify et les liens Google Maps faute d’accord explicite pour transmettre les coordonnées administrateur/livreur à ces destinations. Aucune de ces fonctions n’a été ajoutée ou exécutée ; demander cet accord après livraison de la partie locale.
- TypeScript et lint ciblé vérifiés. Validation physique GPS non effectuée.
