import { completeGoogle } from "./google-login.service";
export async function GET(request: Request) {
  return completeGoogle(request);
}
