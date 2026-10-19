import { redirect } from "next/navigation";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import AuthForm from "./AuthForm";

export default async function LoginPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect("/");

  return (
    <main className="grid min-h-screen place-items-center bg-zinc-50 px-5 py-10">
      <section className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm">
        <Link href="/" aria-label="Convene home"><Brand compact /></Link>
        <h1 className="mt-5 text-2xl font-semibold text-zinc-900">Welcome back</h1>
        <p className="mt-2 text-sm text-zinc-600">Sign in to manage your meetings and friends.</p>
        <AuthForm mode="login" />
        <p className="mt-5 text-center text-sm text-zinc-600">
          New to Convene? <Link href="/signup" className="font-medium text-blue-700 underline">Create an account</Link>
        </p>
      </section>
    </main>
  );
}
