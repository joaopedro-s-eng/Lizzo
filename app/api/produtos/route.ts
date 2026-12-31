import { POST as post } from "@lizzo/api/inventory/catalog";

export async function POST(request: Request) {
  return post(request);
}
