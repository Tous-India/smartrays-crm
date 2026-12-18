import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { ConfigProvider, App as AntApp } from "antd";
import router from "./routes/router";
import antdTheme from "./theme/antdTheme";
import useSessionStore from "./store/sessionStore";
import { registerServiceWorker, syncSubscription } from "./modules/notification/pushSubscription";
import UpdateAvailableBar from "./modules/pwa/UpdateAvailableBar";

// The whole look comes from one place: theme/tokens.js → theme/antdTheme.js
// (Ant components) and styles/index.css @theme (Tailwind). See
// .context/design-system.md.

function App() {
  const initializeSession = useSessionStore((state) => state.initializeSession);

  // Runs once on app load: the DB (via GET /auth/me), never a decoded JWT,
  // is the single source of truth for who's logged in (§4.1) — the token
  // itself lives in an httpOnly cookie the JS layer can't read anyway.
  useEffect(() => {
    initializeSession();

    // §6.7 — registering the worker prompts for NOTHING; the permission
    // prompt is deferred to the Settings toggle. `syncSubscription` re-sends
    // a subscription the browser rotated behind our back, which would
    // otherwise sit dead on the server until a push 410'd it away.
    registerServiceWorker().then(() => syncSubscription());
  }, [initializeSession]);

  return (
    <ConfigProvider theme={antdTheme}>
      {/* Without this, every static `message.xxx()`/`notification.xxx()` call
          across the app (imported directly from "antd", not via a hook) fails
          to render at all under this custom theme — not just the console's
          "Static function can not consume context" warning, an actual silent
          failure. Found 2026-07-31 while diagnosing a reported "Deactivate
          does nothing" bug: the guard rejection's `message.error(...)` call
          fired and got the right text, but zero toast ever reached the DOM. */}
      <AntApp>
        <RouterProvider router={router} />
        <UpdateAvailableBar />
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
