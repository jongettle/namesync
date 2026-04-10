import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function Home() {
  const { userId } = await auth();

  if (userId) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold tracking-tight">NameSync</h1>
      <p className="text-lg text-gray-500 text-center max-w-md">
        Naming convention manager for your team. Stop guessing what to call things.
      </p>
      <div className="flex gap-4">
        <Link
          href="/sign-up"
          className="rounded-md bg-black px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 transition-colors"
        >
          Get started
        </Link>
        <Link
          href="/sign-in"
          className="rounded-md border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
