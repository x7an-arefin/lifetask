interface ServiceFetcher {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

interface PagesEnv {
  LIFETASK_API?: ServiceFetcher;
}

interface FunctionContext {
  request: Request;
  env: PagesEnv;
}

const UPSTREAM_ORIGIN = 'https://lifetask-api.x7an-arefin.workers.dev';

/**
- @author arefin
- @description Proxies same-origin /_api requests to the bound lifetask-api Worker while preserving first-party cookies
*/
export async function onRequest(context: FunctionContext): Promise<Response> {
  const incomingUrl = new URL(context.request.url);
  const strippedPath = incomingUrl.pathname.replace(/^\/_api(?=\/|$)/, '') || '/';
  const upstreamUrl = `${UPSTREAM_ORIGIN}${strippedPath}${incomingUrl.search}`;

  const headers = new Headers(context.request.headers);
  headers.delete('host');

  const hasBody = context.request.method !== 'GET' && context.request.method !== 'HEAD';
  const upstreamRequest = new Request(upstreamUrl, {
    method: context.request.method,
    headers,
    body: hasBody ? context.request.body : undefined,
    redirect: 'manual'
  });

  const upstreamResponse = context.env.LIFETASK_API
    ? await context.env.LIFETASK_API.fetch(upstreamRequest)
    : await fetch(upstreamRequest);

  const responseHeaders = new Headers(upstreamResponse.headers);
  if (!responseHeaders.has('Cache-Control')) {
    responseHeaders.set('Cache-Control', 'no-store');
  }

  const body =
    upstreamResponse.status === 204 || upstreamResponse.status === 304
      ? null
      : upstreamResponse.body;

  return new Response(body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders
  });
}
