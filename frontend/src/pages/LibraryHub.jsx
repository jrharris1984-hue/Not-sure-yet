import { useSearchParams } from "react-router-dom";
import { Images, UsersRound, Database } from "lucide-react";
import Gallery from "@/pages/Gallery";
import Library from "@/pages/Library";
import MediaLibrary from "@/pages/MediaLibrary";

const tabs = [
  { id: "images", label: "Gallery", Icon: Images },
  { id: "characters", label: "Characters", Icon: UsersRound },
  { id: "media", label: "Source media", Icon: Database },
];

export default function LibraryHub() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const active = tabs.some((tab) => tab.id === requested) ? requested : "images";
  const selectTab = (tab) => {
    const next = new URLSearchParams(params);
    next.set("tab", tab);
    if (tab !== "images") {
      ["render", "character", "name", "returnTo"].forEach((key) => next.delete(key));
    }
    setParams(next, { replace: false });
  };

  return (
    <div className="mx-auto max-w-[1600px] px-3 sm:px-6 py-4 sm:py-7">
      <header className="mb-4 sm:mb-6">
        <p className="section-label">Your creative library</p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold">Library</h1>
        <p className="mt-1 text-sm text-zinc-400">Images, saved characters, and source media in one place. Open a gallery image to review its prompt, seed, and settings, then recreate it or try a new seed.</p>
      </header>
      <div className="mb-4 flex gap-2 overflow-x-auto rounded-xl border border-white/10 bg-black/20 p-1.5" role="tablist" aria-label="Library collections">
        {tabs.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={active === id}
            onClick={() => selectTab(id)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 sm:px-4 text-sm font-semibold transition-colors ${active === id ? "bg-violet-400/20 text-violet-100 border border-violet-300/30" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"}`}>
            <Icon size={16} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tabs.find((tab) => tab.id === active)?.label}>
        {active === "images" ? <Gallery /> : active === "characters" ? <Library /> : <MediaLibrary />}
      </div>
    </div>
  );
}
