import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import LandingPage from './pages/public/LandingPage';
import InformationPage from './pages/public/InformationPage';

import AuthProvider from './api/AuthProvider';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import RequireAccount from './pages/public/RequireAccount';
import { ProfilePage, ReviewPage } from './pages/public/BusinessPages';

import BusinessWorkspace, {
  WorkspaceSettings,
} from './pages/dashboard/BusinessWorkspace';

const adminPage = (name) =>
  lazy(() =>
    import('./pages/public/AdminPortal').then((module) => ({
      default: module[name],
    })),
  );
const AdminWorkspace = adminPage('AdminWorkspace');
const AdminOverview = adminPage('AdminOverview');
const AdminDirectory = adminPage('AdminDirectory');
const AdminDetail = adminPage('AdminDetail');
const AdminProfile = adminPage('AdminProfile');

const DashboardPage = lazy(() => import('./pages/dashboard/BusinessDashboard'));
const RequirementsPage = lazy(
  () => import('./pages/requirements/RequirementsPage'),
);
const RequirementFormPage = lazy(
  () => import('./pages/requirements/RequirementFormPage'),
);
const RequirementDetailPage = lazy(
  () => import('./pages/requirements/RequirementDetailPage'),
);
const MarketplacePage = lazy(
  () => import('./pages/marketplace/MarketplacePage'),
);
const MaterialDetailsPage = lazy(
  () => import('./pages/marketplace/MaterialDetailsPage'),
);
const MaterialFormPage = lazy(
  () => import('./pages/marketplace/MaterialFormPage'),
);
const InventoryPage = lazy(() => import('./pages/marketplace/InventoryPage'));
const SavedMaterialsPage = lazy(
  () => import('./pages/marketplace/SavedMaterialsPage'),
);

const quotePage = (name) =>
  lazy(() =>
    import('./pages/marketplace/QuotationPages').then((module) => ({
      default: module[name],
    })),
  );
const QuotationsPage = quotePage('QuotationsPage');
const QuotationDetailsPage = quotePage('QuotationDetailsPage');
const QuotationForm = quotePage('QuotationForm');

const transactionPage = (name) =>
  lazy(() =>
    import('./pages/marketplace/TransactionPages').then((module) => ({
      default: module[name],
    })),
  );
const TransactionsPage = transactionPage('TransactionsPage');
const TransactionDetailPage = transactionPage('TransactionDetailPage');

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<p role="status">Loading page…</p>}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/materials/:id" element={<MaterialDetailsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route element={<RequireAccount role="admin" />}>
                <Route element={<AdminWorkspace />}>
                  <Route path="/admin" element={<AdminOverview />} />
                  <Route
                    path="/admin/reports"
                    element={<AdminOverview reports />}
                  />
                  <Route path="/admin/profile" element={<AdminProfile />} />
                  {[
                    'businesses',
                    'materials',
                    'requirements',
                    'requests',
                    'deals',
                    'reviews',
                    'audit',
                  ].map((directory) => {
                    const path =
                      '/admin/' +
                      (directory === 'businesses' ? 'customers' : directory);
                    return (
                      <Route key={directory}>
                        <Route
                          path={path}
                          element={
                            <AdminDirectory
                              key={directory}
                              directory={directory}
                            />
                          }
                        />
                        <Route
                          path={path + '/:id'}
                          element={
                            <AdminDetail
                              key={directory}
                              directory={directory}
                            />
                          }
                        />
                      </Route>
                    );
                  })}
                </Route>
              </Route>
              <Route element={<RequireAccount role="business" />}>
                <Route element={<BusinessWorkspace />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/requirements" element={<RequirementsPage />} />
                  <Route
                    path="/requirements/:id"
                    element={<RequirementDetailPage />}
                  />
                  <Route
                    path="/requirements/:id/matches"
                    element={<RequirementDetailPage showMatches />}
                  />
                  <Route path="/account/profile" element={<ProfilePage />} />
                  <Route path="/account/review" element={<ReviewPage />} />
                  <Route
                    path="/account/settings"
                    element={<WorkspaceSettings />}
                  />
                  <Route path="/inventory" element={<InventoryPage />} />
                  <Route
                    path="/saved-materials"
                    element={<SavedMaterialsPage />}
                  />
                  <Route element={<RequireAccount role="business" approved />}>
                    <Route
                      path="/transactions"
                      element={<TransactionsPage />}
                    />
                    <Route
                      path="/transactions/:id"
                      element={<TransactionDetailPage />}
                    />
                    <Route
                      path="/transactions/:id/summary"
                      element={<TransactionDetailPage printable />}
                    />
                    <Route path="/quotations" element={<QuotationsPage />} />
                    <Route
                      path="/quotations/:id"
                      element={<QuotationDetailsPage />}
                    />
                    <Route
                      path="/materials/:id/request-quotation"
                      element={<QuotationForm />}
                    />
                    <Route
                      path="/requirements/new"
                      element={<RequirementFormPage />}
                    />
                    <Route
                      path="/requirements/:id/edit"
                      element={<RequirementFormPage />}
                    />
                    <Route
                      path="/list-material"
                      element={<MaterialFormPage />}
                    />
                    <Route
                      path="/inventory/:id/edit"
                      element={<MaterialFormPage />}
                    />
                  </Route>
                </Route>
              </Route>
              <Route
                path="/non-hazardous-policy"
                element={
                  <InformationPage
                    title="Non-Hazardous Material Policy"
                    phaseLabel="Platform Policy Information"
                    description="WasteMatch strictly permits safe, reusable, non-hazardous industrial materials across metals, plastics, wood, paper, textiles, and other safe streams."
                  />
                }
              />
              <Route
                path="/privacy"
                element={
                  <InformationPage
                    title="Privacy Policy"
                    phaseLabel="Platform information"
                    description="WasteMatch uses business profile details to manage accounts and review applications. Approved businesses can see a phone number when the listing owner shares it. After a request is accepted, each participating business can see the contact number of the other. Saved lists, private requirements and pickup details are restricted to authorized users. You can update contact preferences in My Profile."
                  />
                }
              />
              <Route
                path="/terms"
                element={
                  <InformationPage
                    title="Terms of Service"
                    phaseLabel="Platform information"
                    description="List only non-hazardous surplus materials and describe their condition and quantity accurately. Agreed offers become stock reservations after the buyer confirms a deal. Participants arrange payment and pickup directly. WasteMatch records deal milestones and does not process payments or certify material quality."
                  />
                }
              />
              <Route
                path="*"
                element={
                  <InformationPage
                    title="Page Not Found"
                    phaseLabel="404 · Route Not Found"
                    description="The requested page does not exist on WasteMatch. Return to the landing page to explore available sections."
                  />
                }
              />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
