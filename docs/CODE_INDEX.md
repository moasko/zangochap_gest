# Index du code (généré)

> Généré par `node scripts/gen-code-index.mjs` — ne pas éditer à la main, régénérer après ajout/déplacement de fichiers.
> Format : `fichier` (lignes) [server|client] — symboles exportés `nom:ligne`. Les lignes sont indicatives : confirmer avec Grep avant édition.
> Gros fichiers (≥ 1500 lignes) : plan interne (**composant**, handler, «SECTION JSX») ; lire uniquement la plage utile (Read offset/limit).
> CSS, SQL, JSON, Markdown, `public/`, `scratch/` exclus. Contexte métier : `docs/PROJECT_MAP.md`.
480 fichiers de code, 91095 lignes.


## ./

- `eslint.config.mjs` (27)
- `global.d.ts` (5)
- `instrumentation-node.ts` (29)
- `instrumentation.ts` (10) — register:5
- `middleware.ts` (11) — middleware:4, config:8
- `next.config.ts` (55)
- `postcss.config.mjs` (8)
- `prisma.config.ts` (13)
- `proxy.ts` (9) — proxy:4, config:8

## app/

- `HomeClient.tsx` (259) [client] — HomeClient:12
- `layout.tsx` (148) — metadata:17, viewport:73, RootLayout:87
- `page.tsx` (167) — dynamic:22, generateMetadata:24, HomePage:89
- `robots.ts` (25) — robots:4
- `sitemap.ts` (91) — dynamic:5, sitemap:7

## app/api/admin/delivery-proof/[key]/

- `route.ts` (20) — dynamic:6, GET:11

## app/api/admin/rider-tracking/

- `route.ts` (56) — dynamic:6, GET:9

## app/api/admin/rider-tracking/place/

- `route.ts` (41) — dynamic:5, GET:11

## app/api/admin/rider-tracking/stream/

- `route.ts` (61) — dynamic:5, runtime:6, GET:8

## app/api/chat/rider-alerts/stream/

- `route.ts` (58) — dynamic:6, runtime:7, GET:16

## app/api/chat/snapshot/

- `route.ts` (17) — dynamic:4, GET:6

## app/api/delivery-sheet/

- `route.ts` (108) — dynamic:6, revalidate:7, GET:13

## app/api/expedition-deposit-alerts/

- `route.ts` (13) — dynamic:4, GET:6

## app/api/import/

- `route.ts` (148) — POST:39

## app/api/mobile/v1/auth/login/

- `route.ts` (16) — dynamic:6, OPTIONS:8, POST:10

## app/api/mobile/v1/auth/register/

- `route.ts` (16) — dynamic:6, OPTIONS:8, POST:10

## app/api/mobile/v1/brands/

- `route.ts` (11) — dynamic:3, OPTIONS:5, GET:8

## app/api/mobile/v1/cart/validate/

- `route.ts` (16) — dynamic:6, OPTIONS:8, POST:10

## app/api/mobile/v1/categories/

- `route.ts` (11) — dynamic:4, OPTIONS:6, GET:8

## app/api/mobile/v1/delivery/relay-points/

- `route.ts` (11) — dynamic:4, OPTIONS:6, GET:8

## app/api/mobile/v1/delivery/zones/

- `route.ts` (11) — dynamic:4, OPTIONS:6, GET:8

## app/api/mobile/v1/home/

- `route.ts` (11) — dynamic:4, OPTIONS:6, GET:8

## app/api/mobile/v1/install/

- `route.ts` (31) — dynamic:12, OPTIONS:14, POST:23

## app/api/mobile/v1/me/

- `route.ts` (13) — dynamic:6, OPTIONS:8, GET:10

## app/api/mobile/v1/me/orders/

- `route.ts` (14) — dynamic:6, OPTIONS:8, GET:11

## app/api/mobile/v1/orders/

- `route.ts` (18) — dynamic:6, OPTIONS:8, POST:10

## app/api/mobile/v1/orders/[id]/

- `route.ts` (17) — dynamic:6, OPTIONS:8, GET:10

## app/api/mobile/v1/products/

- `route.ts` (32) — dynamic:6, OPTIONS:8, GET:12

## app/api/mobile/v1/products/[id]/

- `route.ts` (17) — dynamic:5, OPTIONS:7, GET:9

## app/api/mobile/v1/products/[id]/related/

- `route.ts` (16) — dynamic:6, OPTIONS:8, GET:10

## app/api/mobile/v1/promos/validate/

- `route.ts` (16) — dynamic:6, OPTIONS:8, POST:10

## app/api/mobile/v1/push/opened/

- `route.ts` (20) — dynamic:7, OPTIONS:9, POST:12

## app/api/mobile/v1/push/register/

- `route.ts` (18) — dynamic:7, OPTIONS:9, POST:11

## app/api/mobile/v1/push/unregister/

- `route.ts` (19) — dynamic:7, OPTIONS:9, POST:11

## app/api/mobile/v1/search/suggestions/

- `route.ts` (17) — dynamic:6, OPTIONS:8, GET:10

## app/api/order-exchange-reminder/

- `route.ts` (26) — dynamic:6, GET:9

## app/api/orders/

- `route.ts` (37) — dynamic:6, GET:8

## app/api/orders/non-packed/

- `route.ts` (30) — dynamic:6, GET:10

## app/api/orders/packing/

- `route.ts` (27) — dynamic:5, GET:7

## app/api/orders/to-process/

- `route.ts` (20) — dynamic:6, GET:8

## app/api/personnel/documents/[id]/

- `route.ts` (19) — dynamic:5, GET:6

## app/api/personnel/riders/[userId]/documents/

- `route.ts` (52) — runtime:7, POST:9

## app/api/products/search/

- `route.ts` (96) — dynamic:6, GET:10

## app/api/promos/

- `route.ts` (113) — POST:15, PATCH:54, DELETE:99

## app/api/public/cms/

- `route.ts` (23) — dynamic:5, GET:7

## app/api/rider-missions-version/

- `route.ts` (18) — dynamic:5, GET:9

## app/api/rider-tracking/

- `route.ts` (37) — dynamic:7, POST:10

## app/api/rider/v1/auth/login/

- `route.ts` (16) — dynamic:6, OPTIONS:8, POST:10

## app/api/rider/v1/cash-report/

- `route.ts` (27) — dynamic:7, OPTIONS:9, GET:12, POST:21

## app/api/rider/v1/history/

- `route.ts` (44) — dynamic:8, OPTIONS:10, GET:22

## app/api/rider/v1/me/

- `route.ts` (14) — dynamic:4, OPTIONS:6, GET:8

## app/api/rider/v1/missions/

- `route.ts` (16) — dynamic:5, OPTIONS:7, GET:10

## app/api/rider/v1/orders/[id]/alert/

- `route.ts` (14) — dynamic:6, OPTIONS:8, POST:11

## app/api/rider/v1/orders/[id]/note/

- `route.ts` (18) — dynamic:7, OPTIONS:9, POST:12

## app/api/rider/v1/orders/[id]/partial/

- `route.ts` (13) — dynamic:6, OPTIONS:8, POST:10

## app/api/rider/v1/orders/[id]/proof/

- `route.ts` (19) — dynamic:7, OPTIONS:9, POST:12

## app/api/rider/v1/orders/[id]/status/

- `route.ts` (14) — dynamic:6, OPTIONS:8, POST:11

## app/api/rider/v1/push/register/

- `route.ts` (22) — dynamic:8, OPTIONS:10, POST:15

## app/api/rider/v1/tracking/

- `route.ts` (37) — dynamic:9, OPTIONS:11, POST:19

## app/api/sidebar-counts/

- `route.ts` (18) — dynamic:5, GET:7

## app/api/webhooks/whatsapp/

- `route.ts` (125) — runtime:7, dynamic:8, GET:75, POST:88

## app/app/[code]/

- `route.ts` (49) — dynamic:10, GET:27

## app/cart/

- `cart-page-client.tsx` (468) [client] — CartPageClient:16
- `page.tsx` (39) — dynamic:9, metadata:11, CartPage:27

## app/compte/

- `layout.tsx` (32) — metadata:4, CompteLayout:25
- `page.tsx` (229) [client] — ComptePage:12

## app/dev/delivery-preview/

- `DeliveryDemo.tsx` (223) [client] — DEMO_RIDERS:22, DeliveryDemo:100
- `PlanningDemo.tsx` (51) [client] — PlanningDemo:15
- `RecoveredDemo.tsx` (84) [client] — RecoveredDemo:35
- `page.tsx` (31) — dynamic:14, DeliveryPreview:16

## app/dev/personnel-preview/

- `page.tsx` (19) — dynamic:8, PersonnelPreview:9

