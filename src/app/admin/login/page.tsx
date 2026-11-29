import { redirect } from "next/navigation";
import { currentUser } from "@/lib/admin/auth";
import { LoginForm } from "@/components/admin/LoginForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin login | Casa Bombora",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  if (currentUser()) redirect("/admin");
  return (
    <main className="flex min-h-screen items-center justify-center bg-alabaster px-4">
      <div className="w-full max-w-sm rounded-2xl border border-gunmetal/10 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <p className="font-serif text-2xl text-gunmetal">Casa Bombora</p>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-gunmetal/50">Sales admin</p>
        </div>
        <LoginForm googleEnabled={!!process.env.NEXT_PUBLIC_FIREBASE_API_KEY} />
      </div>
    </main>
  );
}
