import { completeGoogle } from "@/lib/google-login";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return completeGoogle(request);
}
