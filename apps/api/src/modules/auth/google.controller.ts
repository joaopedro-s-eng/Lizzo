import { googleStatus, startGoogle } from "./google-login.service";
export async function GET(request: Request) {
  return googleStatus(request);
}
export async function POST(request: Request) {
  return startGoogle(request);
}
