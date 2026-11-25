"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { WorkspaceDTO } from "@/lib/types";

type WorkspaceContextValue = {
  workspaces: WorkspaceDTO[];
  selectedId: string;
  selectedWorkspace: WorkspaceDTO | null;
  setSelectedId: (id: string) => void;
  connectionsHref: string;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const ALL_WORKSPACES = "ALL";

export function WorkspaceProvider({
  workspaces,
  children,
}: {
  workspaces: WorkspaceDTO[];
  children: React.ReactNode;
}) {
  const [selectedId, setSelected] = useState(ALL_WORKSPACES);

  useEffect(() => {
    const stored = localStorage.getItem("autopost-workspace");
    if (stored && (stored === ALL_WORKSPACES || workspaces.some((w) => w.id === stored))) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore last workspace after mount
      setSelected(stored);
    }
  }, [workspaces]);

  const setSelectedId = (id: string) => {
    setSelected(id);
    localStorage.setItem("autopost-workspace", id);
  };

  const value = useMemo<WorkspaceContextValue>(() => {
    const selectedWorkspace =
      workspaces.find((w) => w.id === selectedId) ?? null;
    const connectionWorkspaceId =
      selectedId !== ALL_WORKSPACES ? selectedId : workspaces[0]?.id;
    return {
      workspaces,
      selectedId,
      selectedWorkspace,
      setSelectedId,
      connectionsHref: connectionWorkspaceId
        ? `/workspaces/${connectionWorkspaceId}/connections`
        : "/workspaces",
    };
  }, [workspaces, selectedId]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace harus dipakai di dalam WorkspaceProvider");
  return context;
}
