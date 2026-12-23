import { Recovery } from "../password-recovery";
export const metadata = {
  title: "Redefinir senha · Lizzo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return <Recovery reset />;
}