## app/dev/push-preview/

- `page.tsx` (36) — dynamic:5, PushPreview:8

## app/downloads/

- `DownloadClient.tsx` (375) [client] — DownloadClient:101
- `page.tsx` (111) — dynamic:15, metadata:21, DownloadsPage:51

## app/login/

- `page.tsx` (6) — LoginPage:3

## app/politique-confidentialite/

- `page.tsx` (85) — metadata:7, PrivacyPolicyPage:13

## app/product/[id]/

- `ProductDetailClient.tsx` (302) [client] — ProductDetailClient:15
- `client.tsx` (160) [client] — ProductDetailClient:11
- `page.tsx` (185) — dynamic:20, generateMetadata:23, ProductPage:97
- `product-detail-client.tsx` (160) [client] — ProductDetailClient:11

## app/search/

- `SearchClient.tsx` (44) [client] — SearchClient:13
- `page.tsx` (99) — dynamic:15, generateMetadata:17, SearchPage:49

## app/shop/

- `ShopClient.tsx` (290) [client] — ShopClient:19
- `page.tsx` (120) — dynamic:17, metadata:19, ShopPage:52

## app/suppression-compte/

- `page.tsx` (78) — metadata:7, AccountDeletionPage:27

## app/zangochap-manager/

- `LoginClient.tsx` (86) [client] — LoginPage:10
- `error.tsx` (57) [client] — ManagerError:7
- `layout.tsx` (64) — metadata:13, ManagerLayout:26
- `page.tsx` (20) — dynamic:5, LoginPage:7

## app/zangochap-manager/accounting/

- `AccountingClient.tsx` (1446) [client] — AccountingClient:107
- `page.tsx` (23) — dynamic:6, AccountingPage:12

## app/zangochap-manager/accounting/bilan/

- `BilanClient.tsx` (361) [client] — BilanClient:59
- `page.tsx` (32) — dynamic:6, BilanPage:16

## app/zangochap-manager/accounting/sessions/[id]/

- `AccountingSessionDetailClient.tsx` (918) [client] — AccountingSessionDetailClient:70
- `page.tsx` (23) — dynamic:6, AccountingSessionPage:12

## app/zangochap-manager/accounting/sessions/by-date/[date]/

- `page.tsx` (21) — dynamic:5, AccountingSessionByDatePage:11

## app/zangochap-manager/admin/automations/

- `AutomationsClient.tsx` (879) [client] — AutomationsClient:150
- `page.tsx` (24) — dynamic:7, AutomationsPage:9

## app/zangochap-manager/admin/cms/

- `CmsClient.tsx` (1160) [client] — CmsClient:214
- `page.tsx` (36) — dynamic:10, CmsPage:12

## app/zangochap-manager/admin/crm/

- `crm-client.tsx` (606) [client] — CRMClient:66
- `page.tsx` (51) — dynamic:7, CRMPage:9

## app/zangochap-manager/admin/delivery/

- `AdminDeliveryClient.tsx` (460) [client] — AdminDeliveryClient:63
- `DeliveryArchives.tsx` (107) [client] — DeliveryArchives:23
- `DeliveryBoard.tsx` (97) [client] — UNASSIGNED:8, DeliveryBoard:16
- `DeliveryDialogs.tsx` (278) [client] — useDialogKeys:16, RiderPicker:32, ConfirmDialog:119, RescheduleDialog:139, ReopenDialog:177, OrderDrawer:207
- `DeliveryList.tsx` (166) [client] — GroupCheckbox:15, DeliveryList:109
- `DeliverySheets.tsx` (167) [client] — DeliverySheets:55
- `delivery-utils.ts` (311) — Deliveryman:4, DeliveryAdminItem:12, DeliveryAdminOrder:14, ViewMode:43, StatusFilter:44, Period:47, NO_COMMUNE:57, STATUS_TABS:59, plural:68, dateKey:72, parseKey:77, shiftKey:81, nextDeliveryKey:88, orderDay:95, longDay:99, shortDay:103, relativeDay:107, isLate:115, matchesPeriod:120, periodLabel:127, orderAmount:136, sumAmount:139, canAssign:141, needsRider:144, isUnpacked:146, canReschedule:149, canAutoDispatch:152, communeOf:155, getChecks:158, matchesStatus:171, matchesSearch:183, CommuneGroup:193, groupByCommune:196, closedDay:215, collectedAmount:222, DeliverySheet:229, buildSheets:242, shortRef:260, buildWordDocument:284
- `page.tsx` (74) — dynamic:8, AdminDeliveryPage:12

## app/zangochap-manager/admin/delivery-sheet/

- `page.tsx` (115) [client] — DeliverySheetPage:9

## app/zangochap-manager/admin/delivery/corrections/

- `DeliveryCorrectionsClient.tsx` (475) [client] — DeliveryCorrectionsClient:146
- `page.tsx` (52) — dynamic:8, DeliveryCorrectionsPage:18

## app/zangochap-manager/admin/delivery/planning/

- `page.tsx` (22) — dynamic:7, DeliveryPlanningPage:9

## app/zangochap-manager/admin/delivery/settlement/

- `SettlementClient.tsx` (730) [client] — SettlementClient:184
- `page.tsx` (66) — metadata:8, dynamic:12, SettlementPage:23

## app/zangochap-manager/admin/expeditions/deposits/

- `DepositVerificationClient.tsx` (107) [client] — DepositVerificationClient:16
- `page.tsx` (20) — dynamic:6, DepositVerificationPage:8

## app/zangochap-manager/admin/import/

- `page.tsx` (170) [client] — ImportPage:10

## app/zangochap-manager/admin/monthly-recap/

- `RecapShow.tsx` (610) [client] — RecapShow:430
- `page.tsx` (41) — metadata:7, dynamic:11, MonthlyRecapPage:15

## app/zangochap-manager/admin/performance/

- `PerformanceClient.tsx` (512) [client] — PerformanceClient:100
- `page.tsx` (17) — metadata:5, dynamic:9, PerformancePage:11

## app/zangochap-manager/admin/promos/

- `PromoClient.tsx` (491) [client] — PromoClient:12
- `page.tsx` (43) — dynamic:7, PromosPage:9

## app/zangochap-manager/admin/push/

- `PushClient.tsx` (939) [client] — PushClient:423
- `page.tsx` (24) — dynamic:7, PushPage:9

## app/zangochap-manager/admin/rider-map/

- `RiderMapClient.tsx` (109) [client] — RiderMapClient:15
- `TrackingMap.tsx` (150) [client] — MapMarker:10, TrackingMap:11
- `ViewerPositionPanel.tsx` (39) [client] — ViewerPositionPanel:5
- `page.tsx` (11) — dynamic:5, RiderMapPage:6
- `place-label.ts` (46) — placeLabel:23
- `use-tracking-stream.ts` (38) [client] — useTrackingStream:4

## app/zangochap-manager/admin/satisfaction/

- `SatisfactionStatsClient.tsx` (398) [client] — SatisfactionStatsClient:115
- `page.tsx` (75) — metadata:11, dynamic:15, SatisfactionStatsPage:20

## app/zangochap-manager/admin/settings/

- `SettingsClient.tsx` (87) [client] — SettingsClient:50
- `SettingsNav.tsx` (86) [client] — SettingsNav:48
- `layout.tsx` (12) — SettingsLayout:4
- `page.tsx` (20) — dynamic:7, SettingsHubPage:9

## app/zangochap-manager/admin/settings/categories/

- `CategoriesClient.tsx` (239) [client] — CategoriesClient:26
- `page.tsx` (20) — dynamic:7, CategoriesPage:9

## app/zangochap-manager/admin/settings/communes/

- `CommunesClient.tsx` (103) [client] — CommunesClient:10
- `page.tsx` (19) — dynamic:7, CommunesPage:9

## app/zangochap-manager/admin/settings/gifts/

- `GiftQuotaClient.tsx` (124) [client] — GiftQuotaClient:25
- `page.tsx` (32) — dynamic:6, GiftQuotaPage:8

## app/zangochap-manager/admin/settings/promos/

- `PromoClient.tsx` (420) [client] — PromoClient:12
- `page.tsx` (6) — OldSettingsPromosPage:3

## app/zangochap-manager/admin/settings/suppliers/

- `SuppliersClient.tsx` (102) [client] — SuppliersClient:9
- `page.tsx` (19) — dynamic:7, SuppliersPage:9

## app/zangochap-manager/admin/settings/team/

- `TeamClient.tsx` (358) [client] — TeamClient:55
- `page.tsx` (41) — dynamic:8, SettingsTeamPage:10

## app/zangochap-manager/admin/settings/team/[userId]/

