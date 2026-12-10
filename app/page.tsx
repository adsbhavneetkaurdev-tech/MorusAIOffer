import { Providers } from "@/components/Providers";
import { PhoneApp } from "@/components/phone/PhoneApp";
import { getPublicConfig } from "@/lib/config";

export default function Home() {
  return (
    <Providers>
      <PhoneApp config={getPublicConfig()} />
    </Providers>
  );
}
