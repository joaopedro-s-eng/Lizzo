import { GET as get, POST as post } from "@lizzo/api/platform/accounts";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return get(request);
}

export async function POST(request: Request) {
  return post(request);
}
