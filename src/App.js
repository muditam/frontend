import React from "react";
import "./global.css";
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from "react-router-dom";
import BulkDataUpload from "./components/BulkDataUpload";
import AddEmployee from "./pages/AddEmployee";
import LeadTable from "./pages/master/MasterLeads";
import RetentionTable from "./pages/master/MasterRetention";
import NewOrders from "./pages/master/MasterNewOrders";
import RetentionOrders from "./pages/master/MasterRetentionOrders";
import DuplicateNumbers from "./pages/master/DuplicateNumbers";
import SalesMyLeads from "./pages/sales/SalesMyLeads";
import AcquisitionTicketingLeads from "./pages/AcquisitionTicketingLeads";
import SalesMySales from "./pages/sales/SalesMySales";
import RetentionLeads from "./pages/retention/RetentionLeads";
import HealthExpert from "./pages/retention/HealthExpert";
import HealthExpertLeads from "./pages/retention/HealthExpertLeads";
import RetentionSales from "./pages/retention/RetentionSales";
import RetentionOverviewCombined from "./pages/retention/RetentionOverviewCombined";
import RetentionOverviewCategoryDetails from "./pages/retention/RetentionOverviewCategoryDetails";
import ShipwayOrders from "./pages/Home";
import Login from "./pages/Login";
import NavbarWithSearch from "./components/TopBars/NavBarwithSearch";
import SalesDashboard from "./components/Dashboards/SalesDashboard";
import OrdersTable from "./ShopifyOrders/AllShopifyOrders";
import OnlineOrders from "./ShopifyOrders/OnlineOrders";
import LmsOrdersPage from "./ShopifyOrders/LmsOrdersPage";
import LmsNdrPage from "./ShopifyOrders/LmsNdrPage";
import LmsRtoManagementPage from "./ShopifyOrders/LmsRtoManagementPage";
import RepunchOrdersPage from "./ShopifyOrders/RepunchOrdersPage";
import FutureOrdersPage from "./ShopifyOrders/FutureOrdersPage";
import LeadDetail from "./components/LeadRequests/LeadDetails";
import RetentionData from "./pages/filtered/Retention";
import AcquisitionLost from "./Lostdata/AcquisitionLost";
import RetentionLost from "./Lostdata/RetentionLost";
import PrivateRoute from "./components/PrivateRoute";
import PermissionRoute from "./components/PermissionRoute";
import RefundDashboardPage from "./pages/RefundDashboardPage";
import LeadManagement from './LeadConsultation/LeadManagement';
import EscalationsWorkspace from './components/EscalationsWorkspace';
import TeamPage from "./components/TeamPage";
import GrowthTracker from "./components/GrowthTracker";
import Leaderboard from "./components/Leaderboard";
import BloomLeaderboard from "./components/BloomLeaderboard";
import DeliveredSalesRecord from "./components/DeliveredSalesRecord";
import DeliveredHistory from "./components/TopBars/DeliveredHistory";
import ShipmentDetails from "./pages/filtered/ShipmentDetails";
import OrderSummeryForOperations from "./components/Operation/OrderSummeryForOperations";
import ReturnOrders from "./components/Operation/ReturnOrders";
import AbandonedCheckouts from "./components/AbandonedCheckouts";
import UndeliveredOrders from "./components/Operation/UndeliveredOrders";
import CallingCenterAgentConsole from "./calling/CallingCenterAgentConsole";
import CallingCenterManagerDashboard from "./calling/CallingCenterManagerDashboard";
import ReturnDeliveredOrders from "./components/ReturnDeliveredOrders";
import DietTemplateAdmin from "./components/DietTemplateAdmin";
import AllProducts from "./components/all-products";
import OrderConfirmations from "./components/OrderConfirmations";
import LeadExpertMigration from "./components/LeadExpertMigration";
import AssetManager from "./components/AssetManager";
import OrderConfirmAnalytics from "./components/OrderConfirmAnalytics";
import AssetsManagerRole from "./components/AddAsset";
import AssetAllotment from "./components/AssetAllotment";
import MyAssets from "./components/MyAssets";
import TaskBoard from "./components/Dashboards/TaskBoard";
import MyReporting from "./components/Dashboards/MyReporting";
import SwitchDashboard from "./components/Finance/SwitchDashboard";
import ConfirmedOrder from "./components/OrderConf/ConfirmedOrder";
import GlobalShopifyOrders from "./International/Shopify/GlobalShopifyOrders";
import GlobalAbandonedCarts from "./International/Shopify/GlobalAbandonedCarts";
import GlobalRetentionLeads from "./International/InternationlLeads/GlobalRetentionLeads";
import GlobalRetentionSales from "./International/InternationlLeads/GlobalRetentionSales";
import UnassignedDeliveredOrders from "./components/UnassignedDeliveredOrders";
import SuperAdminAnalytics from "./pages/SuperAdminAnalytics";
import AbandonedAnalyticsPage from "./pages/AbandonedAnalytics";
import IncentiveCreation from "./components/TopBars/IncentiveCreation";
import WhatsAppUI from "./whatsaap/WhatsAppUI"
import TemplatePanel from "./whatsaap/TemplatesPanel"
import WhatsAppNotification from "./whatsaap/WhatsAppNotification";
import ManagerRoute from "./components/ManagerRoute";
import Cutpage from './Marketing/Cutpage';
import Postpage from './Marketing/Postpage';
import Editpage from './Marketing/Editpage';
import Scriptpage from './Marketing/Scriptpage';
import ShootPage from "./Marketing/Shootpage";
import OtherVideoIdeationPage from "./Marketing/othervideo/OtherVideoIdeationPage";
import OtherVideoShootPage from "./Marketing/othervideo/OtherVideoShootPage";
import OtherVideoCutPage from "./Marketing/othervideo/OtherVideoCutPage";
import OtherVideoEditPage from "./Marketing/othervideo/OtherVideoEditPage";
import OtherVideoPostPage from "./Marketing/othervideo/OtherVideoPostPage";
import StaticCarouselIdeationPage from "./Marketing/staticCarousel/StaticCarouselIdeationPage";
import StaticCarouselShootPage from "./Marketing/staticCarousel/StaticCarouselShootPage";
import StaticCarouselCutPage from "./Marketing/staticCarousel/StaticCarouselCutPage";
import StaticCarouselEditPage from "./Marketing/staticCarousel/StaticCarouselEditPage";
import StaticCarouselPostPage from "./Marketing/staticCarousel/StaticCarouselPostPage";
import AdsIdeationPage from "./Marketing/ads/AdsIdeationPage";
import AdsShootPage from "./Marketing/ads/AdsShootPage";
import AdsCutPage from "./Marketing/ads/AdsCutPage";
import AdsEditPage from "./Marketing/ads/AdsEditPage";
import AdsPostPage from "./Marketing/ads/AdsPostPage";
import UnicommerceOrdersPage from "./components/UnicommerceOrdersPage";
import IncentivesPage from "./pages/IncentivesPage";
import SOPMasterPage from "./pages/SOPMasterPage";
import RewardsAdminPage from "./pages/RewardsAdminPage";
import KnowledgeBaseManager from "./pages/KnowledgeBaseManager";
import OrganisationTree from "./pages/OrganisationTree";
import RedcliffeBookingPage from "./pages/RedcliffeBookingPage";
import RedcliffeDashboardPage from "./pages/RedcliffeDashboardPage";
import RedcliffePriceDashboard from "./pages/RedcliffePriceDashboard";
import RedcliffeTeamBookingsPage from "./pages/RedcliffeTeamBookingsPage";
import DietOnboarding from "./pages/diet/DietOnboarding";
import SmartDietPlanView from "./pages/diet/SmartDietPlanView";
import DietDashboard from "./pages/diet/DietDashboard";
import DietPlanEditor from "./pages/diet/DietPlanEditor";
import DataConvertor from "./pages/DataConvertor";
import AccessDenied from "./pages/AccessDenied";
import AiReportExtractorPage from "./pages/aiExtractor/AiReportExtractorPage";
import OrderLinkCheckout from "./pages/OrderLinkCheckout";
import DieticianProfileManager from "./pages/DieticianProfileManager";
import PaymentLinkPage from "./pages/PaymentLinkPage";
import OrderLinksPage from "./pages/retention/OrderLinksPage";
import ApiDocumentationPage from "./pages/ApiDocumentationPage";
import { readAgentReturnsUser } from "./utils/agentReturnsState";

