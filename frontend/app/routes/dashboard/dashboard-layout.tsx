import React, { useState } from "react";
import { Navigate, Outlet } from "react-router";
import { useAuth } from "@/provider/auth-context";
import { SidebarComponent } from "@/components/layout/sidebar-component";
import { Header } from "@/components/layout/header";
import type { Workspace } from "@/types";

const DashboardLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);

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
    <div className="flex min-h-screen">
      <SidebarComponent currentWorkspace={currentWorkspace} />
      <div className="flex-1 flex flex-col">
        <Header
          onWorkspaceSelected={(ws) => setCurrentWorkspace(ws)}
          selectedWorkspace={currentWorkspace}
          onCreateWorkspace={() => setIsCreatingWorkspace(true)}
        />
        <main className="flex-1 p-4 md:p-6 bg-muted/40">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
