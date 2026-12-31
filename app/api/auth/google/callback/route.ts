import { GET as get } from "@lizzo/api/auth/google-callback";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return get(request);
}
