"use client";

import { useParams } from "next/navigation";
import { ActiveCall } from "@/features/ems/components/ActiveCall";

export default function CallSessionPage() {
  const params = useParams<{ sessionId: string }>();
  return <ActiveCall sessionId={params.sessionId} />;
}
