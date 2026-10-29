import { Route, Routes } from "react-router-dom";
import { AppShell } from "./layout/AppShell";

export function App() {
  return (
    <Routes>
      <Route path="/*" element={<AppShell />} />
    </Routes>
  );
}
