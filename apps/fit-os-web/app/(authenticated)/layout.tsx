import { RequireAuth } from "@/components/auth/RequireAuth";
import { Providers } from "../providers";

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Providers>
      <RequireAuth>
        <div className="min-h-screen bg-black text-white">{children}</div>
      </RequireAuth>
    </Providers>
  );
}
