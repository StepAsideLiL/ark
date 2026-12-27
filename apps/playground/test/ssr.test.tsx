import { describe, expect, test } from "bun:test";

import {
  buildSsrDocumentStream,
  createPlaygroundPageHandler,
  renderPlaygroundResponse,
} from "../ssr-server";

const shellHtml = `<!doctype html>
<html lang="en">
  <head>
    <title>Shell title</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/client.js"></script>
  </body>
</html>`;

describe("playground SSR", () => {
  test("streams the rendered app into the Bun HTML shell", async () => {
    const errors: unknown[] = [];
    const response = await renderPlaygroundResponse({
      pathname: "/terminal",
      shellHtml,
      onError: (error) => errors.push(error),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const html = await response.text();
    expect(html).toContain("<title>Terminal · @ark/editor · ARK Playground</title>");
    expect(html).toContain('<div id="root">');
    expect(html).toContain("Welcome to ");
    expect(html).toContain("Ubuntu 24.04 LTS");
    expect(html).toContain('data-testid="terminal-input-host"');
    expect(html).toContain('<script type="module" src="/assets/client.js"></script>');
    expect(html).not.toContain('<div id="root"></div>');
    expect(errors).toEqual([]);
  });

  test("renders the not-found page with a 404 status for unknown paths", async () => {
    const response = await renderPlaygroundResponse({
      pathname: "/ternimal",
      shellHtml,
    });

    expect(response.status).toBe(404);
    const html = await response.text();
    expect(html).toContain("<title>Page not found · ARK Playground</title>");
    expect(html).toContain("Page not found");
  });

  test("streams the shell prefix, body and suffix in order", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("<p>first</p>"));
        controller.enqueue(encoder.encode("<p>second</p>"));
        controller.close();
      },
    });

    const stream = buildSsrDocumentStream(shellHtml, "Test title", body);
    const html = await new Response(stream).text();
    expect(html.indexOf('id="root"')).toBeLessThan(html.indexOf("<p>first</p>"));
    expect(html.indexOf("<p>first</p>")).toBeLessThan(html.indexOf("<p>second</p>"));
    expect(html.indexOf("<p>second</p>")).toBeLessThan(
      html.indexOf('<script type="module" src="/assets/client.js"></script>'),
    );
    expect(html).toContain("<title>Test title</title>");
  });

  test("page handler rejects non-GET requests and fetches the shell once per request", async () => {
    let shellRequests = 0;
    const handler = createPlaygroundPageHandler({
      getShellHtml: async () => {
        shellRequests += 1;
        return shellHtml;
      },
    });
    const server = {} as Bun.Server<undefined>;

    const postResponse = await handler(
      new Request("http://localhost/terminal", { method: "POST" }),
      server,
    );
    expect(postResponse.status).toBe(405);
    expect(shellRequests).toBe(0);

    const getResponse = await handler(new Request("http://localhost/terminal"), server);
    expect(getResponse.status).toBe(200);
    expect(shellRequests).toBe(1);
    expect(await getResponse.text()).toContain("Ubuntu 24.04 LTS");
  });
});
