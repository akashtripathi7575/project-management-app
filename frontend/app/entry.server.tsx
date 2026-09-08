import { PassThrough } from "node:stream";
import { createReadableStreamFromReadable } from "@react-router/node";
import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { renderToPipeableStream } from "react-dom/server";
import { isbot } from "isbot";

export const streamTimeout = 5000;
export function handleError() {
  // Tokens may be in request URLs; never log request/error objects on the host.
  console.error("Frontend rendering request failed.");
}

export default function handleRequest(request: Request, status: number, headers: Headers, context: EntryContext) {
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  return new Promise<Response>((resolve, reject) => {
    let rendered = false;
    const ready = isbot(request.headers.get("user-agent") || "") || context.isSpaMode ? "onAllReady" : "onShellReady";
    const { pipe, abort } = renderToPipeableStream(<ServerRouter context={context} url={request.url} />, {
      [ready]() {
        rendered = true;
        const body = new PassThrough();
        headers.set("Content-Type", "text/html");
        resolve(new Response(createReadableStreamFromReadable(body), { status, headers }));
        pipe(body);
      },
      onShellError: reject,
      onError() { status = 500; if (rendered) handleError(); },
    });
    setTimeout(abort, streamTimeout + 1000).unref();
  });
}
