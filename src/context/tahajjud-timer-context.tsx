import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import * as Notifications from "expo-notifications";

import { useAuth } from "@/context/auth";
import i18n from "@/i18n";

const STORAGE_KEY = "@tahajjud_active_timer";
const BG_NOTIF_ID = "tahajjud-bg-running";
const FAJR_NOTIF_ID = "tahajjud-fajr-stop";
const FAJR_CHECK_INTERVAL_MS = 30_000;

type StoredTimer = {
  status?: "running" | "stopped"; // absent on old records = "running"
  startedAt: number;
  dateKey: string;
  configId: string;
  categoryId: string;
  fajrMs: number;
  // only present when status === "stopped"
  durationSeconds?: number;
  stoppedByFajr?: boolean;
};

export type RunningTimer = {
  status: "running";
  startedAt: number;
  dateKey: string;
  configId: string;
  categoryId: string;
  fajrMs: number;
};

export type StoppedTimer = {
  status: "stopped";
  durationSeconds: number;
  stoppedByFajr: boolean;
  dateKey: string;
  configId: string;
  categoryId: string;
};

export type TimerStatus = { status: "idle" } | RunningTimer | StoppedTimer;

type StartParams = {
  configId: string;
  categoryId: string;
  dateKey: string;
  fajrMs: number;
};

type TahajjudTimerContextValue = {
  timerStatus: TimerStatus;
  startTimer: (params: StartParams) => Promise<void>;
  stopTimer: () => void;
  cancelTimer: () => void;
  clearStopped: () => void;
};

const TahajjudTimerContext = createContext<TahajjudTimerContextValue>({
  timerStatus: { status: "idle" },
  startTimer: async () => {},
  stopTimer: () => {},
  cancelTimer: () => {},
  clearStopped: () => {},
});

export function useTahajjudTimer() {
  return useContext(TahajjudTimerContext);
}

function buildStoppedFromStored(stored: StoredTimer): StoppedTimer {
  const durationSeconds = Math.max(
    0,
    Math.floor((stored.fajrMs - stored.startedAt) / 1000),
  );
  return {
    status: "stopped",
    durationSeconds,
    stoppedByFajr: true,
    dateKey: stored.dateKey,
    configId: stored.configId,
    categoryId: stored.categoryId,
  };
}

async function clearNotifications() {
  await Notifications.cancelScheduledNotificationAsync(FAJR_NOTIF_ID).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(BG_NOTIF_ID).catch(() => {});
}

