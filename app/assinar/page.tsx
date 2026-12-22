import Access from "../login";
export const metadata = {
  title: "Plano Essencial · Lizzo",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Access destination="subscribe" />;
}
