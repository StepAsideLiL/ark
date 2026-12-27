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
import { isUiPage, pathForPage, resolvePlaygroundPage, titleForPage } from "./routes";

function readCanonicalPathname(): string {
  const pathname = window.location.pathname;
  const page = resolvePlaygroundPage(pathname);
  const canonicalPath = page ? pathForPage(page) : null;
  if (canonicalPath && canonicalPath !== pathname) {
    window.history.replaceState(null, "", canonicalPath);
    return canonicalPath;
  }
  return pathname;
}

function NotFoundPage() {
  useEffect(() => {
    document.title = "Page not found · ARK Playground";
  }, []);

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

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [pathname, setPathname] = useState(readCanonicalPathname);
  const page = resolvePlaygroundPage(pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(readCanonicalPathname());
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
    if (page) {
      document.title = titleForPage(page);
    }
  }, [page]);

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
