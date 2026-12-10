import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import { ProjectorScreen } from "@/components/projector/ProjectorScreen";

export const metadata: Metadata = { title: "Gift drop · Projector" };

export default function ScreenPage() {
  return (
    <Providers>
      <ProjectorScreen />
    </Providers>
  );
}
