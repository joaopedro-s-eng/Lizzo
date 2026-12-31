import { Recovery } from "@lizzo/web/features/auth/password-recovery";
export const metadata = {
  title: "Redefinir senha · Lizzo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return <Recovery reset />;
}
