import { renderToReadableStream } from "react-dom/server";

import { App } from "./src/App";
import { resolvePlaygroundPage, titleForPathname } from "./src/routes";

/** Internal Bun HTML-bundle route that provides the processed document shell. */
export const SSR_SHELL_PATH = "/_ark/shell" as const;

const TITLE_PATTERN = /<title>[\s\S]*?<\/title>/i;
const ROOT_CONTAINER_PATTERN = /<div id="root">\s*<\/div>/;

function escapeHtmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }
  return String(error);
}

/**
 * Splice a React SSR stream into the Bun-processed HTML shell so dev asset URLs,
 * stylesheet links and HMR scripts survive while the app markup streams in.
 */
export function buildSsrDocumentStream(
  shellHtml: string,
  title: string,
  body: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const withTitle = TITLE_PATTERN.test(shellHtml)
    ? shellHtml.replace(TITLE_PATTERN, `<title>${escapeHtmlText(title)}</title>`)
    : shellHtml;
  const match = ROOT_CONTAINER_PATTERN.exec(withTitle);
  if (!match || match.index === undefined) {
    throw new Error('SSR shell must contain a <div id="root"></div> container.');
  }

  const prefix = `${withTitle.slice(0, match.index)}<div id="root">`;
  const suffix = `</div>${withTitle.slice(match.index + match[0].length)}`;
  const encoder = new TextEncoder();
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let sentPrefix = false;
  let sentSuffix = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!sentPrefix) {
        sentPrefix = true;
        controller.enqueue(encoder.encode(prefix));
        reader = body.getReader();
        return;
      }
      const activeReader = reader;
      if (sentSuffix || !activeReader) {
        controller.close();
        return;
      }
      try {
        const result = await activeReader.read();
        if (result.done) {
          sentSuffix = true;
          activeReader.releaseLock();
          reader = null;
          controller.enqueue(encoder.encode(suffix));
          controller.close();
          return;
        }
        controller.enqueue(result.value);
      } catch (error) {
        activeReader.releaseLock();
        reader = null;
        controller.error(error);
      }
    },
    async cancel(reason) {
      if (reader) {
        await reader.cancel(reason);
        reader.releaseLock();
        reader = null;
        return;
      }
      if (!sentSuffix) {
        await body.cancel(reason);
      }
    },
  });
}

export interface RenderPlaygroundResponseOptions {
  pathname: string;
  shellHtml: string;
  signal?: AbortSignal;
  onError?: (error: unknown) => void;
}

/** Render the shared React app to a streaming HTML response inside the Bun shell. */
export async function renderPlaygroundResponse({
  pathname,
  shellHtml,
  signal,
  onError,
}: RenderPlaygroundResponseOptions): Promise<Response> {
  const page = resolvePlaygroundPage(pathname);
  const stream = await renderToReadableStream(<App initialPathname={pathname} />, {
    signal,
    onError:
      onError ??
      ((error) => {
        process.stderr.write(`ARK Playground SSR render error: ${formatError(error)}\n`);
      }),
  });
  const documentStream = buildSsrDocumentStream(shellHtml, titleForPathname(pathname), stream);
  return new Response(documentStream, {
    status: page ? 200 : 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export interface PlaygroundPageHandlerOptions {
  getShellHtml: (server: Bun.Server<undefined>) => Promise<string>;
}

/** Create the SSR route handler used as the app's catch-all page route. */
export function createPlaygroundPageHandler({
  getShellHtml,
}: PlaygroundPageHandlerOptions): (
  request: Request,
  server: Bun.Server<undefined>,
) => Promise<Response> {
  return async (request, server) => {
    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }

    try {
      const shellHtml = await getShellHtml(server);
      const url = new URL(request.url);
      return await renderPlaygroundResponse({
        pathname: url.pathname,
        shellHtml,
        signal: request.signal,
      });
    } catch (error) {
      process.stderr.write(`ARK Playground SSR failed: ${formatError(error)}\n`);
      return new Response("Internal Server Error", {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  };
}
