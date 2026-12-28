import { Logo } from "@/components/Bits";
import { Pwa } from "@/components/Client";
import { Gate } from "@/components/Gate";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Gate><div className="night pitch live"><header className="narrow top"><Logo href="/home" /></header>{children}</div><Pwa /></Gate>;
}
