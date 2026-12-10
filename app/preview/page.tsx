import type { Metadata } from "next";
import { PreviewGallery } from "@/components/PreviewGallery";
import { Providers } from "@/components/Providers";
import { getPublicConfig } from "@/lib/config";

export const metadata: Metadata = { title: "Gift drop · Preview" };

export default function PreviewPage() {
  return (
    <Providers>
      <PreviewGallery config={getPublicConfig()} />
    </Providers>
  );
}
