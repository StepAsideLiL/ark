import type { Server } from "bun";

import { renderToReadableStream } from "react-dom/server";

import { App } from "./src/App.tsx";
import { parsePathname, titleForPathname } from "./src/lib/routing.ts";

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

export interface RenderWebappResponseOptions {
  pathname: string;
  shellHtml: string;
  signal?: AbortSignal;
  onError?: (error: unknown) => void;
}

export async function renderWebappResponse({
  pathname,
  shellHtml,
  signal,
  onError,
}: RenderWebappResponseOptions): Promise<Response> {
  const stream = await renderToReadableStream(<App initialPathname={pathname} />, {
    signal,
    onError:
      onError ??
      ((error) => {
        process.stderr.write(
          `ARK webapp SSR render error: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
        );
      }),
  });
  const documentStream = buildSsrDocumentStream(shellHtml, titleForPathname(pathname), stream);
  const status = parsePathname(pathname).kind === "not-found" ? 404 : 200;
  return new Response(documentStream, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export interface WebappPageHandlerOptions {
  getShellHtml: (server: Server<undefined>) => Promise<string>;
}

export function createWebappPageHandler({ getShellHtml }: WebappPageHandlerOptions) {
  return async (request: Request, server: Server<undefined>): Promise<Response> => {
    const url = new URL(request.url);
    const shellHtml = await getShellHtml(server);
    return renderWebappResponse({
      pathname: url.pathname,
      shellHtml,
      ...(request.signal ? { signal: request.signal } : {}),
    });
  };
}