- `page.tsx` (16) — dynamic:6, RiderPersonnelPage:7

## app/zangochap-manager/admin/settlements/

- `SettlementsClient.tsx` (391) [client] — SettlementsClient:78
- `page.tsx` (57) — dynamic:8, SettlementsPage:19

## app/zangochap-manager/admin/team/

- `TeamClient.tsx` (283) [client] — TeamClient:37
- `page.tsx` (6) — OldTeamPage:3

## app/zangochap-manager/admin/top-products/

- `TopProductsFilters.tsx` (169) [client] — TopProductsFilters:20
- `page.tsx` (145) — dynamic:9, TopProductsPage:11

## app/zangochap-manager/admin/whatsapp/

- `WhatsAppBusinessClient.tsx` (1792) [client] — WhatsAppBusinessClient:149
  - plan interne : **formatDate**:111, **qualityBadge**:120, **templateStatusBadge**:129, **deliveryStatusTone**:139, runHealthCheck:167, loadTemplates:182, loadMarketing:196, openTab:208, useTemplate:218, **HealthTile**:370, **OverviewTab**:379, toggleAutoSend:389, copyWebhookUrl:405, **SendTab**:527, pickTemplate:547, send:573, **TemplatesTab**:750, **SentLogRow**:830, **ImagePicker**:866, onFile:875, **VariableChips**:934, **MarketingTab**:955, saveOrderTemplate:973, openModelForm:993, saveModel:999, removeModel:1012, useGroupMembers:1053, saveSelectionAsGroup:1064, toggleCustomer:1076, selectFiltered:1085, runBroadcast:1096, **groupRuleSummary**:1408, **ContactGroupsCard**:1428, buildRules:1450, openBuilder:1460, applyPreset:1474, runPreview:1478, save:1492, load:1510, rename:1524, remove:1536, toggleCommune:1547, **ActivityTab**:1738
- `page.tsx` (25) — dynamic:7, WhatsAppBusinessPage:9

## app/zangochap-manager/app-referral/

- `CopyLinkButton.tsx` (28) [client] — CopyLinkButton:6
- `actions.ts` (15) [server] — createMissingReferralCodesAction:8
- `page.tsx` (192) — metadata:13, dynamic:17, AppReferralPage:56

## app/zangochap-manager/boutique/

- `BoutiqueRelayClient.tsx` (581) [client] — RelayOrder:31, BoutiqueRelayClient:126
- `page.tsx` (185) — BoutiqueRelayPage:51

## app/zangochap-manager/chat/

- `ChatClient.tsx` (473) [client] — ChatClient:95
- `page.tsx` (17) — dynamic:5, ChatPage:7

## app/zangochap-manager/dashboard/

- `AdminDashboard.tsx` (298) — AdminDashboard:28
- `CollectionDashboard.tsx` (108) — CollectionDashboard:8
- `CommercialDashboard.tsx` (424) — CommercialDashboard:43
- `DashboardRecentOrders.tsx` (187) [client] — DashboardRecentOrders:12
- `PackingDashboard.tsx` (99) — PackingDashboard:9
- `StockDashboard.tsx` (86) — StockDashboard:8
- `page.tsx` (65) — dynamic:10, DashboardPage:20

## app/zangochap-manager/delivery/

- `DeliveryClient.tsx` (618) [client] — DeliveryClient:103

## app/zangochap-manager/developer/logs/

- `DeveloperConsoleClient.tsx` (1893) [client] — DeveloperConsoleClient:92
  - plan interne : fetchBackups:136, handleCreateBackup:158, handleImportBackup:179, handleDownloadBackup:219, handleDeleteBackup:241, handleCloudUpload:256, handleSimulateRestore:277, handleExport:319, handleOpenAction:402, handleConfirmAction:465, «COLUMN 1: EXPORTATION»:1063, «COLUMN 2: BACKUP MANAGER»:1185, «BACKUPS HISTORY LIST»:1291
- `page.tsx` (194) — dynamic:9, DeveloperLogsPage:63

## app/zangochap-manager/directory/

- `DirectoryClient.tsx` (317) [client] — DirectoryClient:34
- `page.tsx` (51) — dynamic:8, DirectoryPage:10

## app/zangochap-manager/inventory/

- `InventoryClient.tsx` (242) [client] — InventoryClient:16
- `page.tsx` (55) — dynamic:7, InventoryPage:16

## app/zangochap-manager/inventory/history/

- `StockHistoryClient.tsx` (477) [client] — StockHistoryClient:40
- `page.tsx` (25) — metadata:6, dynamic:10, StockHistoryPage:12

## app/zangochap-manager/logistics/

- `LogisticsClientManager.tsx` (4)
- `page.tsx` (18) — dynamic:4, LogisticsPage:6

## app/zangochap-manager/logistics/_components/

- `LogisticsMobileStyles.tsx` (136) [client] — LogisticsMobileStyles:5

## app/zangochap-manager/logistics/collection/

- `CollectionClient.tsx` (4) [client] — réexporte @/modules/logistics/collection/CollectionClient
- `page.tsx` (23) — dynamic:6, CollectionPage:8

## app/zangochap-manager/logistics/labels/

- `page.tsx` (22) — dynamic:6, LabelsPage:8

## app/zangochap-manager/logistics/packing/

- `page.tsx` (22) — dynamic:6, PackingPage:8

## app/zangochap-manager/logistics/verification/

- `page.tsx` (12) — VerificationPage:4

## app/zangochap-manager/logistics/verification/print/

- `page.tsx` (137) — dynamic:8, VerificationPrintPage:10

## app/zangochap-manager/logistics/warehouses/

- `WarehouseClient.tsx` (423) [client] — WarehouseClient:24
- `page.tsx` (13) — dynamic:5, WarehousesPage:7

## app/zangochap-manager/marketing/

- `page.tsx` (125) — dynamic:10, MarketingPage:12

## app/zangochap-manager/marketing/import/

- `page.tsx` (123) [client] — ImportPage:9

## app/zangochap-manager/media/

- `MediaClient.tsx` (318) [client] — MediaClient:43
- `page.tsx` (16) — dynamic:5, MediaPage:7

## app/zangochap-manager/orders/

- `page.tsx` (59) — dynamic:8, OrdersPage:23

## app/zangochap-manager/orders/exchanges/

- `page.tsx` (21) — dynamic:6, ExchangeRequestsPage:8

## app/zangochap-manager/orders/new/

- `page.tsx` (25) — dynamic:7, NewOrderPage:9

## app/zangochap-manager/orders/non-packed/

- `page.tsx` (26) — dynamic:8, NonPackedOrdersPage:10

## app/zangochap-manager/orders/recovered/

- `page.tsx` (71) — metadata:9, dynamic:13, RecoveredOrdersPage:20

## app/zangochap-manager/orders/reprogramming/

- `page.tsx` (19) — dynamic:6, ReprogrammingRequestsPage:8

## app/zangochap-manager/orders/to-process/

- `ToProcessClient.tsx` (4) [client] — réexporte @/modules/orders/components/ToProcessClient
- `page.tsx` (37) — dynamic:9, ToProcessOrdersPage:11

## app/zangochap-manager/orders/trash/

- `TrashClient.tsx` (192) [client] — TrashClient:36
- `page.tsx` (25) — dynamic:8, OrdersTrashPage:10

## app/zangochap-manager/products/

- `page.tsx` (104) — dynamic:9, ProductsPage:20

## app/zangochap-manager/products/[id]/edit/

- `page.tsx` (45) — dynamic:11, EditProductPage:13

## app/zangochap-manager/products/new/

- `page.tsx` (35) — dynamic:9, NewProductPage:11

## app/zangochap-manager/products/shortages/

- `page.tsx` (59) — dynamic:9, ShortagesPage:11

## app/zangochap-rider/

- `DeliveryClient.tsx` (604) [client] — DeliveryClient:81
- `history-actions.ts` (66) [server] — getRiderHistory:10
- `layout.tsx` (65) — metadata:9, viewport:15, RiderLayout:22
- `page.tsx` (23) — dynamic:7, DeliveryPage:9
- `types.ts` (80) — RiderOrderItem:3, RiderOrder:17, RiderStats:61, RiderRevenueDay:70
- `utils.ts` (40) — calculateOrderDueTotal:3, calculateOrderCollectionTotal:13, calculatePartialSummary:24

## app/zangochap-rider/components/

