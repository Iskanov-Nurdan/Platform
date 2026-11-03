import { Route, Routes } from "react-router-dom";
import { ConsultationPage } from "./features/consultations/ConsultationPage";
import { ConsultationsPage } from "./features/consultations/ConsultationsPage";
import { CertificateVerifyPage } from "./features/courses/CertificateVerifyPage";
import { CoursePage } from "./features/courses/CoursePage";
import { CoursesPage } from "./features/courses/CoursesPage";
import { LessonPage } from "./features/courses/LessonPage";
import { SelfTestPage } from "./features/selftests/SelfTestPage";
import { SelfTestsPage } from "./features/selftests/SelfTestsPage";
import { StudentsPage } from "./features/students/StudentsPage";
import { TemplatesPage } from "./features/templates/TemplatesPage";
import { AnalyticsPage } from "./features/analytics/AnalyticsPage";
import { LibraryPage as SharedLibraryPage, MyPublicationsPage } from "./features/library/LibraryPage";
import { ModerationPage } from "./features/library/ModerationPage";
import { InvitePage } from "./features/organizations/InvitePage";
import { OrganizationPage } from "./features/organizations/OrganizationPage";
import { CheckoutStatusPage } from "./features/payments/CheckoutStatusPage";
import { DemoPayPage } from "./features/payments/DemoPayPage";
import { PaymentsPage } from "./features/payments/PaymentsPage";
import { PrivacyPage } from "./features/privacy/PrivacyPage";
import { ResultPage } from "./features/assessments/ResultPage";
import { TakeTestPage } from "./features/assessments/TakeTestPage";
import { ProfilePage } from "./features/account/ProfilePage";
import { useAuth } from "./features/auth/AuthContext";
import { AuthProvider } from "./features/auth/AuthProvider";
import { ForgotPage } from "./features/auth/ForgotPage";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { RequireAuth } from "./features/auth/RequireAuth";
import { ResetPage } from "./features/auth/ResetPage";
import { EditorPage } from "./features/documents/EditorPage";
import { LibraryPage } from "./features/documents/LibraryPage";
import { CatalogPage } from "./features/generators/CatalogPage";
import { GeneratorFormPage } from "./features/generators/GeneratorFormPage";
import { LandingPage } from "./features/landing/LandingPage";
import { PricingPage } from "./features/pricing/PricingPage";
import { WorkspacePage } from "./features/workspace/WorkspacePage";
import { AppShell } from "./layout/AppShell";
import { OwnerFinancePage } from "./features/marketplace/OwnerFinancePage";
import { OwnerUsersPage } from "./features/marketplace/OwnerUsersPage";
import { SellerCoursePage } from "./features/marketplace/SellerCoursePage";
import { SellerPage } from "./features/marketplace/SellerPage";

function PricingRoute() {
  const { user } = useAuth();
  return user ? <AppShell><PricingPage /></AppShell> : <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6"><PricingPage /></div>;
}

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot" element={<ForgotPage />} />
        <Route path="/reset" element={<ResetPage />} />
        <Route path="/pricing" element={<PricingRoute />} />
        <Route path="/self-tests/:code" element={<div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6"><SelfTestPage /></div>} />
        <Route path="/certificates/:number" element={<CertificateVerifyPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/pay/demo/:paymentId" element={<RequireAuth><DemoPayPage /></RequireAuth>} />
        <Route path="/invite/:code" element={<RequireAuth><AppShell><InvitePage /></AppShell></RequireAuth>} />
        <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<WorkspacePage />} />
          <Route path="generators" element={<CatalogPage />} />
          <Route path="generators/:code" element={<GeneratorFormPage />} />
          <Route path="documents" element={<LibraryPage />} />
          <Route path="documents/:id" element={<EditorPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="tests/:testId/take" element={<TakeTestPage />} />
          <Route path="attempts/:id" element={<ResultPage />} />
          <Route path="templates" element={<TemplatesPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="self-tests" element={<SelfTestsPage />} />
          <Route path="self-tests/:code" element={<SelfTestPage />} />
          <Route path="consultations" element={<ConsultationsPage />} />
          <Route path="consultations/:id" element={<ConsultationPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="courses/:slug" element={<CoursePage />} />
          <Route path="courses/:slug/lessons/:id" element={<LessonPage />} />
          <Route path="checkout/:paymentId" element={<CheckoutStatusPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="organization" element={<OrganizationPage />} />
          <Route path="library" element={<SharedLibraryPage />} />
          <Route path="library/mine" element={<MyPublicationsPage />} />
          <Route path="library/moderation" element={<ModerationPage />} />
          <Route path="admin/analytics" element={<AnalyticsPage />} />
          <Route path="admin/users" element={<OwnerUsersPage />} />
          <Route path="admin/finance" element={<OwnerFinancePage />} />
          <Route path="seller" element={<SellerPage />} />
          <Route path="seller/courses/:slug" element={<SellerCoursePage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
