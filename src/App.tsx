import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { useTheme } from "./hooks/useTheme";
import { FeedbackPage } from "./pages/FeedbackPage";
import { GalleryPage } from "./pages/GalleryPage";
import { HomePage } from "./pages/HomePage";
import { PhasePage } from "./pages/PhasePage";
import { SavageSeriesPage } from "./pages/SavageSeriesPage";
import { RaidPage } from "./pages/RaidPage";
import { LogAnalysisPage } from "./pages/LogAnalysisPage";
import { WorkshopPage, WorkshopTrainerPage } from "./pages/WorkshopPage";

export function App() {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const simMode = /\/sim\/?$/.test(location.pathname);
  const logAnalysis = /^\/workshop\/log-analysis\/?$/.test(location.pathname);
  const workshopTrainer = !logAnalysis && /^\/workshop\/[^/]+\/?$/.test(location.pathname);
  const editorial = logAnalysis || location.pathname === "/" || location.pathname === "/gallery" || location.pathname === "/feedback" || /^(?:\/category(?:\/|$)|\/raid(?:\/|$)|\/workshop\/?$)/.test(location.pathname);

  return (
    <div className={`app-shell${simMode ? " sim-mode sim-editorial-shell" : workshopTrainer ? " sim-editorial-shell game-workspace" : location.pathname === "/" ? " cinematic-shell editorial-shell" : editorial ? " editorial-shell" : ""}`}>
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/workshop" element={<WorkshopPage />} />
        <Route path="/workshop/log-analysis" element={<LogAnalysisPage />} />
        <Route path="/workshop/:toolId" element={<WorkshopTrainerPage theme={theme} />} />
        <Route path="/category/:categoryId" element={<HomePage />} />
        <Route path="/category/savage/:seriesId" element={<SavageSeriesPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/raid/:raidId" element={<RaidPage />} />
        <Route path="/raid/:raidId/:phaseId" element={<PhasePage theme={theme} />} />
        <Route path="/raid/:raidId/:phaseId/:view" element={<PhasePage theme={theme} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {simMode || workshopTrainer ? null : <Footer />}
    </div>
  );
}
