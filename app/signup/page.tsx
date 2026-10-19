import { redirect } from "next/navigation";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import SignupForm from "./SignupForm";

export default async function SignupPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect("/");

  return (
    <main className="grid min-h-screen place-items-center bg-zinc-50 px-5 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm">
        <Link href="/login" aria-label="Convene sign in"><Brand compact /></Link>
        <h1 className="mt-5 text-2xl font-semibold text-zinc-900">Create your account</h1>
        <p className="mt-2 text-sm text-zinc-600">Set up your profile and private starting location.</p>
        <SignupForm />
        <p className="mt-5 text-center text-sm text-zinc-600">
          Already have an account? <Link href="/login" className="font-medium text-blue-700 underline">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
