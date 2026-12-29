import { createBrowserRouter, Navigate, useParams, useSearchParams } from "react-router";
import { RootWrapper } from "./components/RootWrapper";
import { PairmeGroupPaidPage } from "./pages/PairmeGroupPaidPage";
import { RootLayout } from "./components/RootLayout";
import { useAuth } from "./contexts/AuthContext";
import { QMAdminLayout } from "./components/QMAdminLayout";
import { CustomersPage } from "./pages/CustomersPage";
import { QuoteMePage } from "./pages/QuoteMePage";
import { DashboardRoleRouter } from "./components/DashboardRoleRouter";
import { StartNewQuotePage } from "./pages/StartNewQuotePage";
import { QuoteBuilderPage } from "./pages/QuoteBuilderPage";
import { SettingsPage } from "./pages/SettingsPage";
import { QuotesPage } from "./pages/QuotesPage";
import { ChefQuotesPage } from "./pages/chef/ChefQuotesPage";
import { QuotesRoleRouter } from "./components/QuotesRoleRouter";
import { MapIngredientsPage } from "./pages/MapIngredientsPage";
import { ExportFinalizePage } from "./pages/ExportFinalizePage";
import { ErrorPage } from "./pages/ErrorPage";
import { AuthPage } from "./pages/AuthPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { QMAdminDashboard } from "./pages/admin/QMAdminDashboard";
import { QMAdminSignups } from "./pages/admin/QMAdminSignups";
import { QMAdminDistributors } from "./pages/admin/QMAdminDistributors";
import { QMAdminDistributorDetailPage } from "./pages/admin/QMAdminDistributorDetail";
import { QMAdminUnassociatedReps } from "./pages/admin/QMAdminUnassociatedReps";
import { QMAdminRestaurants } from "./pages/admin/QMAdminRestaurants";
import { QMAdminRestaurantDetailPage } from "./pages/admin/QMAdminRestaurantDetail";
import { QMAdminRestaurantCrawlTruth } from "./pages/admin/QMAdminRestaurantCrawlTruth";
import { QMAdminRestaurantGroups } from "./pages/admin/QMAdminRestaurantGroups";
import { QMAdminHotels } from "./pages/admin/QMAdminHotels";
import { QMAdminRetailLocations } from "./pages/admin/QMAdminRetailLocations";
import { QMAdminMap } from "./pages/admin/QMAdminMap";
import { QMAdminRetailMap } from "./pages/admin/QMAdminRetailMap";
import { QMAdminRetailLocationDetailPage } from "./pages/admin/QMAdminRetailLocationDetail";
import { QMAdminStickerCodes } from "./pages/admin/QMAdminStickerCodes";
import { QMAdminFeedback } from "./pages/admin/QMAdminFeedback";
import { QMAdminMeps } from "./pages/admin/QMAdminMeps";
import { QMAdminMepPeople } from "./pages/admin/QMAdminMepPeople";
import { QMAdminMepIntroQueue } from "./pages/admin/QMAdminMepIntroQueue";
import { QMAdminBottleListPhotos } from "./pages/admin/QMAdminBottleListPhotos";
import { MepSignInPage } from "./pages/mep/MepSignInPage";
import { MepHomePage } from "./pages/mep/MepHomePage";
import { QMAdminHotelDetailPage } from "./pages/admin/QMAdminHotelDetail";
import { QMAdminRestaurantLoads } from "./pages/admin/QMAdminRestaurantLoads";
import { QMAdminRestaurantLoadDetail } from "./pages/admin/QMAdminRestaurantLoadDetail";
import { QMAdminUsers } from "./pages/admin/QMAdminUsers";
import { QMAdminUserDetailPage } from "./pages/admin/QMAdminUserDetail";
import { QMAdminWineProducers } from "./pages/admin/QMAdminWineProducers";
import { QMAdminProducerDuplicates } from "./pages/admin/QMAdminProducerDuplicates";
import { QMAdminBrandDetail } from "./pages/admin/QMAdminBrandDetail";
import {
  QuotingRulesPage, QuotingSynonymsPage, QuotingTrainingPage, QuotingConceptsPage, QuotingChangeLogPage,
  QuotingDiagnosePage, CatalogsPage, WordListsPage, FoodPage, TastingProfilesPage, KindsPage, TestASearchPage,
} from "./pages/admin/QMAdminMatchingEngine";
import { QMAdminFindProduct } from "./pages/admin/QMAdminFindProduct";
import { StoreCorpusCard } from "./pages/admin/_storeCorpusCard";
import { AdminPageTabs, USER_TABS, RETAIL_TABS, MEP_TABS, DRINK_TABS, PRODUCER_TABS, CATALOG_RULE_TABS, REVIEW_TABS } from "./components/admin/AdminPageTabs";
import { AdminMoved, BrandsMoved, MatchingMoved } from "./components/admin/AdminMoved";
import { ADMIN_MOVED } from "./components/admin/qmAdminNav";
import { QMAdminBrandRules } from "./pages/admin/QMAdminBrandRules";
import { QMAdminDistributorExclusions } from "./pages/admin/QMAdminDistributorExclusions";
import { QMAdminClusterLabels } from "./pages/admin/QMAdminClusterLabels";
import { QMAdminKnowledgeGapFiller } from "./pages/admin/QMAdminKnowledgeGapFiller";
import { QMAdminGapFillerNeedsPick } from "./pages/admin/QMAdminGapFillerNeedsPick";
import { QMAdminOperationalMemoryLearnings } from "./pages/admin/QMAdminOperationalMemoryLearnings";
import { QMAdminChefs } from "./pages/admin/QMAdminChefs";
import { QMAdminProductPipeline } from "./pages/admin/QMAdminProductPipeline";
import { QMAdminBeverages } from "./pages/admin/QMAdminBeverages";
import { QMAdminBeverageDetail } from "./pages/admin/QMAdminBeverageDetail";
import { QMAdminDataSummary } from "./pages/admin/QMAdminDataSummary";
import { QMAdminWineMatches } from "./pages/admin/QMAdminWineMatches";
import { QMAdminWineAsks } from "./pages/admin/QMAdminWineAsks";
import { QMAdminNotFound } from "./pages/admin/QMAdminNotFound";
import { QuotePreviewPage } from "./pages/QuotePreviewPage";
import { PaywallPage } from "./pages/PaywallPage";
import { OnboardingConfirmPage } from "./pages/OnboardingConfirmPage";
import { DistributorHomePage } from "./pages/DistributorHomePage";
import { DistributorCommandCenterPage } from "./pages/DistributorCommandCenterPage";
import { CCLayout } from "./components/distributor-admin/command-center/CCLayout";
import { CCTodayPage } from "./pages/command-center/CCTodayPage";
import { CCQuotesPage } from "./pages/command-center/CCQuotesPage";
import { CCQuoteDetailPage } from "./pages/command-center/CCQuoteDetailPage";
import { CCSoonPage } from "./pages/command-center/CCSoonPage";
import { CCAssignPage } from "./pages/command-center/CCAssignPage";
import { CCSearchPage } from "./pages/command-center/CCSearchPage";
import { CCInboundPage } from "./pages/command-center/CCInboundPage";
import { CatalogManagePage } from "./pages/CatalogManagePage";
import { CatalogConfirmationPage } from "./pages/CatalogConfirmationPage";
import { RepInvitePage } from "./pages/RepInvitePage";
import { DistributorRepsPage } from "./pages/DistributorRepsPage";
import { OnboardingDocsPage } from "./pages/OnboardingDocsPage";
import { VendorsPage } from "./pages/VendorsPage";
import { VendorDetailPage } from "./pages/VendorDetailPage";
import { LocationPage } from "./pages/LocationPage";
import { ChefSignupPage } from "./pages/chef/ChefSignupPage";
import { ChefEntryPage } from "./pages/chef/ChefEntryPage";
import { ChefStatusPage } from "./pages/chef/ChefStatusPage";
import { QuoteStateDocumentPreviewPage } from "./pages/chef/QuoteStateDocumentPreviewPage";
import { RepCatalogEmailPreviewPage } from "./pages/chef/RepCatalogEmailPreviewPage";
import { ChefCatalogEmailPreviewPage } from "./pages/chef/ChefCatalogEmailPreviewPage";
import { ChefQuoteReceiptPage } from "./pages/chef/ChefQuoteReceiptPage";
import { ChefOrderGuidePage } from "./pages/chef/ChefOrderGuidePage";
import { ChefWelcomePage } from "./pages/chef/ChefWelcomePage";
import { ChefCatalogSelectionPage } from "./pages/chef/ChefCatalogSelectionPage";
import { ChefPullEntryPage } from "./pages/chef/ChefPullEntryPage";
import { ChefPullStatusPage } from "./pages/chef/ChefPullStatusPage";
import { ChefPullReceiptPage } from "./pages/chef/ChefPullReceiptPage";
import { ChefDistributorEntryPage } from "./pages/chef/ChefDistributorEntryPage";
import { ChefDistributorDetailPage } from "./pages/chef/ChefDistributorDetailPage";
import { ChefRequestSentPage } from "./pages/chef/ChefRequestSentPage";
import { ChefShellLayout } from "./components/chef/ChefShellLayout";
import { ChefMenusPage } from "./pages/chef/ChefMenusPage";
import { ChefPairingsPage } from "./pages/chef/ChefPairingsPage";
import { ChefMenuDetailPage } from "./pages/chef/ChefMenuDetailPage";
import { ChefMenuStackPage } from "./pages/chef/ChefMenuStackPage";
import { ChefDistributorsPage } from "./pages/chef/ChefDistributorsPage";
import { CreateRestaurantPage } from "./pages/CreateRestaurantPage";
import { isDemoMode } from "./utils/demoMode";
import { rootRedirectTarget } from "./utils/rootRedirect";
import { RepWelcomePage } from "./pages/rep/RepWelcomePage";
import { RepInviteAcceptPage } from "./pages/RepInviteAcceptPage";
import { RepTriagePage } from "./pages/rep/RepTriagePage";
import { RepCustomersPage } from "./pages/rep/RepCustomersPage";
import { RepProfilePage } from "./pages/rep/RepProfilePage";
import { RepLayout } from "./components/rep/RepLayout";
import { TechLandingPage } from "./components/chef/TechLandingPage";
import { SecureTechPreviewPage } from "./pages/chef/SecureTechPreviewPage";
import { DistributorLanderPage } from "./pages/DistributorLanderPage";
// ── Brand suite ──────────────────────────────────────────────────────────────
import { BrandShellLayout } from "./components/brand/BrandShellLayout";
import { CCQuoteFlowShell } from "./components/distributor-admin/command-center/CCQuoteFlowShell";
import { BrandSignupPage } from "./pages/brand/BrandSignupPage";
import { RestaurantAdminHomePage } from "./pages/restaurantAdmin/RestaurantAdminHomePage";
import { RestaurantAdminSettingsPage } from "./pages/restaurantAdmin/RestaurantAdminSettingsPage";
import { BrandDashboardPage } from "./pages/brand/BrandDashboardPage";
import { BrandCatalogPage } from "./pages/brand/BrandCatalogPage";
import { BrandCapturePage } from "./pages/brand/BrandCapturePage";
import { BrandPackagesPage } from "./pages/brand/BrandPackagesPage";
import { BrandDistributorsPage } from "./pages/brand/BrandDistributorsPage";
import { BrandNotificationsPage } from "./pages/brand/BrandNotificationsPage";
import { BrandSettingsPage } from "./pages/brand/BrandSettingsPage";
import { BrandProfilePage } from "./pages/brand/BrandProfilePage";
import { BrandTeamPage } from "./pages/brand/BrandTeamPage";

