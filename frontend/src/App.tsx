import { Route, Routes } from "react-router-dom";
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
        <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<WorkspacePage />} />
          <Route path="generators" element={<CatalogPage />} />
          <Route path="generators/:code" element={<GeneratorFormPage />} />
          <Route path="documents" element={<LibraryPage />} />
          <Route path="documents/:id" element={<EditorPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="tests/:testId/take" element={<TakeTestPage />} />
          <Route path="attempts/:id" element={<ResultPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
