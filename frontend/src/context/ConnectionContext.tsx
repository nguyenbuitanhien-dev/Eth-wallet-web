import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  type ConnectionStatus,
  getReadableApiErrorMessage,
  health,
  registerConnectionListener,
} from "../lib/api";

const RECONNECT_INTERVAL_MS = 5_000;

export interface ConnectionContextValue {
  status: ConnectionStatus;
  chainId: string | undefined;
  healthError: string | null;
  retryHealth: () => Promise<void>;
}

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

export interface ConnectionProviderProps {
  children: ReactNode;
}

export function ConnectionProvider({ children }: ConnectionProviderProps) {
  const [status, setStatus] = useState<ConnectionStatus>("loading");
  const [chainId, setChainId] = useState<string | undefined>(undefined);
  const [healthError, setHealthError] = useState<string | null>(null);
  const isCheckingRef = useRef<boolean>(false);

  const runHealthCheck = useCallback(
    async (showLoading: boolean): Promise<void> => {
      if (isCheckingRef.current) {
        return;
      }

      isCheckingRef.current = true;
      if (showLoading) {
        setStatus("loading");
        setHealthError(null);
      }

      try {
        const result = await health();
        setChainId(result.chainId);
        setStatus("connected");
        setHealthError(null);
      } catch (error: unknown) {
        setChainId(undefined);
        setStatus("error");
        setHealthError(getReadableApiErrorMessage(error));
      } finally {
        isCheckingRef.current = false;
      }
    },
    []
  );

  const retryHealth = useCallback(async (): Promise<void> => {
    await runHealthCheck(true);
  }, [runHealthCheck]);

  useEffect(() => {
    const unsubscribe = registerConnectionListener((update) => {
      setStatus(update.status);
      if (update.chainId !== undefined) {
        setChainId(update.chainId);
      } else if (update.status === "error") {
        setChainId(undefined);
      }
      if (update.errorMessage !== undefined) {
        setHealthError(update.errorMessage);
      }
    });

    void runHealthCheck(true);

    return unsubscribe;
  }, [runHealthCheck]);

  useEffect(() => {
    if (status !== "error") {
      return;
    }

    const intervalId = window.setInterval(() => {
      void runHealthCheck(false);
    }, RECONNECT_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [status, runHealthCheck]);

  return (
    <ConnectionContext.Provider
      value={{
        status,
        chainId,
        healthError,
        retryHealth,
      }}
    >
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection(): ConnectionContextValue {
  const ctx = useContext(ConnectionContext);
  if (!ctx) {
    throw new Error(
      "useConnection phải được sử dụng bên trong ConnectionProvider."
    );
  }
  return ctx;
}
