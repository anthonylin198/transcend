import { useRouter } from "expo-router";
import LiftMaxesList from "@/components/lifts/LiftMaxesList";

export default function LiftMaxesScreen() {
  const router = useRouter();
  return <LiftMaxesList onBack={() => router.back()} />;
}
