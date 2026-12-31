import Access from "@lizzo/web/features/auth/login";
export const metadata = {
  title: "Administração · Lizzo",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Access destination="admin" />;
}
