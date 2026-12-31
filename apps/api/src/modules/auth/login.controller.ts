import { authenticate } from "./login.service";
export async function GET(request: Request) {
  return authenticate(request);
}
export async function POST(request: Request) {
  return authenticate(request);
}