const demo = isDemoMode();

// RootIndex — bare domain redirect.
// RootLayout already guards unauthenticated users (→ /auth), so by the time
// this component renders the user is always authenticated. Send them straight
// to /dashboard; role-routing lives inside DashboardRoleRouter.
function RootIndex() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  // Unauthenticated path: in normal mode RootLayout already redirects to /auth;
  // in DEMO mode /auth redirects back to "/", so sending demo guests to /auth here
  // creates an infinite /auth ↔ / loop — route them to the guest builder instead.
  return <Navigate to={rootRedirectTarget(demo, isAuthenticated)} replace />;
}

// /auth route. In demo we normally skip the auth page (streamlined guest flow → "/"),
// BUT a P0 capture — a guest sent here from "Looks good" (?intent=accept) or any
// ?redirect — must render signup so we can claim their quote and return them.
function AuthRoute() {
  const [sp] = useSearchParams();
  if (demo && !sp.get("intent") && !sp.get("redirect")) {
    return <Navigate to="/" replace />;
  }
  return <AuthPage />;
}

// P0: the old quote-triage view (`RepIncomingQuotePage` — "Search your
// catalog" links, "Items to Confirm" block) has been deleted entirely. Any
// remaining deep link / bookmark to /rep/quotes/:id now redirects into the
// canonical quote route (QuoteBuilderPage reads ?quoteId= and renders the
// quote work-product directly) at the same quote id.
// Constitution X: the quote is the destination, not the process screen -
// a rep opening a ready-quote link must land on the quote itself, not get
// bounced into the ingredient-matching step-through. QuoteBuilderPage still
// offers a back-arrow to /map-ingredients for anyone who wants to re-match.
function RepQuoteIdRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/quote-builder?quoteId=${id}`} replace />;
}

const userTabs = <AdminPageTabs tabs={USER_TABS} label="Users" />;
const retailTabs = <AdminPageTabs tabs={RETAIL_TABS} label="Retail" />;
const mepTabs = <AdminPageTabs tabs={MEP_TABS} label="MEPs" />;
const catalogRuleTabs = <AdminPageTabs tabs={CATALOG_RULE_TABS} label="Catalog rules" />;
const reviewTabs = <AdminPageTabs tabs={REVIEW_TABS} label="Review queue" />;
const drinkTabs = <AdminPageTabs tabs={DRINK_TABS} label="Drinks" />;
const producerTabs = <AdminPageTabs tabs={PRODUCER_TABS} label="Producers" />;

export const router = createBrowserRouter([
  {
    path: "/",
    Component: RootWrapper,
    errorElement: <ErrorPage />,
    children: [
      {
        path: "auth",
        element: <AuthRoute />,
      },
      // URGENT-3a: /login and /sign-in are common entry points typed by hand or
      // copied from memory. Redirect both to the canonical auth surface /auth.
      {
        path: "login",
        element: <Navigate to="/auth" replace />,
      },
      {
        path: "sign-in",
        element: <Navigate to="/auth" replace />,
      },
      // B-18: /distributors is a common bare URL visitors type — redirect to the
      // canonical distributor entry surface.
      {
        path: "distributors",
        element: <Navigate to="/chef/distributor/new" replace />,
      },
      {
        // PairMe group payment landing: PUBLIC. The person who pays a
        // restaurant group's Stripe link has no sign-in. Writer of the URL:
        // the backend's Pairme::GroupBilling success_url / cancel_url.
        path: "pairme/paid",
        Component: PairmeGroupPaidPage,
      },
      {
        // Brand signup — public, no JWT required.
        // Lives outside RootLayout so brand visitors arriving directly
        // are not bounced to /auth before they have an account.
        path: "brand/signup",
        Component: BrandSignupPage,
      },
      {
        // Brand suite — requires role: "brand" JWT.
        // BrandShellLayout enforces the brand guard (non-brand → redirect
        // to their own home). ALL brand-facing surfaces live here.
        // Doctrine: brands receive NO quotes; no rep/distributor chrome here.
        path: "brand",
        Component: BrandShellLayout,
        children: [
          { index: true,           Component: BrandDashboardPage },
          // B-128: /brand/dashboard was the handoff's URL label for the brand
          // home but was never registered as a route — redirects to canonical.
          { path: "dashboard",     element: <Navigate to="/brand" replace /> },
          { path: "catalog",       Component: BrandCatalogPage },
          { path: "capture",       Component: BrandCapturePage },
          { path: "packages",      Component: BrandPackagesPage },
          { path: "packages/:id",  Component: BrandPackagesPage },
          { path: "distributors",  Component: BrandDistributorsPage },
          { path: "notifications", Component: BrandNotificationsPage },
          { path: "settings",      Component: BrandSettingsPage },
          { path: "profile",       Component: BrandProfilePage },
          { path: "team",          Component: BrandTeamPage },
        ],
      },
      {
        // The restaurant admin's home: their PairMe link and QR code. Outside
        // RootLayout so no rep or chef chrome renders; the page guards itself
        // (signed out goes to /auth, any other role to /dashboard).
        path: "restaurant-admin",
        Component: RestaurantAdminHomePage,
      },
      {
        // Their settings: profile, restaurant details, the PairMe plan and
        // its invoices. Outside RootLayout like the home above.
        path: "restaurant-admin/:restaurantId/settings",
        Component: RestaurantAdminSettingsPage,
      },
      {
        path: "chef/signup",
        Component: ChefSignupPage,
      },
      {
        path: "chef/welcome",
        Component: ChefWelcomePage,
      },
      {
        // MEP sign-in (MEPs + Hotels step 2): the emailed one-time link
        // lands here. Outside RootLayout, no sign-in needed; the MEP JWT is
        // kept under its own key (services/mepApi), never quoteme_token.
        path: "mep/sign-in",
        Component: MepSignInPage,
      },
      {
        // MEP home: a placeholder showing who is signed in (step 3 adds the
        // account list). Guards itself with the MEP JWT.
        path: "mep",
        Component: MepHomePage,
      },
      {
        // Rep magic-link landing — MUST live outside RootLayout so reps
        // arriving via email with no JWT aren't bounced to /auth.
        // Exactly mirrors how chef/welcome is placed.
        path: "rep/welcome",
        Component: RepWelcomePage,
      },
      {
        // Rep invite-accept / set-password landing (LAUNCH-B1 FE-1).
        // MUST live outside RootLayout — reps arriving via email invite link
        // have no JWT and must not be bounced to /auth.
        // URL shape: /rep/invite?token=<64-hex-char-token>
        path: "rep/invite",
        Component: RepInviteAcceptPage,
      },
      {
        // SU-FE-3: Token-gated public catalog upload landing.
        // MUST live outside RootLayout — catalog person arrives via forwarded
        // link with no JWT and must not be bounced to /auth.
        // No QuoteMe account required to use this page.
        // URL shape: /c/:token  (7-day single-use token minted when chef asks)
        path: "c/:token",
        Component: TechLandingPage,
      },
      {
        // SU-FE-3 visual sign-off — TechLandingPage idle/sent/expired frames.
        // Remove once Moose signs off on all three states.
        path: "chef/_preview/secure-tech",
        Component: SecureTechPreviewPage,
      },
      {
        // F1 branded standing lander — public, no auth required.
        // MUST live outside RootLayout so unauthenticated visitors are not
        // bounced to /auth.
        // URL shape: /d/:slug  (e.g. /d/lipari, /d/sysco-test)
        // Slug today comes from useParams; host-based resolution seam is in
        // resolveSlug() inside DistributorLanderPage.tsx.
        path: "d/:slug",
        Component: DistributorLanderPage,
      },
      {
        path: "chef",
        Component: ChefEntryPage,
      },
      {
        // Retired route — redirects to the canonical new-distributor entry surface.
        // ChefEntryPage.tsx is kept (its drag-zone pattern is reused in pull entry).
        // Chef v4 Doctrine Day will restructure /chef/distributor/new further.
        path: "chef/entry",
        element: <Navigate to="/chef/distributor/new" replace />,
      },
      {
        path: "chef/status/:id",
        Component: ChefStatusPage,
      },
      {
        // TEMPORARY — D6 QuoteStateDocument visual sign-off (Item 3).
        // Remove once wired into ChefQuoteReceiptPage (Item 4, gated on C3).
        path: "chef/_preview/quote-states",
        Component: QuoteStateDocumentPreviewPage,
      },
      {
        // SU-FE-2 visual sign-off — RepCatalogEmail mobile + desktop frames.
        // Remove once the BE wires up the rep-email trigger (or when Moose signs off).
        path: "chef/_preview/rep-email",
        Component: RepCatalogEmailPreviewPage,
      },
      {
        // SU-FE-5 visual sign-off — ChefCatalogEmail mobile + desktop frames.
        // Remove once the BE wires up the chef catalog-live email trigger.
        path: "chef/_preview/chef-catalog-email",
        Component: ChefCatalogEmailPreviewPage,
      },
      {
        path: "chef/pull/status/:id",
        Component: ChefPullStatusPage,
      },
      {
        path: "chef/pull/receipt/:id",
        Component: ChefPullReceiptPage,
      },
      {
        path: "reset-password",
        element: demo ? <Navigate to="/" replace /> : <ResetPasswordPage />,
      },
      {
        path: "quotes/:id/preview",
        Component: QuotePreviewPage,
      },
      {
        path: "qm-admin",
        Component: QMAdminLayout,
        children: [
          { index: true, Component: QMAdminDashboard },
          // Stores, restaurants, and hotels on one map (Moose 12-26, filters 12-29).
          { path: "map", Component: QMAdminMap },
          // One Users page: New, Chef and No distributor are its filters (Moose 12-21).
          { path: "users", element: <QMAdminUsers tabs={userTabs} /> },
          { path: "users/new", element: <QMAdminSignups tabs={userTabs} /> },
          { path: "users/chefs", element: <QMAdminChefs tabs={userTabs} /> },
          { path: "users/no-distributor", element: <QMAdminUnassociatedReps tabs={userTabs} /> },
          { path: "users/:id", Component: QMAdminUserDetailPage },
          { path: "distributors", Component: QMAdminDistributors },
          { path: "distributors/:id", Component: QMAdminDistributorDetailPage },
          { path: "restaurants", Component: QMAdminRestaurants },
          { path: "restaurants/:id", Component: QMAdminRestaurantDetailPage },
          { path: "restaurants/:id/crawl-truth", Component: QMAdminRestaurantCrawlTruth },
          { path: "restaurant-groups", Component: QMAdminRestaurantGroups },
          { path: "hotels", Component: QMAdminHotels },
          { path: "feedback", Component: QMAdminFeedback },
          { path: "meps", element: <QMAdminMeps tabs={mepTabs} /> },
          // An MEP's LinkedIn people, and every MEP's starred intros (part B).
          { path: "meps/:id/people", Component: QMAdminMepPeople },
          { path: "meps/intros", element: <QMAdminMepIntroQueue tabs={mepTabs} /> },
          { path: "hotels/:id", Component: QMAdminHotelDetailPage },
          // Retail locations: a store is a restaurant row marked retail (QuoteMe #902).
          { path: "retail-locations", element: <QMAdminRetailLocations tabs={retailTabs} footer={<StoreCorpusCard />} /> },
          // Every store and target on a map, with filters (S2, read only).
          { path: "retail-locations/map", element: <QMAdminRetailMap tabs={retailTabs} /> },
          { path: "retail-locations/:id", Component: QMAdminRetailLocationDetailPage },
          // Blank sticker codes, made in batches for the printer (QuoteMe #934).
          { path: "retail-locations/sticker-codes", element: <QMAdminStickerCodes tabs={retailTabs} /> },
          { path: "restaurant-loads", Component: QMAdminRestaurantLoads },
          // Any wine or liquor, and everywhere that carries it (Moose 12-21).
          { path: "find-a-product", Component: QMAdminFindProduct },
          // A diner's photos of a bottle list, waiting for the team (Moose 11-12).
          { path: "review-queue", element: <QMAdminKnowledgeGapFiller tabs={reviewTabs} /> },
          { path: "review-queue/wine-and-liquor", element: <QMAdminWineMatches tabs={reviewTabs} /> },
          { path: "review-queue/bottle-photos", element: <QMAdminBottleListPhotos tabs={reviewTabs} /> },
          { path: "review-queue/asked-for", element: <QMAdminWineAsks tabs={reviewTabs} /> },
          { path: "restaurant-loads/:id", Component: QMAdminRestaurantLoadDetail },
          // The old Matching page's tabs, each at its own address (Moose 12-21).
          { path: "food", Component: FoodPage },
          { path: "tasting-profiles", Component: TastingProfilesPage },
          { path: "kinds", Component: KindsPage },
          { path: "test-a-search", Component: TestASearchPage },
          { path: "catalog-rules/word-lists", Component: WordListsPage },
          { path: "catalog-rules/catalogs", Component: CatalogsPage },
          { path: "quoting/rules", Component: QuotingRulesPage },
          { path: "quoting/synonyms", Component: QuotingSynonymsPage },
          { path: "quoting/training", Component: QuotingTrainingPage },
          { path: "quoting/concepts", Component: QuotingConceptsPage },
          { path: "quoting/change-log", Component: QuotingChangeLogPage },
          { path: "quoting/diagnose", Component: QuotingDiagnosePage },
          // Every old address goes to its new home, query kept.
          { path: "matching-engine", Component: MatchingMoved },
          ...Object.entries(ADMIN_MOVED).map(([path, to]) => ({ path, element: <AdminMoved to={to} /> })),
          { path: "producers", element: <QMAdminWineProducers tabs={producerTabs} /> },
          { path: "producers/duplicates", element: <QMAdminProducerDuplicates tabs={producerTabs} /> },
          { path: "brands", Component: BrandsMoved },
          { path: "brands/:id", Component: QMAdminBrandDetail },
          { path: "catalog-rules", element: <QMAdminBrandRules tabs={catalogRuleTabs} /> },
          { path: "catalog-rules/distributor-exclusions", element: <QMAdminDistributorExclusions tabs={catalogRuleTabs} /> },
          { path: "cluster-labels", Component: QMAdminClusterLabels },
          { path: "needs-your-pick", Component: QMAdminGapFillerNeedsPick },
          { path: "memory-learnings", Component: QMAdminOperationalMemoryLearnings },
          { path: "status-board", Component: QMAdminProductPipeline },
          // Beverages section (Moose, 2026-10-27): the beverage corpus and its
          // wine match review queue. QM admins only, like every route here.
          { path: "beverages", element: <Navigate to="/qm-admin/beverages/wines" replace /> },
          { path: "beverages/wines", element: <QMAdminBeverages tabs={drinkTabs} /> },
          { path: "beverages/wines/:id", Component: QMAdminBeverageDetail },
          // Data summary (Moose, 2026-10-30): market counts, wines + coverage.
          { path: "beverages/data-summary", element: <QMAdminDataSummary tabs={drinkTabs} /> },
          // P0 route/shell guard item 2: catch-all so a bad /qm-admin/* URL
          // renders a 404 INSIDE the admin shell instead of bubbling to the
          // root errorElement (whose recovery used to hard-route to
          // /dashboard and mount the rep shell with cached quote history).
          // Deterministic trigger fix for the wrong-shell class, NOT its
          // root cause.
          { path: "*", Component: QMAdminNotFound },
        ],
      },
      {
        Component: RootLayout,
        children: [
          { index: true, Component: RootIndex },
          // ── Chef shell layout — persistent tab chrome across chef sub-routes ──
          // ChefShellLayout derives activeTab from useLocation() so sidebar/bar
          // highlight stays in sync with direct URL navigation.
          {
            Component: ChefShellLayout,
            children: [
              ...(demo ? [] : [
                { path: "dashboard", Component: DashboardRoleRouter },
                { path: "chef/quotes", Component: ChefQuotesPage },
                { path: "chef/menus", Component: ChefMenusPage },
              ]),
              { path: "chef/quotes/:id", Component: ChefQuoteReceiptPage },
              { path: "chef/order-guide/:id", Component: ChefOrderGuidePage },
              { path: "chef/menus/:id", Component: ChefMenuDetailPage },
              // PairMe: what this restaurant's tables were shown, with the
              // ticket or table number and what the house adds.
              { path: "chef/pairings", Component: ChefPairingsPage },
              // STACK-FE-1: compare-spread table. Static segment 'stack' takes
              // precedence over future dynamic sibling if one is added.
              { path: "chef/menus/:menuId/stack", Component: ChefMenuStackPage },
              // PR-3: free My Stack manage view (pin/unpin distributors).
              // Distinct from the per-menu compare-spread above.
              // B-124: /chef/stack now redirects to /chef/distributors (canonical).
              { path: "chef/stack", element: <Navigate to="/chef/distributors" replace /> },
              // B-124: consolidated distributors view (Stack top + collapsible list).
              { path: "chef/distributors", Component: ChefDistributorsPage },
              { path: "chef/catalog", Component: ChefCatalogSelectionPage },
              { path: "chef/distributor/new", Component: ChefDistributorEntryPage },
              // B3b: distributor detail. 'new' (static) takes precedence over
              // ':id' (dynamic) in react-router — no collision.
              { path: "chef/distributor/:id", Component: ChefDistributorDetailPage },
              // Confirmation page: BE redirects here after "Request from a rep" succeeds.
              { path: "chef/distributor/:id/sent", Component: ChefRequestSentPage },
              // Pull-entry mounted inside the shell so it gets sidebar/tab chrome.
              { path: "chef/pull/entry", Component: ChefPullEntryPage },
            ],
          },
          ...(demo ? [] : [
            { path: "customers", Component: CustomersPage },
            { path: "vendors", Component: VendorsPage },
            { path: "vendors/:id", Component: VendorDetailPage },
            { path: "locations", Component: LocationPage },
            { path: "quotes", Component: QuotesRoleRouter },
            // BUG#1: a bare /quotes/:id deep link (no /rep, /chef prefix) had no
            // matching route and 404'd. Redirect it into the canonical build flow
            // via the same RepQuoteIdRedirect used by /rep/quotes/:id, so any
            // lingering bookmark or hand-typed link lands on the quote, never a
            // dead end.
            { path: "quotes/:id", Component: RepQuoteIdRedirect },
            { path: "settings", Component: SettingsPage },
            { path: "settings/billing", Component: SettingsPage },
            // ── Rep suite routes (auth-guarded via RootLayout) ──────────────
            // /rep/welcome is placed OUTSIDE RootLayout (pre-auth, magic link).
            //
            // RepLayout is a persistent shell that holds sidebar useState — it
            // never unmounts across /rep/* transitions, so sidebar mode (open /
            // collapsed / hidden) survives navigation. Pages render bare content
            // bodies; RepLayout supplies sidebar + main chrome via <Outlet />.
            //
            // Route hierarchy:
            //   /rep/quotes              → redirects to /rep/quotes/inbound (index)
            //   /rep/quotes/inbound      → RepTriagePage (was /rep/triage)
            //   /rep/quotes/history      → QuotesPage (was /rep/quotes)
            //   /rep/quotes/:id          → P0: old triage view (RepIncomingQuotePage)
            //                              DELETED; redirects to /quote-builder?quoteId=:id
            //                              (see RepQuoteIdRedirect) for any lingering deep link.
            //
            // Legacy redirect: /rep/triage → /rep/quotes/inbound
            {
              path: "rep/triage",
              element: <Navigate to="/rep/quotes/inbound" replace />,
            },
            // B-146: /rep/settings is a common direct-type URL; real settings route is /settings
            {
              path: "rep/settings",
              element: <Navigate to="/settings" replace />,
            },
            {
              path: "rep",
              Component: RepLayout,
              children: [
                {
                  path: "quotes",
                  children: [
                    { index: true, element: <Navigate to="/rep/quotes/inbound" replace /> },
                    { path: "inbound", Component: RepTriagePage },
                    { path: "history", Component: QuotesPage },
                    // Detail route must be nested here so /rep/quotes/:id still resolves.
                    // The :id segment won't collide with "inbound"/"history" because
                    // react-router matches static segments before dynamic ones.
                    // P0: old triage view deleted — redirect to the canonical flow.
                    { path: ":id", Component: RepQuoteIdRedirect },
                  ],
                },
                // Card 11 (Desi Lock D-2): customer list shell — list only,
                // no Add Customer form (Moose's track).
                { path: "customers", Component: RepCustomersPage },
                { path: "profile", Component: RepProfilePage },
              ],
            },
          ]),
          { path: "upgrade", Component: PaywallPage },
          // ── Quote-build flow — persistent, role-owned sidebar on every step ──
          // CCQuoteFlowShell role-branches to each role's OWN existing shell:
          // RepLayout for rep, CCLayout for distributor_admin. Both roles get NO
          // chrome from RootLayout (see RootLayout.tsx's AppSidebar condition),
          // so without this the quote flow (incl. /map-ingredients) rendered with
          // no sidebar at all for them — see CCQuoteFlowShell.tsx for the fix
          // history. Every other role is unchanged: chrome comes from RootLayout's
          // own role-aware chrome (ChefTopbar for chef/group_admin/buyer, AppSidebar
          // for quoteme_admin), not from a second shell layer here.
          {
            Component: CCQuoteFlowShell,
            children: [
              { path: "start-new-quote", Component: StartNewQuotePage },
              { path: "map-ingredients", Component: MapIngredientsPage },
              { path: "quote-builder",   Component: QuoteBuilderPage },
              { path: "export-finalize", Component: ExportFinalizePage },
            ],
          },
          // "review" (QuoteReviewPage) deleted: nothing in this app or in any
          // backend email/SMS ever navigated to it, and it crashed on arrival.
          // Its Distributor summary card did `value: (quote as any).distributor`
          // and rendered `{card.value}`, but the serializer ships distributor as
          // an object ({ id, name, logo_url, currency }), so React threw
          // "Objects are not valid as a React child". The `as any` cast is what
          // hid it from the typechecker. The live send/review path is
          // ExportFinalizePage.
          { path: "onboarding/confirm", Component: OnboardingConfirmPage },
          { path: "catalog/confirmation", Component: CatalogConfirmationPage },
          // ── Command Center (B2-CC) — nested layout + routes ──────────────
          // CCLayout is the persistent shell (sidebar + sticky CCSearchBar).
          // The old DistributorCommandCenterPage (v0 RepActivitySection table)
          // is superseded by this nested route tree. The import is retained to
          // avoid breaking any existing deep link until traffic confirms zero
          // usage; it is not rendered by any active route.
          {
            path: "distributor-admin/command-center",
            Component: CCLayout,
            children: [
              { index: true,             Component: CCTodayPage },
              { path: "quotes",          Component: CCQuotesPage },
              { path: "quotes/:quoteId", Component: CCQuoteDetailPage },
              { path: "assign",          Component: CCAssignPage },
              { path: "search",          Component: CCSearchPage },
              { path: "team",            element: <CCSoonPage title="Team view lands shortly." /> },
              { path: "inbound",         Component: CCInboundPage },
              // B-147: /command-center/assignments is a common guess; real path is /assign
              { path: "assignments", element: <Navigate to="/distributor-admin/command-center/assign" replace /> },
              // B-148: /command-center/activity is a common guess; real path is /quotes
              { path: "activity", element: <Navigate to="/distributor-admin/command-center/quotes" replace /> },
            ],
          },
          // ── Distributor-admin satellite pages inside the CC shell ─────────
          // These routes share the same absolute URLs but render INSIDE CCLayout
          // so the ManagerSidebar persists (stat cards on CCTodayPage navigate here).
          // A pathless layout route wraps them: React Router v6 renders the
          // Component for layout-only ancestors without consuming a path segment,
          // so children keep their full absolute paths.
          {
            Component: CCLayout,
            children: [
              { path: "distributor-admin/catalog", Component: CatalogManagePage },
              { path: "distributor-admin/invite", Component: RepInvitePage },
              { path: "distributor-admin/reps", Component: DistributorRepsPage },
              { path: "distributor-admin/onboarding-docs", Component: OnboardingDocsPage },
              { path: "distributor-admin/restaurants/new", Component: CreateRestaurantPage },
            ],
          },
          { path: "distributor-admin", element: <Navigate to="/distributor-admin/command-center" replace /> },
          // URGENT-1a: /distributor-admin/settings is a common guess typed by
          // distributor_admin users. The real settings route is /settings (in the
          // RootLayout block above). Redirect so the URL works as expected.
          { path: "distributor-admin/settings", element: <Navigate to="/settings" replace /> },
          { path: "liquor", Component: StartNewQuotePage },
          { path: "liquor/*", Component: StartNewQuotePage },
        ],
      },
    ],
  },
]);
