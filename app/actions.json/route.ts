import { actionHeaders } from "@/lib/server/actions";

export const dynamic = "force-dynamic";

/**
 * Blink discovery manifest.
 *
 * Lets a Blink client resolve a shared site URL to the Action that backs it, so
 * pasting the /survival link into a client that understands Blinks renders the
 * stamp action rather than a plain link.
 */
export async function GET() {
  return new Response(
    JSON.stringify({
      rules: [
        { pathPattern: "/survival", apiPath: "/api/actions/survival" },
        { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
      ],
    }),
    { headers: actionHeaders }
  );
}

export async function OPTIONS() {
  return new Response(null, { headers: actionHeaders });
}
