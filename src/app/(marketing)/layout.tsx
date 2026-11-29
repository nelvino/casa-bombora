import { ScrollToTopButton } from "@/components/ui/ScrollToTopButton";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { PageTransition } from "@/components/ui/PageTransition";
import { CustomCursor } from "@/components/ui/CustomCursor";

export default function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <PageTransition>{children}</PageTransition>
      <WhatsAppButton />
      <ScrollToTopButton />
      <CustomCursor />
    </>
  );
}
