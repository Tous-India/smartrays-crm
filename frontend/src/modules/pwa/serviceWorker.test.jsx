import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { __resetForTests, registerAppWorker } from "./serviceWorker";
import UpdateAvailableBar from "./UpdateAvailableBar";

function fakeWorker() {
  const listeners = {};
  return { state: "installing", postMessage: vi.fn(), addEventListener: (t, fn) => (listeners[t] = fn), fire: (t) => listeners[t]?.() };
}

function stub({ controller = {}, waiting = null } = {}) {
  const regListeners = {};
  const reg = { waiting, installing: null, update: vi.fn().mockResolvedValue(), addEventListener: (t, fn) => (regListeners[t] = fn), fire: (t) => regListeners[t]?.() };
  const swListeners = {};
  vi.stubGlobal("navigator", {
    ...navigator,
    serviceWorker: { controller, register: vi.fn().mockResolvedValue(reg), addEventListener: (t, fn) => (swListeners[t] = fn), fire: (t) => swListeners[t]?.() },
  });
  return reg;
}

beforeEach(() => __resetForTests());
afterEach(() => vi.unstubAllGlobals());

describe("Update available — Reload", () => {
  it("shows nothing when no new build is waiting", async () => {
    stub();
    render(<UpdateAvailableBar />);
    await act(() => registerAppWorker());
    expect(screen.queryByTestId("update-bar")).toBeNull();
  });

  it("shows the bar when a new build is already waiting", async () => {
    stub({ waiting: fakeWorker() });
    render(<UpdateAvailableBar />);
    await act(() => registerAppWorker());
    expect(screen.getByTestId("update-bar")).toHaveTextContent("Update available");
  });

  it("shows the bar when a new build finishes installing, and Reload hands over to it", async () => {
    const reg = stub();
    render(<UpdateAvailableBar />);
    await act(() => registerAppWorker());
    const worker = fakeWorker();
    reg.installing = worker;
    act(() => reg.fire("updatefound"));
    worker.state = "installed";
    reg.waiting = worker;
    act(() => worker.fire("statechange"));
    expect(screen.getByTestId("update-bar")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("update-bar-reload"));
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("first visit (no older worker in control): a newly installed worker is not an update", async () => {
    const reg = stub({ controller: null });
    render(<UpdateAvailableBar />);
    await act(() => registerAppWorker());
    const worker = fakeWorker();
    reg.installing = worker;
    act(() => reg.fire("updatefound"));
    worker.state = "installed";
    act(() => worker.fire("statechange"));
    expect(screen.queryByTestId("update-bar")).toBeNull();
  });

  it("never breaks startup when registration fails", async () => {
    stub();
    navigator.serviceWorker.register.mockRejectedValue(new Error("blocked"));
    await expect(registerAppWorker()).resolves.toBeNull();
  });
});