function DieticianProfileAccessRoute({ children }) {
  const storedUser = sessionStorage.getItem("user");
  const user = storedUser ? JSON.parse(storedUser) : null;
  const role = String(user?.role || "").trim().toLowerCase().replace(/[\s_-]+/g, " ");
  const isDietician = role.includes("dietician") || role.includes("dietitian") || role.includes("sales") || role.includes("retention") || role === "team leader";
  const isManager = ["manager", "super admin", "admin", "developer"].includes(role);
  const hasProfilePermission = Boolean(user?.permissions?.menubar?.dieticianProfiles);
  return isDietician || isManager || hasProfilePermission ? children : <Navigate to="/403" replace />;
}

function AppLayout() {
  const location = useLocation();
  const isDietPublicRoute = location.pathname === "/diet-onboarding" || location.pathname === "/smart-diet-plan"
  const isOrderLinkRoute = location.pathname.startsWith("/order-link/");
  const isWhatsAppChatRoute = location.pathname === "/whatsaap/chat";
  const isOnlineOrdersRoute = location.pathname === "/online-orders";

  if (location.pathname.toLowerCase() === "/agent-return" && !readAgentReturnsUser()) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div>
      {!isDietPublicRoute && !isOrderLinkRoute && <NavbarWithSearch />}
      {!isDietPublicRoute && !isOrderLinkRoute && !isWhatsAppChatRoute && !isOnlineOrdersRoute && <WhatsAppNotification />}

        <Routes>
          <Route
            path="/link-payments"
            element={
              <PrivateRoute>
                <PaymentLinkPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/shipment-details"
            element={
              <PrivateRoute>
                <ShipmentDetails />
              </PrivateRoute>
            }
          />
          <Route path="/login" element={<Login />} />
          <Route
            path="/api-documentation"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="apiDocumentation">
                  <ApiDocumentationPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route path="/order-link/:token" element={<OrderLinkCheckout />} />
          <Route
            path="/403"
            element={
              <PrivateRoute>
                <AccessDenied />
              </PrivateRoute>
            }
          />
          <Route
            path="/pages/Home"
            element={
              <PrivateRoute>
                <ShipwayOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/calling-center"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="callingCenterAgent">
                  <CallingCenterAgentConsole />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/calling-center/manager"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="callingCenterManager">
                  <ManagerRoute>
                    <CallingCenterManagerDashboard />
                  </ManagerRoute>
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/unicommerce"
            element={<UnicommerceOrdersPage />}
          />
          <Route
            path="/knowledge-base"
            element={
              <PrivateRoute>
                <KnowledgeBaseManager />
              </PrivateRoute>
            }
          />

          <Route
            path="/admin/dieticians"
            element={
              <PrivateRoute>
                <DieticianProfileAccessRoute>
                  <DieticianProfileManager />
                </DieticianProfileAccessRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/organisation-tree"
            element={
              <PrivateRoute>
                <ManagerRoute>
                  <OrganisationTree />
                </ManagerRoute>
              </PrivateRoute>
            }
          />

          <Route
            path="/"
            element={
              <PrivateRoute>
                <SalesDashboard />
              </PrivateRoute>
            }
          />

          <Route
            path="/lead/:id"
            element={
              <PrivateRoute>
                <LeadDetail />
              </PrivateRoute>
            }
          />
          <Route
            path="/leadmanagement"
            element={
              <PrivateRoute>
                <LeadManagement />
              </PrivateRoute>
            }
          />
          <Route
            path="/redcliffe-booking"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="redcliffeBooking">
                  <RedcliffeBookingPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/redcliffe-dashboard"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="redcliffeDashboard">
                  <RedcliffeDashboardPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/redcliffe-team-bookings"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="redcliffeTeamBookings">
                  <RedcliffeTeamBookingsPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/redcliffe-prices"
            element={
              <PrivateRoute> 
                  <RedcliffePriceDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/bulk-data-upload"
            element={
              <PrivateRoute>
                <BulkDataUpload />
              </PrivateRoute>
            }
          />
          <Route
            path="/data-convertor"
            element={
              <PrivateRoute>
                <DataConvertor />
              </PrivateRoute>
            }
          />
          <Route
            path="/all-shopify-orders"
            element={
              <PrivateRoute>
                <OrdersTable />
              </PrivateRoute>
            }
          />
          <Route
            path="/online-orders"
            element={
              <PrivateRoute>
                <OnlineOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/orders"
            element={
              <PrivateRoute>
                <LmsOrdersPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/ndr"
            element={
              <PrivateRoute>
                <LmsNdrPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/repunch-order"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="opsRtoManagement">
                  <RepunchOrdersPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/rto-management"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="opsRtoManagement">
                  <LmsRtoManagementPage />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/add-employee"
            element={
              <PrivateRoute>
                <ManagerRoute>
                  <AddEmployee />
                </ManagerRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/master/leads"
            element={
              <PrivateRoute>
                <LeadTable />
              </PrivateRoute>
            }
          />
          <Route
            path="/master/retention"
            element={
              <PrivateRoute>
                <RetentionTable />
              </PrivateRoute>
            }
          />
          <Route
            path="/master/new-orders"
            element={
              <PrivateRoute>
                <NewOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/master/retention-orders"
            element={
              <PrivateRoute>
                <RetentionOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/master/Duplicates"
            element={
              <PrivateRoute>
                <DuplicateNumbers />
              </PrivateRoute>
            }
          />
          <Route
            path="/sales/my-leads"
            element={
              <PrivateRoute>
                <SalesMyLeads />
              </PrivateRoute>
            }
          />
          <Route
            path="/acquisition/ticketing-leads"
            element={<PrivateRoute><AcquisitionTicketingLeads /></PrivateRoute>}
          />
          <Route
            path="/sales/my-sales"
            element={
              <PrivateRoute>
                <SalesMySales />
              </PrivateRoute>
            }
          />
          <Route
            path="/retention/leads"
            element={
              <PrivateRoute>
                <RetentionLeads />
              </PrivateRoute>
            }
          />
          <Route path="/health-expert" element={<PrivateRoute><PermissionRoute permissionKey="healthExpert"><HealthExpert /></PermissionRoute></PrivateRoute>} />
          <Route path="/refunds" element={<PrivateRoute><PermissionRoute permissionKey="refundDashboard"><RefundDashboardPage /></PermissionRoute></PrivateRoute>} />
          <Route path="/health-expert-leads" element={<PrivateRoute><PermissionRoute permissionKey="healthExpertLeads"><HealthExpertLeads /></PermissionRoute></PrivateRoute>} />
          <Route
            path="/retention/sales"
            element={
              <PrivateRoute>
                <RetentionSales />
              </PrivateRoute>
            }
          />
          <Route
            path="/retention/inactive-sales"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="inactiveSalesSheet">
                  <RetentionSales inactiveAgentsOnly />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/retention/order-links"
            element={
              <PrivateRoute>
                <OrderLinksPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/retention/overview-combined"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="retentionOverviewCombined">
                  <RetentionOverviewCombined />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/retention/overview-combined/details/:category"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="retentionOverviewCombined">
                  <RetentionOverviewCategoryDetails />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/retention/:filterType"
            element={
              <PrivateRoute>
                <RetentionData />
              </PrivateRoute>
            }
          />

          <Route
            path="/lost/acquisition"
            element={
              <PrivateRoute>
                <AcquisitionLost />
              </PrivateRoute>
            }
          />
          <Route
            path="/escalations"
            element={
              <PrivateRoute>
                <EscalationsWorkspace />
              </PrivateRoute>
            }
          />
          <Route
            path="/lost/retention"
            element={
              <PrivateRoute>
                <RetentionLost />
              </PrivateRoute>
            }
          />
          <Route
            path="/team"
            element={
              <PrivateRoute>
                <TeamPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/my-growth-plan"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="myGrowthPlan">
                  <GrowthTracker />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/leaderboard"
            element={
              <PrivateRoute>
                <Leaderboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/bloom-leaderboard"
            element={
              <PrivateRoute>
                <BloomLeaderboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/delivered-sales-record"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="deliveredSalesRecord">
                  <DeliveredSalesRecord />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/aband"
            element={
              <PrivateRoute>
                <AbandonedCheckouts />
              </PrivateRoute>
            }
          />
          <Route
            path="/delivered-history"
            element={
              <PrivateRoute>
                <PermissionRoute permissionKey="deliveredSalesRecord">
                  <DeliveredHistory />
                </PermissionRoute>
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/undelivered-orders"
            element={
              <PrivateRoute>
                <OrderSummeryForOperations />
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/rto-delivered"
            element={
              <PrivateRoute>
                <ReturnOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/Agent-return"
            element={
              <PrivateRoute>
                <ReturnDeliveredOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/all-products"
            element={
              <PrivateRoute>
                <AllProducts />
              </PrivateRoute>
            }
          />
          <Route
            path="/diet-template"
            element={
              <PrivateRoute>
                <DietTemplateAdmin />
              </PrivateRoute>
            }
          />
          <Route
            path="/order-confirmations"
            element={
              <PrivateRoute>
                <OrderConfirmations />
              </PrivateRoute>
            }
          />
          <Route
            path="/future-orders"
            element={
              <PrivateRoute>
                <FutureOrdersPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/operations/undelivered"
            element={
              <PrivateRoute>
                <UndeliveredOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/lead-migration"
            element={
              <PrivateRoute>
                <LeadExpertMigration />
              </PrivateRoute>
            }
          />
          <Route
            path="/order-confirmations/analytics"
            element={
              <PrivateRoute>
                <OrderConfirmAnalytics />
              </PrivateRoute>
            }
          />
          <Route
            path="/global-shopify-orders"
            element={
              <PrivateRoute>
                <GlobalShopifyOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/global-aband"
            element={
              <PrivateRoute>
                <GlobalAbandonedCarts />
              </PrivateRoute>
            }
          />
          <Route
            path="/global-retention-leads"
            element={
              <PrivateRoute>
                <GlobalRetentionLeads />
              </PrivateRoute>
            }
          />
          <Route
            path="/global-retention-sales"
            element={
              <PrivateRoute>
                <GlobalRetentionSales />
              </PrivateRoute>
            }
          />
          <Route
            path="/unassigned-delivered-orders"
            element={
              <PrivateRoute>
                <UnassignedDeliveredOrders />
              </PrivateRoute>
            }
          />
          <Route
            path="/switch-dashboard"
            element={
              <PrivateRoute>
                <SwitchDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/only-order-confirmation"
            element={
              <PrivateRoute>
                <ConfirmedOrder />
              </PrivateRoute>
            }
          />
          <Route
            path="/task-board"
            element={
              <PrivateRoute>
                <TaskBoard />
              </PrivateRoute>
            }
          />
          <Route
            path="/my-reporting"
            element={
              <PrivateRoute>
                <MyReporting />
              </PrivateRoute>
            }
          />
          <Route
            path="/assets"
            element={
              <PrivateRoute>
                <AssetManager />
              </PrivateRoute>
            }
          />
          <Route
            path="/add-new-asset"
            element={
              <PrivateRoute>
                <AssetsManagerRole />
              </PrivateRoute>
            }
          />
          <Route
            path="/incentive-creation"
            element={
              <PrivateRoute>
                <IncentiveCreation />
              </PrivateRoute>
            }
          />
          <Route
            path="/template/chat"
            element={
              <PrivateRoute>
                <TemplatePanel />
              </PrivateRoute>
            }
          />
          <Route
            path="/my-assets"
            element={
              <PrivateRoute>
                <MyAssets />
              </PrivateRoute>
            }
          />
          <Route
            path="/marketing/cut"
            element={
              <PrivateRoute>
                <Cutpage />
              </PrivateRoute>
            }
          />
          <Route
            path="/marketing/post"
            element={
              <PrivateRoute>
                <Postpage />
              </PrivateRoute>
            }
          />
          <Route
            path="/marketing/edit"
            element={
              <PrivateRoute>
                <Editpage />
              </PrivateRoute>
            }
          />
          <Route
            path="/marketing/script"
            element={
              <PrivateRoute>
                <Scriptpage />
              </PrivateRoute>
            }
          />
          <Route
            path="/marketing/shoot"
            element={
              <PrivateRoute>
                <ShootPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/AssetAllotment"
            element={
              <PrivateRoute>
                <AssetAllotment />
              </PrivateRoute>
            }
          />
          <Route
            path="/super-admin-analytics"
            element={
              <PrivateRoute>
                <SuperAdminAnalytics />
              </PrivateRoute>
            }
          />
          <Route
            path="/abandoned-analytics"
            element={
              <PrivateRoute>
                <AbandonedAnalyticsPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/whatsaap/chat"
            element={
              <PrivateRoute>
                <WhatsAppUI />
              </PrivateRoute>
            }
          />
          <Route
            path="/OtherVideo/Ideation"
            element={
              <PrivateRoute>
                <OtherVideoIdeationPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/OtherVideo/Shoot"
            element={
              <PrivateRoute>
                <OtherVideoShootPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/OtherVideo/Cut"
            element={
              <PrivateRoute>
                <OtherVideoCutPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/OtherVideo/Edit"
            element={
              <PrivateRoute>
                <OtherVideoEditPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/OtherVideo/Post"
            element={
              <PrivateRoute>
                <OtherVideoPostPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/staticCarousel/Ideation"
            element={
              <PrivateRoute>
                <StaticCarouselIdeationPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/staticCarousel/Shoot"
            element={
              <PrivateRoute>
                <StaticCarouselShootPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/staticCarousel/Cut"
            element={
              <PrivateRoute>
                <StaticCarouselCutPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/staticCarousel/Edit"
            element={
              <PrivateRoute>
                <StaticCarouselEditPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/staticCarousel/Post"
            element={
              <PrivateRoute>
                <StaticCarouselPostPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/Ads/Ideation"
            element={
              <PrivateRoute>
                <AdsIdeationPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/Ads/Shoot"
            element={
              <PrivateRoute>
                <AdsShootPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/Ads/Cut"
            element={
              <PrivateRoute>
                <AdsCutPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/Ads/Edit"
            element={
              <PrivateRoute>
                <AdsEditPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/Ads/Post"
            element={
              <PrivateRoute>
                <AdsPostPage />
              </PrivateRoute>
            }
          />
          <Route 
            path="/incentives" 
            element={
              <PrivateRoute>
                <IncentivesPage />
              </PrivateRoute>
            }
          />
          <Route 
            path="/SOP-creation" 
            element={
              <PrivateRoute>
                <SOPMasterPage />
              </PrivateRoute>
            }
          />
          <Route 
            path="/Rewards-Admin-Page" 
            element={
              <PrivateRoute>
                <RewardsAdminPage />
              </PrivateRoute>
            }
          />
        <Route path="/diet-dashboard"  element={<PrivateRoute><DietDashboard /></PrivateRoute>} />
        <Route
          path="/aiextractor"
          element={
            <PrivateRoute>
              <PermissionRoute permissionKey="aiReportExtractor">
                <AiReportExtractorPage />
              </PermissionRoute>
            </PrivateRoute>
          }
        />
        <Route path="/diet-plan-editor" element={<PrivateRoute><DietPlanEditor /></PrivateRoute>} />
         <Route path="/smart-diet-plan" element={<PrivateRoute><SmartDietPlanView /></PrivateRoute>} />
         <Route path="/diet-onboarding" element={<DietOnboarding />} />
     </Routes>
   </div>
 );
}

const App = () => {
 return (
   <Router>
     <AppLayout />
   </Router>
 );
};

export default App;
