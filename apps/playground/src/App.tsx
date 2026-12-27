import type { PlaygroundPage, UiPageId } from "./routes";
import type { ReactNode } from "react";

import { useTheme } from "@ark/ui/react/hooks/use-theme";
import { useCallback, useEffect, useState } from "react";

import { PageShell } from "./components/page-shell";
import { PagesSidebar } from "./components/pages-sidebar";
import { EditorPage } from "./pages/editor-page";
import { ShapePage } from "./pages/shape-page";
import { TerminalPage } from "./pages/terminal-page";
import { UiPage } from "./pages/ui-page";
import {
  canonicalPathname,
  isUiPage,
  pathForPage,
  resolvePlaygroundPage,
  titleForPathname,
} from "./routes";

export interface AppProps {
  /** Pathname rendered on the server (or read from the browser on first load). */
  initialPathname?: string;
}

function NotFoundPage() {
  return (
    <PageShell
      breadcrumb="ARK Playground"
      title="Page not found"
      description="That playground page does not exist. Open Pages to pick a package or component to explore."
    >
      <section className="border-border bg-card text-card-foreground rounded-xl border p-4 shadow-sm md:p-6">
        <p className="text-muted-foreground m-0 font-mono text-sm">404 · command not found</p>
        <p className="m-0 mt-2 text-sm">
          Use the Pages button in the bottom-left corner, or press{" "}
          <kbd className="border-border bg-muted rounded border px-1.5 py-0.5 font-mono text-xs">
            P
          </kbd>
          , to browse every package page.
        </p>
      </section>
    </PageShell>
  );
}

function canonicalizeBrowserPathname(): string {
  const canonical = canonicalPathname(window.location.pathname);
  if (canonical !== window.location.pathname) {
    window.history.replaceState(null, "", canonical);
  }
  return canonical;
}

export function App({ initialPathname = "/" }: AppProps) {
  const { theme, toggleTheme } = useTheme();
  const [pathname, setPathname] = useState(initialPathname);
  const page = resolvePlaygroundPage(pathname);

  useEffect(() => {
    setPathname(canonicalizeBrowserPathname());
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(canonicalizeBrowserPathname());
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const navigate = useCallback((target: PlaygroundPage) => {
    const nextPath = pathForPage(target);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, "", nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    document.title = titleForPathname(pathname);
  }, [pathname]);

  let content: ReactNode;
  if (page === "editor") {
    content = <EditorPage theme={theme} />;
  } else if (page === "terminal") {
    content = <TerminalPage onNavigate={navigate} />;
  } else if (page === "shape") {
    content = <ShapePage />;
  } else if (page && isUiPage(page)) {
    content = <UiPage page={page.slice(3) as UiPageId} />;
  } else {
    content = <NotFoundPage />;
  }

  return (
    <>
      <PagesSidebar
        current={page}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
      {content}
    </>
  );
}

export default App;
