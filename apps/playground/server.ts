import index from "./index.html";

const DEFAULT_PORT = 3000;

function readPort(): number {
  const rawPort = process.env.PORT;
  if (!rawPort) {
    return DEFAULT_PORT;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer between 1 and 65535.`);
  }
  return port;
}

const isDevelopment = process.env.NODE_ENV !== "production";

const placeholderPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: readPort(),
  development: isDevelopment,
  routes: {
    "/": index,
    "/favicon.ico": () => new Response(null, { status: 204 }),
    // Relative image used by the starter markdown fixtures in the playground.
    "/logo.png": () => new Response(placeholderPng, { headers: { "Content-Type": "image/png" } }),
  },
});

process.stdout.write(`ARK playground listening on ${server.url}\n`);
