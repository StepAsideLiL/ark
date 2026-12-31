import { describe, expect, test } from "bun:test";

import { renderWebappResponse } from "../ssr-server.tsx";

const shellHtml = `<!doctype html>
<html lang="en">
  <head>
    <title>ARK</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/client.js"></script>
  </body>
</html>`;

describe("webapp SSR", () => {
  test("renders the workspace chooser at / with status 200 and title", async () => {
    const response = await renderWebappResponse({ pathname: "/", shellHtml });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const html = await response.text();
    expect(html).toContain("<title>ARK</title>");
    expect(html).toContain('<div id="root">');
    expect(html).toContain("Choose an ARK Workspace");
    expect(html).toContain("/assets/client.js");
    expect(html).not.toContain("window.");
  });

  test("renders workspace routes with 200 and the workspace title", async () => {
    const response = await renderWebappResponse({
      pathname: "/w/00000000-0000-4000-8000-000000000000",
      shellHtml,
    });
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<title>Workspace · ARK</title>");
    expect(html).toContain("Loading ARK");
  });

  test("renders unknown paths with status 404 and not-found title", async () => {
    const response = await renderWebappResponse({ pathname: "/does-not-exist", shellHtml });
    expect(response.status).toBe(404);
    const html = await response.text();
    expect(html).toContain("<title>Not found · ARK</title>");
    expect(html).toContain("Page not found");
  });
});
