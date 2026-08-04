import type { Workspace } from "@/types";
import { useWorkspacesQuery } from "@/hooks/use-workspaces";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const SELECTED_WORKSPACE_STORAGE_KEY = "flowdesk:selected-workspace";

export const resolveSelectedWorkspaceId = (
  workspaces: Workspace[],
  preferredWorkspaceId: string | null,
) => {
  if (
    preferredWorkspaceId &&
    workspaces.some((workspace) => workspace._id === preferredWorkspaceId)
  ) {
    return preferredWorkspaceId;
  }

  return workspaces[0]?._id ?? null;
};

interface WorkspaceContextValue {
  workspaces: Workspace[];
  selectedWorkspace: Workspace | null;
  selectedWorkspaceId: string | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  selectWorkspace: (workspace: Workspace | string) => void;
  handleWorkspaceDeleted: (workspaceId: string) => void;
  retryWorkspaces: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(
  undefined,
);

export const WorkspaceProvider = ({ children }: { children: ReactNode }) => {
  const workspacesQuery = useWorkspacesQuery();
  const workspaces = workspacesQuery.data?.workspaces ?? [];
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(
    null,
  );
  const [hasRestoredSelection, setHasRestoredSelection] = useState(false);

  useEffect(() => {
    if (workspacesQuery.isLoading || hasRestoredSelection) return;

    const persistedWorkspaceId = localStorage.getItem(
      SELECTED_WORKSPACE_STORAGE_KEY,
    );
    setSelectedWorkspaceId(
      resolveSelectedWorkspaceId(workspaces, persistedWorkspaceId),
    );
    setHasRestoredSelection(true);
  }, [hasRestoredSelection, workspaces, workspacesQuery.isLoading]);

  useEffect(() => {
    if (!hasRestoredSelection) return;

    const nextWorkspaceId = resolveSelectedWorkspaceId(
      workspaces,
      selectedWorkspaceId,
    );

    if (nextWorkspaceId !== selectedWorkspaceId) {
      setSelectedWorkspaceId(nextWorkspaceId);
    }

    if (nextWorkspaceId) {
      localStorage.setItem(SELECTED_WORKSPACE_STORAGE_KEY, nextWorkspaceId);
    } else {
      localStorage.removeItem(SELECTED_WORKSPACE_STORAGE_KEY);
    }
  }, [hasRestoredSelection, selectedWorkspaceId, workspaces]);

  const selectWorkspace = useCallback((workspace: Workspace | string) => {
    const workspaceId = typeof workspace === "string" ? workspace : workspace._id;
    setSelectedWorkspaceId(workspaceId);
    localStorage.setItem(SELECTED_WORKSPACE_STORAGE_KEY, workspaceId);
  }, []);

  const handleWorkspaceDeleted = useCallback(
    (workspaceId: string) => {
      if (selectedWorkspaceId !== workspaceId) return;

      const nextWorkspaceId =
        workspaces.find((workspace) => workspace._id !== workspaceId)?._id ?? null;
      setSelectedWorkspaceId(nextWorkspaceId);

      if (nextWorkspaceId) {
        localStorage.setItem(SELECTED_WORKSPACE_STORAGE_KEY, nextWorkspaceId);
      } else {
        localStorage.removeItem(SELECTED_WORKSPACE_STORAGE_KEY);
      }
    },
    [selectedWorkspaceId, workspaces],
  );

  const selectedWorkspace = useMemo(
    () =>
      workspaces.find((workspace) => workspace._id === selectedWorkspaceId) ??
      null,
    [selectedWorkspaceId, workspaces],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      workspaces,
      selectedWorkspace,
      selectedWorkspaceId,
      isLoading: workspacesQuery.isLoading || !hasRestoredSelection,
      isError: workspacesQuery.isError,
      error: workspacesQuery.error,
      selectWorkspace,
      handleWorkspaceDeleted,
      retryWorkspaces: () => {
        void workspacesQuery.refetch();
      },
    }),
    [
      handleWorkspaceDeleted,
      hasRestoredSelection,
      selectWorkspace,
      selectedWorkspace,
      selectedWorkspaceId,
      workspaces,
      workspacesQuery.error,
      workspacesQuery.isError,
      workspacesQuery.isLoading,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }

  return context;
};