- `BottomNav.tsx` (88) [client] — BottomNav:28
- `HistoryGroupCard.tsx` (74) [client] — HistoryGroupCard:15
- `HistoryGroupDetails.tsx` (116) [client] — HistoryGroupDetails:18
- `OrderCard.tsx` (67) [client] — OrderCard:16
- `OrderDetailsSheet.tsx` (752) [client] — OrderDetailsSheet:60
- `ProfileView.tsx` (74) [client] — ProfileView:15
- `RiderGlobalStyles.tsx` (78) [client] — RiderGlobalStyles:5
- `RiderHistory.tsx` (82) [client] — RiderHistory:16
- `RiderTracking.tsx` (225) [client] — RiderTracking:29
- `StatusBadge.tsx` (32) [client] — StatusBadge:15
- `WalletView.tsx` (71) [client] — WalletView:16
- `use-screen-awake.ts` (48) [client] — useScreenAwake:3

## components/

- `AmountInput.tsx` (44) [client] — AmountInput:23
- `AppUpdateBanner.tsx` (45) [client] — AppUpdateBanner:10
- `GlobalChatAccess.tsx` (174) [client] — OPEN_CHAT_EVENT:16, openTeamChat:18, GlobalChatAccess:39
- `GlobalDepositAlert.tsx` (73) [client] — GlobalDepositAlert:11
- `GlobalNotesAccess.tsx` (697) [client] — OPEN_NOTES_EVENT:34, NOTES_DUE_COUNT_EVENT:36, openStaffNotes:38, GlobalNotesAccess:84
- `MobileNav.tsx` (75) [client] — MobileNav:16
- `Modal.tsx` (74) [client] — Modal:19
- `ProductCard.tsx` (179) [client] — ProductCard:26
- `Providers.tsx` (28) [client] — Providers:17
- `ReasonModal.tsx` (94) [client] — ReasonModal:9
- `ReceiptModal.tsx` (118) [client] — ReceiptModal:15
- `RiderMessageAlertOverlay.tsx` (191) [client] — RiderMessageAlert:7, RiderMessageAlertOverlay:29
- `Sidebar.tsx` (772) [client] — Sidebar:219
- `Toast.tsx` (59) [client] — useToast:21, ToastProvider:25
- `Topbar.tsx` (99) [client] — Topbar:15
- `UI.tsx` (133) — TableCard:6, StatusBadge:27, StatCard:39, EmptyState:66, SectionLabel:74, DetailCard:78, ItemLine:85, InfoBanner:109, LocationBadge:117
- `VariantSelectionModal.tsx` (207) [client] — VariantSelectionModal:24
- `WhatsNewModal.tsx` (172) [client] — WhatsNewModal:32

## components/public/

- `LegalPage.tsx` (39) — LEGAL_CONTACT:6, LegalPage:15, LegalSection:28
- `Navbar.tsx` (211) [client] — Navbar:9
- `ProductCard.tsx` (142) [client] — ProductCard:13
- `PublicLayout.tsx` (145) [client] — PublicLayout:18
- `PublicPopup.tsx` (178) [client] — PublicPopup:8
- `PublicPopupLoader.tsx` (31) [client] — PublicPopupLoader:7
- `PublicVariantModal.tsx` (158) [client] — PublicVariantModal:19

## components/ui/

- `button.tsx` (59)
- `command.tsx` (197) [client]
- `dialog.tsx` (161) [client]
- `input-group.tsx` (159) [client]
- `input.tsx` (21)
- `popover.tsx` (91) [client]
- `select.tsx` (202) [client]
- `textarea.tsx` (19)

## lib/

- `CartContext.tsx` (82) [client] — CartItem:5, CartProvider:27, useCart:77
- `auth.ts` (31) — ensureAuth:9
- `client-alerts.ts` (109) [client] — playRiderMessageSound:3, playReminderAlarmSound:36, showBrowserNotification:73, hasSeenRiderAlert:90, markRiderAlertSeen:100
- `constants.ts` (148) — COMMUNES:2, DELIVERY_FEES:24, ROLE_LABELS:44, STATUS_LABELS:56, STATUS_CSS:75, CATEGORIES:93, formatPrice:102, accountingActionLabel:124, formatDate:128, formatDay:137, getInitials:145
- `hooks.ts` (33) — useResponsiveMode:3, useIsMobile:30
- `image-upload-helper.ts` (40) — processImageFile:1
- `jwt-secret.ts` (35) — RIDER_APP_AUDIENCE:12, getJwtSecret:31
- `page-access.ts` (22) — ORDER_STAFF_ROLES:5, hasRole:7, requirePageRole:17
- `prisma.ts` (43)
- `promo-engine.ts` (341) — CartItem:3, getBestAutomaticDiscount:10, validatePromoCode:179
- `rate-limit.ts` (30) — isBlocked:13, recordFailure:17, clearFailures:27
- `registry.tsx` (23) [client] — StyledJsxRegistry:7
- `rider-alert-events.ts` (43) — RiderAlertEvent:18, subscribeToRiderAlerts:24, emitRiderAlert:31, canReceiveRiderAlert:35
- `seo.ts` (269) — SITE_NAME:4, SITE_URL:5, SITE_DESCRIPTION:6, SITE_TAGLINE:8, SITE_LOCALE:9, SITE_CURRENCY:10, SITE_COUNTRY:11, SITE_PHONE:12, SITE_EMAIL:13, DEFAULT_OG_IMAGE:15, getAbsoluteUrl:17, getProductUrl:23, buildProductSeoDescription:27, parseSeoKeywords:42, isGoogleAnalyticsId:50, isFacebookPixelId:54, getOrganizationSchema:61, getWebSiteSchema:90, getBreadcrumbSchema:110, getProductSchema:126, getProductListSchema:245
- `staff-route-guard.ts` (77) — guardStaffRoutes:51, staffRouteGuardConfig:74
- `stale-server-action.ts` (44) [client] — APP_OUTDATED_EVENT:7, isStaleServerActionError:10, markAppOutdated:16, reloadOnStaleServerAction:21, clearStaleServerActionReloadFlag:40
- `stock-sync.ts` (74) — syncProductStock:8, syncVariantStock:54
- `types.ts` (68) — ProductImage:1, SubCategory:7, Category:13, ProductVariant:23, Product:32, Commune:48, StockMovement:54
- `upload.ts` (100) — uploadImage:23, getUploadDir:68, deleteImageFromR2:76
- `use-rider-alert-queue.ts` (30) [client] — useRiderAlertQueue:6
- `useVariantSelection.ts` (83) [client] — useVariantSelection:11
- `utils.ts` (35) — cn:4, getImageUrl:12

## modules/accounting/

- `actions.ts` (1271) [server] — getAccountingWorkspace:226, getAccountingSessionIdForDate:331, getAccountingSessionDetail:430, validateRiderAccountingEntry:493, cancelRiderValidation:581, validateAllRiders:625, closeAccountingSession:683, reopenAccountingSession:722, createAccountingCategory:746, updateAccountingCategory:778, deleteAccountingCategory:803, createAccountingOperation:829, updateAccountingOperation:916, deleteAccountingOperation:966, createAccountingReport:995, getAccountingBilan:1080, getAccountingReportOperations:1237
- `delivery-day.ts` (46) — REAL_DELIVERY_DAY_FROM:11, deliveriesOfAccountingDay:20

## modules/app-referral/

- `referral.server.ts` (323) — ipHash:22, IP_MATCH_WINDOW_MS:30, matchReferralByIp:38, deviceHash:53, findReferralByCode:59, getOrCreateReferralCode:69, createMissingReferralCodes:86, recordReferralClick:97, InstallInput:114, recordAppInstall:127, recordAppSignup:160, ReferralStatsRow:201, loadReferralStats:230
- `referral.ts` (76) — PLAY_STORE_PACKAGE:3, APP_STORE_URL:4, PLAY_STORE_BASE_URL:5, REFERRAL_PATH:8, REFERRAL_OWNER_ROLES:11, normalizeReferralCode:16, referralCodeCandidate:22, playStoreReferrer:35, playStoreUrl:39, codeFromInstallReferrer:44, ReferralPlatform:57, platformFromUserAgent:59, isBotUserAgent:67, referralUrl:73

## modules/auth/

- `actions.ts` (345) [server] — loginAction:41, logoutAction:104, getSession:119, getAccounts:182, createAccount:206, updateAccount:270, deleteAccount:328
- `customer-actions.ts` (87) [server] — registerCustomer:19, loginCustomer:54, logoutCustomer:82

## modules/automations/