export function TahajjudTimerProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [timerStatus, setTimerStatus] = useState<TimerStatus>({ status: "idle" });

  // Ref for stale-closure-safe reads inside callbacks — updated in effect (not render)
  const timerStatusRef = useRef<TimerStatus>({ status: "idle" });
  useEffect(() => {
    timerStatusRef.current = timerStatus;
  });

  // A timer belongs to whoever started it: signing out ends it, so it neither sits on the
  // sign-in screen nor turns up in the next account.
  // Starting with no connection also has no token yet, and is not a sign-out.
  const { accessToken, isLoading, isOffline } = useAuth();
  const signedOut = !isLoading && !isOffline && !accessToken;
  const active = timerStatus.status !== "idle";
  useEffect(() => {
    if (!signedOut || !active) return;
    clearNotifications();
    AsyncStorage.removeItem(STORAGE_KEY)
      .catch(() => {})
      .finally(() => setTimerStatus({ status: "idle" }));
  }, [signedOut, active]);

  // Load persisted timer on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const stored = JSON.parse(raw) as StoredTimer;

        if (stored.status === "stopped") {
          // Restore a previously stopped (unlogged) session
          setTimerStatus({
            status: "stopped",
            durationSeconds: stored.durationSeconds ?? 0,
            stoppedByFajr: stored.stoppedByFajr ?? false,
            dateKey: stored.dateKey,
            configId: stored.configId,
            categoryId: stored.categoryId,
          });
          return;
        }

        // Treat absent status field as "running" (backward compat with old records)
        if (Date.now() >= stored.fajrMs) {
          const stopped = buildStoppedFromStored(stored);
          setTimerStatus(stopped);
          AsyncStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              ...stored,
              status: "stopped",
              durationSeconds: stopped.durationSeconds,
              stoppedByFajr: true,
            } satisfies StoredTimer),
          ).catch(() => {});
          clearNotifications();
        } else {
          setTimerStatus({
            status: "running",
            startedAt: stored.startedAt,
            dateKey: stored.dateKey,
            configId: stored.configId,
            categoryId: stored.categoryId,
            fajrMs: stored.fajrMs,
          });
        }
      })
      .catch(() => {});
  }, []);

  // Fajr auto-stop check (only while running; setState is inside callback — OK)
  const runningFajrMs = timerStatus.status === "running" ? timerStatus.fajrMs : 0;

  useEffect(() => {
    if (timerStatus.status !== "running") return;

    const interval = setInterval(() => {
      const state = timerStatusRef.current;
      if (state.status !== "running" || Date.now() < state.fajrMs) return;

      const durationSeconds = Math.max(0, Math.floor((state.fajrMs - state.startedAt) / 1000));
      setTimerStatus({
        status: "stopped",
        durationSeconds,
        stoppedByFajr: true,
        dateKey: state.dateKey,
        configId: state.configId,
        categoryId: state.categoryId,
      });
      AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          status: "stopped",
          startedAt: state.startedAt,
          dateKey: state.dateKey,
          configId: state.configId,
          categoryId: state.categoryId,
          fajrMs: state.fajrMs,
          durationSeconds,
          stoppedByFajr: true,
        } satisfies StoredTimer),
      ).catch(() => {});
      clearNotifications();
    }, FAJR_CHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [timerStatus.status, runningFajrMs]);

  // AppState: fire background notification, check Fajr on resume
  useEffect(() => {
    const sub = AppState.addEventListener("change", async (next: AppStateStatus) => {
      if (next === "background") {
        const state = timerStatusRef.current;
        if (state.status === "running") {
          await Notifications.scheduleNotificationAsync({
            identifier: BG_NOTIF_ID,
            content: {
              title: i18n.t("questionnaire.tahajjud.timerRunning"),
              body: i18n.t("questionnaire.tahajjud.notifReturn"),
            },
            trigger: null,
          }).catch(() => {});
        }
      } else if (next === "active") {
        await Notifications.cancelScheduledNotificationAsync(BG_NOTIF_ID).catch(() => {});
        const state = timerStatusRef.current;
        if (state.status === "running" && Date.now() >= state.fajrMs) {
          const durationSeconds = Math.max(0, Math.floor((state.fajrMs - state.startedAt) / 1000));
          setTimerStatus({
            status: "stopped",
            durationSeconds,
            stoppedByFajr: true,
            dateKey: state.dateKey,
            configId: state.configId,
            categoryId: state.categoryId,
          });
          await AsyncStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              status: "stopped",
              startedAt: state.startedAt,
              dateKey: state.dateKey,
              configId: state.configId,
              categoryId: state.categoryId,
              fajrMs: state.fajrMs,
              durationSeconds,
              stoppedByFajr: true,
            } satisfies StoredTimer),
          ).catch(() => {});
          await clearNotifications();
        }
      }
    });
    return () => sub.remove();
  }, []);

  async function startTimer({ configId, categoryId, dateKey, fajrMs }: StartParams) {
    const startedAt = Date.now();
    const stored: StoredTimer = { status: "running", startedAt, dateKey, configId, categoryId, fajrMs };
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored)).catch(() => {});

    if (fajrMs > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        identifier: FAJR_NOTIF_ID,
        content: {
          title: i18n.t("questionnaire.tahajjud.notifEndedAtFajr"),
          body: i18n.t("questionnaire.tahajjud.notifLogTime"),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(fajrMs),
        },
      }).catch(() => {});
    }

    setTimerStatus({ status: "running", startedAt, dateKey, configId, categoryId, fajrMs });
  }

  function stopTimer() {
    const state = timerStatusRef.current;
    if (state.status !== "running") return;
    const durationSeconds = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
    setTimerStatus({
      status: "stopped",
      durationSeconds,
      stoppedByFajr: false,
      dateKey: state.dateKey,
      configId: state.configId,
      categoryId: state.categoryId,
    });
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        status: "stopped",
        startedAt: state.startedAt,
        dateKey: state.dateKey,
        configId: state.configId,
        categoryId: state.categoryId,
        fajrMs: state.fajrMs,
        durationSeconds,
        stoppedByFajr: false,
      } satisfies StoredTimer),
    ).catch(() => {});
    clearNotifications();
  }

  function cancelTimer() {
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    clearNotifications();
    setTimerStatus({ status: "idle" });
  }

  function clearStopped() {
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    setTimerStatus({ status: "idle" });
  }

  const contextValue = useMemo(
    () => ({ timerStatus, startTimer, stopTimer, cancelTimer, clearStopped }),
    [timerStatus], // functions read timerStatusRef.current — no closure over timerStatus
  );

  return (
    <TahajjudTimerContext.Provider value={contextValue}>
      {children}
    </TahajjudTimerContext.Provider>
  );
}
