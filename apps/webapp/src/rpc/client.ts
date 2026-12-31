import type { ArkClient } from "@ark/core";

import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";

let cached: ArkClient | undefined;

/** Create the typed browser client over the same-origin `/rpc` endpoint. */
export function createArkClient(): ArkClient {
  if (!cached) {
    const link = new RPCLink({ url: "/rpc" });
    cached = createORPCClient<ArkClient>(link);
  }
  return cached;
}