- `actions.ts` (212) [server] — AutomationRuleInput:56, getAutomationsConsoleData:84, updateAutomationSettings:107, cancelQueuedAutomation:115, saveAutomationRule:123, toggleAutomationRule:163, deleteAutomationRule:174, sendAutomationTest:185
- `engine.ts` (633) — AUTOMATION_RULES_KEY:27, AUTOMATION_LOG_KEY:28, AUTOMATION_STATE_KEY:29, AUTOMATION_SETTINGS_KEY:30, AUTOMATION_QUEUE_KEY:31, AutomationEvent:37, readAutomationRules:44, writeAutomationRules:49, readAutomationLog:74, getAutomationSettings:80, writeAutomationSettings:98, readAutomationQueue:117, cancelQueuedJob:139, buildScheduleVariables:267, triggerAutomations:479, checkLowStockAfterOrder:493, markScheduleFiredToday:536, runScheduledAutomations:548, processAutomationQueue:592, runAutomationTick:629
- `types.ts` (214) — AutomationTriggerType:7, AutomationConditionOp:13, AutomationCondition:15, AutomationAction:21, AutomationTrigger:36, AutomationRule:46, AutomationLogEntry:59, AutomationSettings:74, DEFAULT_AUTOMATION_SETTINGS:81, AutomationQueueJob:89, describeDelay:105, TRIGGER_LABELS:113, TRIGGER_DESCRIPTIONS:120, ORDER_STATUS_LABELS:128, OPERATOR_LABELS:147, ConditionFieldDef:157, CONDITION_FIELDS:166, conditionFieldsForTrigger:177, AUTOMATION_VARIABLES:182, DAY_LABELS:199, describeTrigger:201

## modules/boutique/

- `relay-actions.ts` (382) [server] — depositRelayParcelAction:94, markRelayParcelPickedUpAction:194, cancelRelayParcelAction:285
- `relay-queries.ts` (21) — getActiveRelayPoints:4

## modules/changelog/

- `entries.ts` (27) — ChangelogHighlight:1, ChangelogEntry:6, CHANGELOG_ENTRIES:26

## modules/chat/

- `actions.ts` (741) [server] — ChatRoomKey:12, ChatMessageView:14, ChatUserView:29, ChatSnapshot:39, RiderMessageAlertView:53, getChatSnapshot:103, getUnreadRiderAlerts:193, getLatestUnreadRiderMessage:225, sendChatMessage:258, toggleCommercialPause:318, getCurrentCommercialPauseStatus:338, recordCommercialContactReport:359, acceptOrderAfterCommercialIntervention:428, sendOrderSupportAlert:556, markChatMessagesRead:697, deleteChatMessage:722

## modules/cms/

- `actions.ts` (70) [server] — getHomeCmsContent:10, saveHomeCmsContent:24, resetHomeCmsContent:48
- `types.ts` (169) — HomeCmsContent:1, DEFAULT_HOME_CMS:61, normalizeHomeCms:135

## modules/crm/

- `actions.ts` (67) [server] — getCustomers:13, upsertCustomerFromOrder:33
- `admin-actions.ts` (8) [server] — deleteCustomer:5
- `admin_actions.ts` (13) [server] — deleteCustomer:7

## modules/delivery-planning/actions/

- `index.ts` (140) [server] — getDeliveryPlanningOverview:27, setAutoAssignOnConfirm:101, saveRiderPlanning:115, resetRiderPlanning:130

## modules/delivery-planning/components/

- `PlanningClient.tsx` (279) [client] — PlanningActions:21, PlanningClient:43
- `PlanningDialogs.tsx` (305) [client] — formatRange:17, DayDialog:55, CommuneDialog:105, RiderDrawer:163, Switch:302

## modules/delivery-planning/helpers/

- `load.ts` (11) — loadDeliveryPlanning:7
- `week.ts` (85) — PlanningRider:11, COMMUNE_NAMES:20, BASE_PLANNING:21, DayState:24, isTeam:26, absenceOn:28, isPresent:31, dayState:35, assignedTo:43, uncoveredCommunes:50, removeAbsenceDay:67, samePlanning:78

## modules/delivery-planning/types/

- `index.ts` (98) — DELIVERY_PLANNING_KEY:5, RiderAbsenceSchema:10, RiderPlanningSchema:17, RiderAbsence:27, RiderPlanning:28, DeliveryPlanningSettings:30, DeliveryPlanning:35, DEFAULT_PLANNING_SETTINGS:40, DEFAULT_WORK_DAYS:42, WEEK_DAYS:44, parseDeliveryPlanning:55, RiderAvailability:72, getRiderAvailability:86

## modules/developer/

- `actions.ts` (1119) [server] — runStockSyncAction:25, clearSystemCacheAction:39, simulateTestOrderAction:55, recalcCustomerStatsAction:129, dbIntegrityCheckAction:183, cleanTestOrdersAction:284, deepCachePurgeAction:332, auditCatalogAction:394, promoHealthCheckAction:482, exportDataAction:609, previewStockSyncAction:970, previewCleanTestOrdersAction:1021, previewCustomerStatsAction:1060
- `audit.ts` (40) — recordDeveloperAudit:17
- `backup-actions.ts` (651) [server] — createSystemBackupAction:142, listSystemBackupsAction:193, importSystemBackupAction:241, deleteSystemBackupAction:355, uploadBackupToCloudAction:375, simulateRestoreBackupAction:411, downloadBackupAction:455, restoreSystemBackupAction:473

## modules/expedition-deposits/

- `actions.ts` (99) [server] — getDepositAdminData:14, reviewExpeditionDeposit:30, getMyDepositAlerts:57, acknowledgeDepositAlert:70, correctExpeditionDeposit:81

## modules/gifts/

- `actions.ts` (150) [server] — getCommercialGiftUsage:14, getGiftQuotaAdminData:54, updateCommercialGiftQuota:99, reviewGiftRequest:113

## modules/logistics/

- `actions.ts` (31) [server] — getCollectionRecords:10, markCollection:14, getItemsToCollect:24, toggleItemVerification:28
- `warehouseActions.ts` (145) [server] — getWarehouses:8, getWarehouseStock:30, deleteWarehouse:47, createWarehouse:64, updateWarehouse:76, getVariantStockDetails:86, transferStock:94, adjustStock:121
- `warehouses.ts` (36) [server] — getWarehouses:5, getWarehouseStock:9, deleteWarehouse:13, createWarehouse:17, updateWarehouse:21, getVariantStockDetails:25, transferStock:29, adjustStock:33

## modules/logistics/collection/

- `CollectionClient.tsx` (634) [client] — CollectionClient:42
- `actions.ts` (196) [server] — getCollectionRecords:18, markCollection:29, getItemsToCollect:126
- `data.ts` (67) — getCollectionPageData:9
- `helpers.ts` (114) — COLLECTION_STOCK_THRESHOLD:4, getCollectionStockLevel:40, shouldSendToCollection:48, hasAlternativeProposalForItem:54, shouldShowInCollectionQueue:68, buildCollectionItems:72, getCollectionLabel:104
- `index.ts` (3) — réexporte ./CollectionClient, ./types
- `types.ts` (28) — CollectionStatusSchema:3, MarkCollectionSchema:5, CollectionStatus:13, MarkCollectionInput:14, CollectionPageData:16, CollectionItem:23

## modules/logistics/components/

- `LogisticsMobileStyles.tsx` (152) [client] — LogisticsMobileStyles:5

## modules/logistics/labels/

- `LabelsClient.tsx` (819) [client] — LabelsClient:35
- `actions.ts` (131) [server] — getTodayLabels:8, toggleLabelStatus:74, checkAllLabels:105

## modules/logistics/packing/

- `PackingClient.tsx` (882) [client] — PackingClient:210
- `data.ts` (107) — assertPackingAccess:19, PackingRange:26, packingRangeWhere:37, getPackingOrders:45, getPackingProducts:69, getPackingPageData:91
- `index.ts` (4) — réexporte ./PackingClient, ./queries, ./types
- `queries.ts` (2) — réexporte ./data
- `types.ts` (34) — PackingHistoryEntry:3, PackingOrderItem:9, PackingOrder:11, PackingStockLevel:18, PackingProductVariant:22, ProductWithVariants:26, PackingUser:31

## modules/logistics/packing/components/

- `PackingItem.tsx` (334) [client]
- `PackingOrderModal.tsx` (406) [client] — PackingOrderModal:28
- `VariantsEditorModal.tsx` (452) [client] — VariantsEditorModal:40

## modules/logistics/verification/

- `ImageLightbox.tsx` (96) [client] — ImageLightbox:11
- `OrderCard.tsx` (277) [client] — OrderCard:60
- `PrintActions.tsx` (26) [client] — PrintActions:5
- `VerificationClient.tsx` (328) [client] — VerificationClient:12
- `actions.ts` (109) [server] — toggleItemVerification:12, toggleItemPacking:102, markItemNotPacked:106
- `hooks.ts` (134) [client] — useVerificationData:17
- `index.ts` (9)
- `types.ts` (22) — ProductWithVariants:3, OrderItemWithProduct:8, OrderWithItems:12, PreviewItemData:16

