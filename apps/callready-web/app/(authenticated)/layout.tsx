import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppFrame } from "@/components/layout/AppFrame";
import { Providers } from "../providers";

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Providers>
      <RequireAuth>
        <AppFrame>{children}</AppFrame>
      </RequireAuth>
    </Providers>
  );
}
