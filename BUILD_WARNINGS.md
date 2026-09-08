# Production build warnings

The application remains on patched React Router 7.18.3. The following five
framework migration notices remain intentionally visible. They are emitted by
the React Router Vite plugin, not application errors. None prevents building or
running this v7 application. Flags are not enabled solely to suppress warnings:
they opt into changed v8 behavior and deserve a separate migration/test pass.

| Notice / flag | Meaning and impact here |
| --- | --- |
| `v8_middleware` | Changes route middleware/context support. FlowDesk API authorization lives in Express and uses no Router middleware. |
| `v8_splitRouteModules` | Changes route module chunk splitting. Current v7 chunks build and execute successfully. |
| `v8_viteEnvironmentApi` | Changes the Vite plugin environment integration. The current client and SSR outputs are valid. |
| `v8_passThroughRequests` | Changes request handling in the Router adapter. Retaining tested v7 semantics avoids an unrelated behavior migration. |
| `v8_trailingSlashAwareDataRequests` | Changes data request URL formats. Existing route configuration uses v7 behavior. |

See the [versioned React Router future flags documentation](https://reactrouter.com/v7/upgrading/future).

The previous `form.tsx` source-map warning came from an unnecessary `"use client"`
directive in a non-RSC React Router application. Removing that directive fixed
the warning without changing the component behavior. No warning filter was added.

Run the build with a public HTTPS `VITE_API_URL` ending in `/api-v1`. A missing or
localhost URL now fails the production build deliberately. Vite embeds public
environment values at build time; see [Vite's environment documentation](https://vite.dev/guide/env-and-mode).

The free-tier adapter dependency installation also resolves Zod's current compatible
version. Two Rollup notices identify `@__PURE__` text in Zod comments in
`v4/core/regexes.js` and `v4/core/util.js`. These are explanatory comments, not valid
optimization annotations at those locations. Rollup removes the comments, not the
validation code. Client/SSR builds and tests pass; no warning filter or vendor patch
is applied. These two dependency notices are harmless.

The Vercel adapter's transitive AJV 8.6.3 has an advisory. The narrow
`ajv@8.6.3` override resolves a patched compatible 8.x version, verified by the
Vercel-preset build and dependency audit. It does not replace ESLint's AJV 6.x.