## modules/marketing/

- `actions.ts` (47) [server] — createPromoCode:8, togglePromoStatus:31, deletePromoCode:40

## modules/media/

- `actions.ts` (87) [server] — getMediaFiles:23, deleteMediaFile:53, uploadMediaFile:75

## modules/mobile-api/

- `catalog.ts` (326) — HIDDEN_CATEGORY_NAMES:11, CatalogEntry:16, ProductSort:34, ProductQuery:36, publicProductWhere:56, sellableStock:63, absoluteImage:67, mainImage:74, getCatalog:142, isDeal:151, queryCatalog:160, toSummary:210, isNew:229, getProductDetail:234, getRelated:281, getPublicCategories:293, getSuggestions:317
- `customer.ts` (155) — registerSchema:42, loginSchema:53, registerCustomer:81, loginCustomer:109, requireCustomer:122, customerProfile:140, customerOrders:145
- `delivery.ts` (50) — DeliveryZone:6, buildZones:15, getDeliveryZones:29, getRelayPoints:35, findZone:46
- `errors.ts` (8) — MobileApiError:2
- `home.ts` (81) — hrefToTarget:16, getMobileHome:34
- `http.ts` (66) — json:15, preflight:25, handle:30, rateLimit:50, intParam:61
- `orders.ts` (333) — cartValidationSchema:25, promoValidationSchema:27, createOrderSchema:34, CreateOrderInput:55, normalizeCiPhone:60, isValidCiPhone:65, validateCart:138, validatePromo:161, createMobileOrder:179, CustomerOrder:284, toCustomerOrder:287, trackOrder:319
- `push.ts` (16) — registerPushSchema:4, unregisterPushSchema:13, openedPushSchema:15
- `text.ts` (72) — normalizeText:4, editDistance:14, fuzzyScore:35, compareSizes:59

## modules/monthly-recap/

- `recap.server.ts` (37) — getCachedPerformanceStats:20
- `recap.ts` (341) — RECAP_PATH:7, PREVIOUS_MONTH_UNTIL_DAY:13, RecapMonth:15, RecapRange:24, monthKey:38, monthLabel:47, defaultRecapMonthKey:52, resolveRecapMonth:59, comparisonRange:78, recentMonthKeys:93, evolution:101, initials:106, TeamKey:115, RecapMetric:117, RecapPerson:123, RecapTeam:137, RecapData:146, buildRecapData:212

## modules/notes/

- `actions.ts` (130) [server] — getMyStaffNotes:35, upsertMyStaffNote:40, patchMyStaffNote:90, deleteMyStaffNote:124
- `types.ts` (64) — StaffNotePriority:1, StaffNote:3, STAFF_NOTE_PRIORITIES:20, MAX_STAFF_NOTES:23, normalizeStaffNote:31, normalizeStaffNotes:57

## modules/orders/

- `recovery-stats.server.ts` (181) — RecoveryDateBasis:8, RecoveryState:9, RecoveryFilters:11, RecoveryRow:27, RecoveryTotal:51, RECOVERY_LIMIT:54, loadRecoveries:70
- `recovery-view.ts` (82) — RecoveryOutcome:8, RecoveryTab:9, outcomeOf:11, RECOVERY_TABS:18, statusLabel:27, RecoveryViewFilters:30, recovererKey:32, orderCommercialKey:33, matchesRecovery:38, CommercialScore:50, scoreCommercials:53, recoveryPeriods:69
- `recovery.ts` (171) — RECOVERY_SOURCE_STATUSES:6, RELAUNCH_STATUSES:12, RECOVERED_STATUSES:15, RECOVERY_ROLES:18, RECOVERY_MANAGE_ROLES:21, canManageRecovery:23, RECOVERY_NOTE_MAX:27, lastReturnDate:46, RecoveryEligibilityOrder:56, isRecoveryEligible:68, canRecordRecovery:75, isRecovered:79, RelaunchOrder:83, RelaunchPlan:95, relaunchPlan:97, reprogrammedRefs:121, RELAUNCH_ENTRY:130, currentCycleHistory:144, currentCycleHistory:145, currentCycleHistory:146, relaunchedAt:152, relaunchType:159, recoveredAmount:168
- `satisfaction-stats.server.ts` (133) — SatisfactionStatsFilters:13, SATISFACTION_REVIEWS_LIMIT:22, satisfactionRange:33, loadSatisfactionReviews:44, loadSatisfactionFilterOptions:126
- `satisfaction-stats.ts` (133) — SATISFACTION_MIN_REVIEWS_DEFAULT:5, SATISFACTION_RANKING_SIZE:8, SatisfactionDateBasis:10, SatisfactionReview:12, ProductSatisfactionStat:33, AuthorSatisfactionStat:45, satisfactionRate:55, productKeyOf:60, aggregateByProduct:64, rankProducts:87, aggregateByAuthor:99, buildSatisfactionCsv:121
- `satisfaction.ts` (16) — SATISFACTION_STATUSES:5, SATISFACTION_ROLES:8, SATISFACTION_COMMENT_MAX:10, canRecordSatisfaction:12

## modules/orders/actions/

- `actions.ts` (89) [server] — generateUniqueRef:36, getOrCreateDefaultWarehouse:40, getOrder:46, createOrder:47, createPublicOrder:48, deleteOrder:49, updateOrderDetails:50, addOrderHistoryEntry:51, duplicateOrder:52, reprogramOrder:53, takeToProcessOrder:54, reassignOrderLead:55, updateRoundRobinActiveCommercials:56, updateOrderStatus:59, reopenDeliveryOrder:60, markPartialDelivery:61, assignOrderToDeliveryman:64, bulkAssignOrders:65, autoAssignDeliveryOrders:66, getDeliveryDispatchPlan:67, applyDeliveryDispatchPlan:68, getDeliveryDispatchAudit:69, applyDeliveryDispatchCorrections:70, getPendingSettlements:73, getSettlementHistory:74, createSettlement:75, getSettlementStats:76, getRiderSettlementStats:77, getDeliverySettlementDashboard:78, toggleCommercialContacted:79, getSidebarCounts:82, getDashboardStats:83, getPerformanceStats:84, getUserPerformanceDetails:85, getStockHistory:88
- `analytics-actions.ts` (706) [server] — getSidebarCounts:13, getDashboardStats:22, getPerformanceStats:349, getUserPerformanceDetails:539
- `auto-assign-on-confirm.ts` (77) — AutoAssignResult:12, autoAssignAtConfirmation:16
- `delivery-actions.ts` (628) [server] — assignOrderToDeliveryman:106, bulkAssignOrders:167, DeliveryDispatchOptions:258, DeliveryDispatchApplyOptions:267, getDeliveryDispatchPlan:273, DeliveryDispatchAssignmentInput:365, applyDeliveryDispatchPlan:367, DeliveryDispatchAuditOptions:458, getDeliveryDispatchAudit:460, DeliveryDispatchCorrectionInput:523, applyDeliveryDispatchCorrections:531, autoAssignDeliveryOrders:617
- `dispatch-context.ts` (105) — DISPATCH_HISTORY_DAYS:12, DISPATCH_PRESENCE_DAYS:13, DISPATCH_LOAD_STATUSES:15, parseDispatchDay:17, DispatchContext:26, loadDispatchContext:39
- `exchange-actions.ts` (208) [server] — getExchangeRequests:37, requestOrderExchange:56, reviewOrderExchange:107
- `index.ts` (212) [server] — getExchangeRequests:8, getExchangeRequestsForUi:9, reviewOrderExchange:16, reviewOrderExchangeForUi:18, getReprogrammingRequests:37, reviewOrderReprogramming:41, generateUniqueRef:47, getOrCreateDefaultWarehouse:51, getOrder:55, createOrder:59, createPublicOrder:63, deleteOrder:67, updateOrderDetails:71, addOrderHistoryEntry:75, duplicateOrder:79, duplicateOrderForUi:84, reprogramOrder:95, takeToProcessOrder:99, reassignOrderLead:103, updateRoundRobinActiveCommercials:107, updateOrderStatus:111, reopenDeliveryOrder:115, markPartialDelivery:119, assignOrderToDeliveryman:129, bulkAssignOrders:133, autoAssignDeliveryOrders:137, getDeliveryDispatchPlan:141, applyDeliveryDispatchPlan:145, getDeliveryDispatchAudit:152, applyDeliveryDispatchCorrections:156, getPendingSettlements:160, getSettlementHistory:164, createSettlement:168, getSettlementStats:177, getRiderSettlementStats:181, getDeliverySettlementDashboard:185, toggleCommercialContacted:189, getSidebarCounts:193, getDashboardStats:197, getPerformanceStats:201, getUserPerformanceDetails:205, getStockHistory:209
- `order-actions.ts` (676) [server] — getOrder:61, createOrder:74, createPublicOrder:95, deleteOrder:108, updateOrderDetails:168, addOrderHistoryEntry:426, takeToProcessOrder:438, duplicateOrder:521, reprogramOrder:553, reassignOrderLead:595, updateRoundRobinActiveCommercials:633
- `order-creation-service.ts` (668) — OrderCreationInput:23, createOrderWithContext:71
- `public-checkout.ts` (167) — PublicCheckoutInput:34, CheckoutQuote:60, PublicCheckoutResult:66, buildPublicOrder:70
- `queries.ts` (462) — NonPackedOrdersPeriod:28, ORDERS_PAGE_SIZE:30, buildOrdersWhere:41, getOrdersListData:90, getOrdersStaffData:150, getToProcessOrders:168, getNonPackedOrdersData:278, getNewOrderPageData:368, getRoundRobinState:398, getNextRoundRobinCommercial:418
- `recovery-actions.ts` (387) [server] — RecoveryInfo:36, RecoveryCommercial:47, RecoveryInput:49, getOrderRecovery:138, saveOrderRecovery:254, clearOrderRecovery:365
- `reprogramming-actions.ts` (76) [server] — getReprogrammingRequests:25, requestOrderReprogramming:37, reviewOrderReprogramming:42
- `satisfaction-actions.ts` (180) [server] — SatisfactionLine:17, SatisfactionInput:37, getOrderSatisfaction:72, saveOrderSatisfaction:104
- `settlement-actions.ts` (643) [server] — getPendingSettlements:219, getSettlementHistory:239, createSettlement:272, getSettlementStats:320, getDeliverySettlementDashboard:374, getRiderSettlementStats:503, toggleCommercialContacted:617
- `sidebar-counts.ts` (138) — SidebarCounts:4, SidebarCountsUser:15, emptySidebarCounts:20, getSidebarCountsForUser:32
- `status-actions.ts` (558) [server] — updateOrderStatus:35, reopenDeliveryOrder:316, markPartialDelivery:384
- `stock.ts` (491) — InsufficientStockError:14, recordStockMovement:117, decrementStockForOrder:225, restoreStockForOrder:266, restoreStockForOrderItem:304, restockVariant:342, setVariantWarehouseStock:362, transferVariantStock:413, getStockHistory:479
- `trash-actions.ts` (111) [server] — getDeletedOrders:19, restoreOrder:55

