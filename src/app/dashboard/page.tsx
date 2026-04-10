import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ensureWorkspace } from "@/lib/workspace";

export default async function DashboardPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const user = await currentUser();
  const firstName = user?.firstName ?? "there";
  const displayName = user?.firstName ?? user?.emailAddresses?.[0]?.emailAddress ?? "User";

  const { workspaceName, role } = await ensureWorkspace(userId, displayName);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Welcome, {firstName}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Workspace: <span className="font-medium text-gray-700">{workspaceName}</span>
          <span className="ml-2 inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
            {role}
          </span>
        </p>
      </div>

      <div className="rounded-lg border border-dashed border-gray-300 bg-white p-12 text-center">
        <p className="text-sm text-gray-400">
          Naming rules and tokens will appear here.
        </p>
      </div>
    </div>
  );
}
