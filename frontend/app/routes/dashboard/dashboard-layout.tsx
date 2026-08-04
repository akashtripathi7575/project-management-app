import { useState } from "react";
import { Navigate, Outlet } from "react-router";
import { useAuth } from "@/provider/auth-context";
import { SidebarComponent } from "@/components/layout/sidebar-component";
import { Header } from "@/components/layout/header";
import {
  WorkspaceProvider,
} from "@/provider/workspace-context";
import { useWorkspace } from "@/provider/workspace-context";
import { CreateWorkspaceDialog } from "@/components/create-workspace-dialog";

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

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" />;
  }

  return (
    <WorkspaceProvider>
      <DashboardContent />
    </WorkspaceProvider>
  );
};

export default DashboardLayout;
