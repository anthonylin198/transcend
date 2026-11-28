import { AppTopNav } from "@/components/layout/AppTopNav";

export default function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AppTopNav />
      <div className="mx-auto w-full max-w-5xl px-5 py-6">{children}</div>
    </>
  );
}
