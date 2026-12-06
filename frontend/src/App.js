import LearningComparison from '@/pages/LearningComparison';
import ImageToolRoute from "@/pages/ImageToolRoute";
import { useEffect, lazy, Suspense, useState } from "react";
import { endpoints } from "@/lib/api";
import { setPromptCatalog } from "@/lib/promptCatalog";
import PromptLibraryEditor from "@/pages/PromptLibraryEditor";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { Toaster } from "sonner";
import AppShell from "@/components/AppShell";
import Library from "@/pages/Library";
import Projects from "@/pages/Projects";
import MediaLibrary from "@/pages/MediaLibrary";
import Builder from "@/pages/Builder";
import CharacterPreviewLab from "@/pages/CharacterPreviewLab";
import FreeformCreate from "@/pages/FreeformCreate";
import AIResearchPanel from '@/components/AIResearchPanel';
import Gallery from "@/pages/Gallery";
import Queue from "@/pages/Queue";
import Settings from "@/pages/Settings";
import Shoots from "@/pages/Shoots";
import ShootSetup from "@/pages/ShootSetup";
import ShootDetail from "@/pages/ShootDetail";
import Tools from "@/pages/Tools";
import { normalizeStudioMode } from "@/lib/studioProfiles";

function LegacyStudioRedirect() {
  const { studio, id, section } = useParams();
  const mode = normalizeStudioMode(studio);
  const path = id ? `/character/${id}${section ? `/s/${section}` : ""}` : `/character/new${section ? `/s/${section}` : ""}`;
  const destination = mode === "standard" ? path : `${path}?mode=${encodeURIComponent(mode)}`;
  return <Navigate to={destination} replace />;
}

function NewCharacterEntry() {
  const location = useLocation();
  // Pick the entry mode once, so rotating or resizing during a draft never
  // redirects the user or discards work. Existing route state stays in the full editor.
  const [mobileLiteEntry] = useState(() =>
    typeof window !== "undefined"
    && window.matchMedia?.("(max-width: 767px)").matches
    && new URLSearchParams(location.search).get("advanced") !== "1"
    && !location.state
  );
  if (mobileLiteEntry) return <Navigate to="/create/guided?start=build&lite=1" replace />;
  return <Builder />;
}

const StudioWorkspace = lazy(() => import("@/pages/StudioWorkspace"));
const WorkspacePreview = lazy(() => import("@/pages/WorkspacePreview"));

function App() {
  useEffect(() => {endpoints.settings().then(settings => setPromptCatalog(settings.prompt_catalog)).catch(() => {});}, []);
  return (
    <div className="App grain min-h-screen bg-obsidian text-zinc-100 font-body">
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<Navigate to="/projects" replace />} />
            <Route path="/library" element={<Library />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/create/image-start" element={<Navigate to="/create" replace />} />
            <Route path="/research" element={<div className="mx-auto max-w-4xl p-6"><AIResearchPanel open /></div>} />
            <Route path="/create" element={<Suspense fallback={<div className="p-8">Loading workspace…</div>}><StudioWorkspace /></Suspense>} />
            <Route path="/create/guided" element={<Suspense fallback={<div className="p-8">Loading guided editor…</div>}><WorkspacePreview unifiedCharacterBuilder /></Suspense>} />
            <Route path="/create/tools" element={<Navigate to="/create" replace />} />
            <Route path="/create/workspace-preview" element={<Suspense fallback={<div className="p-8 text-zinc-400">Loading workspace preview…</div>}><WorkspacePreview unifiedCharacterBuilder /></Suspense>} />
            <Route path="/create/character-preview" element={<CharacterPreviewLab />} />
            <Route path="/create/image" element={<FreeformCreate key="image" mode="image" />} />
            <Route path="/create/video" element={<FreeformCreate key="video" mode="video" />} />
            <Route path="/create/text-video" element={<FreeformCreate key="text_video" mode="text_video" />} />
            <Route path="/image-tools/:workflowId" element={<ImageToolRoute />} />
            <Route path="/media" element={<MediaLibrary />} />
            <Route path="/studios" element={<Navigate to="/character/new" replace />} />
            <Route path="/studio/:studio/:id/s/:section" element={<LegacyStudioRedirect />} />
            <Route path="/studio/:studio/:id" element={<LegacyStudioRedirect />} />
            <Route path="/studio/:studio/s/:section" element={<LegacyStudioRedirect />} />
            <Route path="/studio/:studio" element={<LegacyStudioRedirect />} />
            <Route path="/character/new" element={<NewCharacterEntry />} />
            <Route path="/character/new/s/:section" element={<Builder />} />
            <Route path="/character/:id" element={<Builder />} />
            <Route path="/character/:id/s/:section" element={<Builder />} />
            <Route path="/compare/:id" element={<LearningComparison />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/queue" element={<Queue />} />
            <Route path="/shoots" element={<Shoots />} />
            <Route path="/shoot/new/:characterId" element={<ShootSetup />} />
            <Route path="/shoot/:shootId" element={<ShootDetail />} />
            <Route path="/settings/prompts" element={<PromptLibraryEditor />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
      <Toaster theme="dark" position="top-right" richColors closeButton />
    </div>
  );
}

export default App;
