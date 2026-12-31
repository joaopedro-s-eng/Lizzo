import { POST as authorize } from "@lizzo/api/transfer/firebird";

export async function POST(request: Request) {
  return authorize(request);
}
