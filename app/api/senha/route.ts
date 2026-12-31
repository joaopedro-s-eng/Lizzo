import { POST as post } from "@lizzo/api/team/password";

export async function POST(request: Request) {
  return post(request);
}