## modules/orders/components/

- `DeliveryDispatchAuditModal.tsx` (230) [client] — DispatchAuditActions:16, DeliveryDispatchAuditModal:38
- `DeliveryDispatchModal.tsx` (383) [client] — DispatchActions:16, DeliveryDispatchModal:38
- `ExchangePendingReminder.tsx` (69) [client] — ExchangePendingReminder:9
- `ExchangeRequestsClient.tsx` (120) [client] — ExchangeRequestsClient:15
- `NewOrderClient.tsx` (1385) [client] — NewOrderClient:34
- `NonPackedClient.tsx` (557) [client] — NonPackedClient:46
- `OrdersClient.tsx` (10116) [client] — OrdersClient:208
  - plan interne : goToPage:727, handleStatusChange:789, handleReproDispo:796, handleReprogram:803, handleDuplicate:821, handleUpdateDetails:848, handleDelete:855, handleAssign:864, handleWhatsApp:871, handlePrintReceipt:1285, handleDownloadPDF:4651, «SEARCH BAR»:5817, «FILTERS»:5861, «TABLE»:6024, «PAGINATION»:6338, «ORDER DETAIL MODAL»:6443, **TypeBadge**:6866, **OrderDetailModal**:6927, handleSave:7027, findPhone:7049, «LIFE CYCLE PROGRESS»:7383, **StaffRow**:8104, **OrderFormModal**:8168, getDefaultDeliveryDate:8192, buildConfirmData:8272, addItemWithVariant:8406, removeItem:8445, toggleItemGift:8452, updateItemQty:8476, getVariantStock:8486, «LEFT PANEL: CLIENT INFO»:8593, «MIDDLE PANEL: PRODUCT CATALOG»:8929, «RIGHT PANEL: CART RECAP»:9238, «VARIANT SELECTOR MODAL»:10096
- `ReprogrammingRequestsClient.tsx` (82) [client] — ReprogrammingRequestsClient:14
- `ToProcessClient.tsx` (736) [client] — ToProcessClient:23

## modules/orders/components/_components/

- `NonPackedItem.tsx` (156) [client] — NonPackedItem:41
- `NonPackedModal.tsx` (333) [client] — NonPackedModal:182
- `RecoveryModal.tsx` (262) [client] — RecoveryModalActions:24, RecoveryModal:48
- `RecoveryRowActions.tsx` (63) [client] — RecoveryRowActions:21
- `ReminderMotif.tsx` (107) [client] — ReminderMotif:79
- `SatisfactionModal.tsx` (217) [client] — SatisfactionModal:21
- `WhatsAppSendModal.tsx` (135) [client] — WhatsAppSendModal:15

## modules/orders/components/recovered/

- `RecoveredOrdersClient.tsx` (334) [client] — RecoveredInitial:25, RecoveredOrdersClient:39

## modules/orders/helpers/

- `delivery-dispatch.ts` (384) — DISPATCH_ELIGIBLE_STATUSES:7, HABITUAL_COMMUNE_SHARE:14, DispatchOrder:18, DispatchRider:30, DispatchInput:32, DispatchAssignment:53, DispatchSkip:59, DispatchPlan:61, normalizeCommune:74, DISPATCH_UNPACKED_STATUSES:80, DispatchEligibilityOptions:90, getDispatchIneligibility:93, createTeamResolver:128, planDeliveryDispatch:160, DispatchAuditOrder:251, DispatchAuditInput:258, DispatchProblem:269, DispatchCorrection:271, auditDeliveryDispatch:280
- `exchange-diagnostics.ts` (26) — exchangeTechnicalMessage:3, logExchangeFailure:18
- `expedition-day.ts` (16) — getExpeditionDayRange:2, isInExpeditionDay:13
- `index.ts` (122) — isRole:6, checkOrderAccess:13, generateUniqueRef:33, upsertCustomerFromOrder:72, getOrCreateDefaultWarehouse:100

## modules/orders/types/

- `exchange.ts` (143) — parseExchangeDate:7, ExchangeOrderSchema:24, ExchangeOrderInput:70, ExchangeCorrectionSchema:78, ExchangeCorrection:82, StoredExchangeRequestSchema:90, exchangeValidationMessage:101, ExchangeRequest:121, EXCHANGE_PREFIX:142
- `reprogramming.ts` (84) — parseReprogrammingDate:7, ReprogramOrderSchema:24, ReproDispoSchema:61, ReprogramOrderInput:62, ReprogrammingRequest:63, REPROGRAMMING_PREFIX:83
- `schema.ts` (32) — OrderItemSchema:4, CreateOrderSchema:14, OrderItemInput:30, CreateOrderInput:31

## modules/personnel/

- `RiderPersonnelForm.tsx` (118) [client] — RiderPersonnelForm:12
- `actions.ts` (62) [server] — getRiderPersonnel:9, saveRiderPersonnel:28
- `files.ts` (16) — MAX_PERSONNEL_FILE_BYTES:3, preparePersonnelFile:4
- `summary.ts` (8) — personnelSummary:2
- `types.ts` (92) — sections:3, documentKinds:37, DocumentKindSchema:38, DocumentKind:39, PersonnelData:40, PersonnelSchema:51, emptyPersonnel:60, personnelCompletion:64, personnelRoles:85, isPersonnelRole:86, riderFields:87, personnelSections:88, allowedPersonnelDocument:91

## modules/products/

- `availability.ts` (240) — NON_RESERVING_STATUSES:21, ProductUnavailableError:30, ProductAvailability:38, getProductAvailability:84, getBlockedProductIds:123, excludeBlockedProductsWhere:131, assertOrderLinesAvailable:151, annotateBlockingStock:221
- `stock-mode.ts` (36) — STOCK_MODES:6, StockModeValue:8, DEFAULT_STOCK_MODE:10, STOCK_MODE_LABELS:12, STOCK_MODE_DESCRIPTIONS:18, STOCK_MODE_AUDIT_ACTION:24, isStockMode:26, parseStockMode:30

## modules/products/actions/

