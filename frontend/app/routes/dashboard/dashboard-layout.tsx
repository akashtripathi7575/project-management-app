import { useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "@/provider/auth-context";
import { SidebarComponent } from "@/components/layout/sidebar-component";
import { Header } from "@/components/layout/header";
import {
  WorkspaceProvider,
} from "@/provider/workspace-context";
import { useWorkspace } from "@/provider/workspace-context";
import { CreateWorkspaceDialog } from "@/components/create-workspace-dialog";
import { getCurrentDestination } from "@/lib/navigation";

const DashboardContent = () => {
  const { selectedWorkspace } = useWorkspace();
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);

  return (
    <div className="flex min-h-screen">
      <SidebarComponent currentWorkspace={selectedWorkspace} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onCreateWorkspace={() => setIsCreatingWorkspace(true)}
        />
        <main className="flex-1 bg-muted/40 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
      <CreateWorkspaceDialog
        open={isCreatingWorkspace}
        onOpenChange={setIsCreatingWorkspace}
      />
    </div>
  );
};

const DashboardLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p role="status" className="text-muted-foreground">Connecting to FlowDesk. The free server may take up to two minutes to wake up.</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const destination = getCurrentDestination(location.pathname, location.search);
    return (
      <Navigate
        to={`/sign-in?redirect=${encodeURIComponent(destination)}`}
        replace
      />
    );
  }

  return (
    <WorkspaceProvider>
      <DashboardContent />
    </WorkspaceProvider>
  );
};

export default DashboardLayout;
