import { POST as post } from "@lizzo/api/team/operator";

export async function POST(request: Request) {
  return post(request);
}
