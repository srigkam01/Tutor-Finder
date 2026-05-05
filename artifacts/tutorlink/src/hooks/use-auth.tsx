import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetCurrentUser,
  getGetCurrentUserQueryKey,
  type User,
} from "@workspace/api-client-react";

interface AuthModalState {
  open: boolean;
  /** What action prompted the modal — used in the modal header copy. */
  reason?: "contact" | "review" | "default";
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  refresh: () => void;
  signOut: () => Promise<void>;
  /** Open the sign-in modal. Returns nothing — caller should re-check `user` on success. */
  openSignIn: (reason?: AuthModalState["reason"]) => void;
  /** Internal: closes modal */
  closeSignIn: () => void;
  modal: AuthModalState;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<AuthModalState>({ open: false });

  const { data, isLoading } = useGetCurrentUser({
    query: {
      queryKey: getGetCurrentUserQueryKey(),
      staleTime: 60_000,
      retry: false,
    },
  });

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
  }, [queryClient]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    queryClient.invalidateQueries();
  }, [queryClient]);

  const openSignIn = useCallback((reason?: AuthModalState["reason"]) => {
    setModal({ open: true, reason: reason ?? "default" });
  }, []);

  const closeSignIn = useCallback(() => setModal({ open: false }), []);

  const value: AuthContextValue = {
    user: (data?.user ?? null) as User | null,
    isLoading,
    refresh,
    signOut,
    openSignIn,
    closeSignIn,
    modal,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Convenience: returns true when current user owns the given tutor profile. */
export function useIsTutorOwner(tutorId: number | null | undefined): boolean {
  const { user } = useAuth();
  if (!user || !tutorId) return false;
  return user.ownedTutorId === tutorId;
}
