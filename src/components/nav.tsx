import { UserButton } from "@clerk/nextjs";
import Link from "next/link";

export function Nav() {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/dashboard" className="text-base font-semibold tracking-tight">
          NameSync
        </Link>
        <UserButton afterSignOutUrl="/" />
      </div>
    </header>
  );
}
