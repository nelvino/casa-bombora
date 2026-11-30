import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/admin/auth";
import { listProjects } from "@/lib/admin/store";
import { phaseAlerts } from "@/lib/admin/calc";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { NotificationsBell } from "@/components/admin/NotificationsBell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sales admin | Casa Bombora",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = currentUser();
  if (!user) redirect("/admin/login");

  const all = await listProjects();
  // Archived projects are dead proposals — their deadlines shouldn't alert.
  const notifications = all
    .filter((p) => p.status !== "archived")
    .flatMap((p) =>
      phaseAlerts(p).map((a) => ({
        projectId: p.id,
        projectName: p.projectName,
        phaseName: a.phase.name,
        kind: a.kind,
        daysOverdue: a.daysOverdue,
        daysUntil: a.daysUntil,
      })),
    )
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.daysUntil - b.daysUntil);

  return (
    <div id="admin-panel" className="min-h-screen bg-alabaster">
      <header className="sticky top-0 z-40 border-b border-gunmetal/10 bg-alabaster/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/admin" className="flex items-baseline gap-2">
            <span className="font-serif text-lg text-gunmetal">Casa Bombora</span>
            <span className="text-[11px] uppercase tracking-[0.2em] text-blue-green">
              Sales admin
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <NotificationsBell items={notifications} />
            <span className="hidden text-sm text-gunmetal/60 sm:block">{user.email}</span>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
