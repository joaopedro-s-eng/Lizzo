import { googleStatus, startGoogle } from "@/lib/google-login";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return googleStatus(request);
}
export async function POST(request: Request) {
  return startGoogle(request);
}