- `actions.ts` (995) [server] — getProducts:33, getProductById:82, createProduct:106, updateProductVariants:260, getProductVariantsById:333, updateProductVariantsById:352, updateProductVariantStockLevels:435, updateProduct:563, bulkUpdateProductStockMode:831, deleteProduct:879, markProductSent:916, fixAllProductStocks:928, getStockMovements:949, getAutomaticDiscountAction:969, validatePromoCodeAction:982
- `index.ts` (65) [server] — getProducts:5, getProductById:9, createProduct:13, updateProductVariants:17, updateProduct:24, bulkUpdateProductStockMode:28, deleteProduct:32, markProductSent:36, fixAllProductStocks:40, getStockMovements:44, getAutomaticDiscountAction:48, validatePromoCodeAction:56

## modules/products/components/

- `EditProductClient.tsx` (43) [client] — EditProductClient:10
- `NewProductClient.tsx` (43) [client] — NewProductClient:10
- `ProductForm.tsx` (1155) [client] — ProductForm:158
- `ProductsClient.tsx` (698) [client] — ProductsClient:54
- `ShortagesClient.tsx` (106) [client] — ShortagesClient:12

## modules/push/

- `actions.ts` (229) [server] — PushCampaignInput:49, getPushConsoleData:58, savePushCampaign:77, cancelPushCampaign:133, deletePushCampaign:144, previewPushAudience:156, sendPushTest:176, updatePushSettings:203, searchPushProducts:215, resolvePushLink:224
- `engine.ts` (373) — orderNumber:62, RegisterInput:68, registerDevice:78, unregisterDevice:107, resolveAudience:152, sendCampaign:186, processDueCampaigns:216, recordCampaignOpen:225, notifyOrderStatusPush:232, notifyRiderAssignments:265, notifyRider:291, sendTestPush:304, processReceipts:319, runPushTick:333, devicesOverview:342
- `expo.ts` (76) — ExpoMessage:9, ExpoTicket:22, isExpoPushToken:26, sendExpoMessages:38, ExpoReceipt:59, getExpoReceipts:62
- `store.ts` (175) — withLock:49, deviceId:58, readDevice:62, writeDevice:66, readAllDevices:70, deactivateDevices:75, readCampaigns:84, updateCampaigns:89, patchCampaign:101, readPushSettings:109, writePushSettings:119, appendPushLog:125, readPushLog:129, PendingReceipt:135, addPendingReceipts:137, takeDueReceipts:146, readDailyCounts:161, bumpDailyCounts:166
- `types.ts` (181) — PushTarget:6, PushTopic:15, TOPIC_LABELS:17, PushPlatform:23, PushDevice:25, PushAudience:45, PushCampaignStatus:56, PushCampaign:58, OrderStatusTemplate:75, PushSettings:77, ORDER_PUSH_STATUSES:91, DEFAULT_ORDER_TEMPLATES:102, DEFAULT_PUSH_SETTINGS:113, ORDER_PUSH_VARIABLES:123, PUSH_COLLECTIONS:131, PushLogEntry:138, TITLE_MAX:147, BODY_MAX:148, describeAudience:150, describeTarget:165

## modules/rider-app/

- `api.ts` (87) — requireRider:11, statusSchema:18, partialSchema:26, alertSchema:33, setMissionStatus:54, setPartialDelivery:66, sendMissionAlert:77
- `auth.ts` (44) — riderLoginSchema:11, loginRider:22
- `orders.ts` (185) — loadRiderOrders:8, riderOrdersVersion:176
- `proof.ts` (64) — proofSchema:15, addDeliveryProof:34, readDeliveryProof:59
- `tour.ts` (121) — noteSchema:13, addMissionNote:25, cashDaySchema:44, cashReportSchema:45, cashSummary:54, submitCashReport:97

## modules/rider-tracking/

- `colors.ts` (7) — riderColor:2
- `ingest.ts` (78) — IngestResult:15, ingestTracking:21
- `segments.ts` (23) — trackSegments:2
- `types.ts` (47) — RiderTrackPoint:1, RiderTrackState:11, RiderTrackingResponse:23, trackingStatus:32, positionAge:38
- `validation.ts` (37) — trackingInput:3, validCaptureTime:17, historyRange:22, distanceMeters:30
- `viewer-position.ts` (3) — ViewerPosition:1, SelectedPosition:2

## modules/settings/

- `actions.ts` (121) [server] — getCategories:8, createCategory:18, updateCategory:26, deleteCategory:34, createSubCategory:41, updateSubCategory:49, deleteSubCategory:57, getSuppliers:64, createSupplier:72, updateSupplier:79, deleteSupplier:86, getCommunes:93, createCommune:99, updateCommune:107, deleteCommune:115

## modules/whatsapp/

- `actions.ts` (267) [server] — getWhatsAppConsoleData:54, updateWhatsAppSettings:74, checkWhatsAppHealth:102, getWhatsAppTemplates:145, sendWhatsAppMessage:178, uploadWhatsAppMedia:251
- `config.ts` (45) — WhatsAppServerConfig:3, getWhatsAppServerConfig:12, getWhatsAppConfigurationStatus:27
- `marketing-actions.ts` (335) [server] — getMarketingWorkspace:145, previewSmartGroup:180, saveContactGroup:199, deleteContactGroup:239, getContactGroupMembers:251, saveMarketingModel:260, deleteMarketingModel:289, sendMarketingBroadcast:302
- `message-builder.ts` (154) — normalizeIvorianPhone:9, ORDER_TEMPLATE_VARIABLES:21, CUSTOMER_TEMPLATE_VARIABLES:39, DEFAULT_ORDER_TEMPLATE:48, renderTemplate:72, customerTemplateVariables:83, orderTemplateVariables:93, buildOrderWhatsAppMessage:133, SAMPLE_ORDER:139
- `order-actions.ts` (56) [server] — getOrderMessagePreview:11, sendOrderWhatsAppMessage:25
- `send.ts` (245) — SENT_LOG_KEY:12, WEBHOOK_LOG_KEY:13, SETTINGS_KEY:14, LOG_LIMIT:16, GraphResult:18, graphFetch:20, graphErrorMessage:47, readCmsLog:51, appendCmsLog:56, getWhatsAppSettings:66, sendWhatsAppText:85, sendWhatsAppImage:130, sendWhatsAppContent:182, appendOrderHistory:202, notifyOrderCreatedWhatsApp:213

## prisma/

- `schema.prisma` (894) — Role:9, OrderStatus:22, MovementType:43, PackingItemStatus:53, GiftApprovalStatus:59, DepositVerificationStatus:66, SettlementStatus:73, PromoType:79, PromoRule:85, ChatMessageScope:91, AccountingOperationType:97, AccountingOperationSource:103, AccountingCategoryType:110, AccountingSessionStatus:115, RiderTrackingState:120, RiderLocationPoint:134, User:149, RiderPersonnelProfile:177, RiderPersonnelDocument:190, ChatMessage:202, ChatRead:227, DeveloperAuditLog:240, AccountingSession:255, AccountingCategory:276, AccountingOperation:293, AccountingAuditLog:332, AccountingReport:356, AccountingGroup:379, StockMovement:396, Settlement:414, Category:429, SubCategory:439, Supplier:451, Product:459, StockMode:506, ProductStatus:512, ProductImage:519, ImageType:536, ProductVariant:543, Warehouse:557, StockLevel:567, Order:579, OrderItem:665, ProductSatisfaction:700, OrderRecovery:727, GiftApprovalRequest:749, CollectionRecord:773, PromoCode:785, PromoUsage:806, Customer:819, Commune:834, CmsContent:842, AppReferralCode:851, AppReferralClick:861, AppInstall:877
- `seed.ts` (439)

## scripts/

- `audit-accounting-readonly.ts` (225)
- `check-stock.ts` (29)
- `clean-duplicates.ts` (61)
- `cleanup-rider-demo.mjs` (51)
- `create-test-exchange-request.mjs` (78)
- `gen-code-index.mjs` (85)
- `import-wix.ts` (167)
- `repair-stock.ts` (222)
- `rider-demo.mjs` (91)
- `test-access-security.mjs` (167)
- `test-accounting-day.mjs` (50)
- `test-delivery-dispatch.mjs` (502)
- `test-exchange-reminder.mjs` (47)
- `test-expedition-day.cjs` (27)
- `test-mobile-api.mjs` (124)
- `test-order-exchanges.mjs` (447)
- `test-order-reprogramming.mjs` (3)
- `test-recovery-relaunch.mjs` (186)
- `test-rider-alerts.mjs` (63)
- `test-rider-app.mjs` (170)
- `test-rider-history.mjs` (54)
- `test-rider-personnel.mjs` (162)
- `test-rider-place.mjs` (35)
- `test-rider-stream.mjs` (46)
- `test-rider-tracking.mjs` (147)
- `test-stale-server-action.mjs` (50)
