export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

export function errorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Wrap an edge function handler with CORS, OPTIONS, and error handling.
 * The handler returns a plain object which is serialized as JSON.
 */
export function run(
  req: Request,
  handler: (req: Request) => Promise<unknown>,
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return Promise.resolve(new Response('ok', { headers: corsHeaders, status: 200 }));
  }
  return handler(req)
    .then((body) => jsonResponse(body))
    .catch((e: unknown) => {
      const status = e instanceof HttpError ? e.status : 500;
      const message = e instanceof Error ? e.message : 'Server error';
      return errorResponse(status, message);
    });
}
