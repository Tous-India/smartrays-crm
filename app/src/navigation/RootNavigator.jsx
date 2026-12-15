import { useEffect, useRef, useState } from "react";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import BootSplash from "react-native-bootsplash";
import useSessionStore, { SESSION_STATUS } from "../store/sessionStore";
import { FIELD_APP_ROLES, ROLES } from "../constants/roles.constants";
import { restoreSession } from "../modules/auth/session.service";
import AuthNavigator from "./AuthNavigator";
import EmployeeNavigator from "./EmployeeNavigator";
import ManagerNavigator from "./ManagerNavigator";
import SplashScreen from "../modules/auth/screens/SplashScreen";
import SetPasswordScreen from "../modules/auth/screens/SetPasswordScreen";
import UnsupportedRoleScreen from "../modules/auth/screens/UnsupportedRoleScreen";
import PushNotice from "../components/PushNotice";
import UpdateNotice from "../components/UpdateNotice";
import usePushMessages from "../modules/push/usePushMessages";
import { navigateForNotification } from "../modules/push/pushNavigation";
import FeedbackHost from "../feedback/FeedbackHost";
import { loadVoiceSetting } from "../feedback/feedback";
import { loadLanguage, useLanguage } from "../i18n";

/**
 * Picks the navigator from the session store, and nothing else. The store is
 * written by session.service.js (launch restore, sign in, sign out) and by
 * the API client when a refresh fails — every route into "signed out" ends
 * up here without a screen having to navigate anywhere.
 *
 * Role → stack is the ONLY role logic in the app. What a role may do inside
 * its stack is the server's answer (`GET /users/me/permissions`), never a
 * copy of the matrix held here.
 *
 * `navigationRef` is how a tapped push notification navigates from outside
 * any screen (STEP 4); PushNotice is the in-app banner for one that arrived
 * while the app was open.
 *
 * The launch splash (react-native-bootsplash) is up from the activity's very
 * first frame — the brand background and logo, no white flash — and is
 * hidden HERE, once the session restore has answered, not when React mounts:
 * a signed-in user goes from the splash straight to their own screen without
 * the login screen flashing past. It fades out.
 *
 * Language (2026-12-08): the saved language and the spoken-confirmation
 * setting are read before the splash goes. A language change re-mounts the
 * navigation tree (keyed by the language) on the route it was on, so every
 * screen redraws in the new language.
 */
export const navigationRef = createNavigationContainerRef();

// Admin (2026-10-23) gets the manager's app — the Team tab shows everyone,
// because the server lets an admin see everyone — plus the full complaints
// list and assigning, which follow permissions, not role.
export function navigatorForRole(role) {
  // Sales associates (2026-10-23): the employee screens — check-in,
  // tracking, services, leave, Me. Their leads and customers stay on the web.
  // The accountant (2026-12-11) too: check-in, leave, payslips, and the
  // money screens their permissions allow (from Me).
  if (FIELD_APP_ROLES.includes(role)) {
    return <EmployeeNavigator />;
  }

  if (role === ROLES.MANAGER || role === ROLES.ADMIN) {
    return <ManagerNavigator />;
  }

  return <UnsupportedRoleScreen />;
}

/** What a signed-in person sees: their own password first, when it is still due (2026-12-15). */
export function screensForUser(user) {
  return user?.mustChangePassword === true ? <SetPasswordScreen /> : navigatorForRole(user?.role);
}

function RootNavigator() {
  const status = useSessionStore((state) => state.status);
  const user = useSessionStore((state) => state.user);

  const isReady = status === SESSION_STATUS.SIGNED_IN && user?.mustChangePassword !== true;

  const language = useLanguage();
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const navigationState = useRef(undefined);

  useEffect(() => {
    restoreSession();
    Promise.all([loadLanguage(), loadVoiceSetting()]).finally(() => setSettingsLoaded(true));
  }, []);

  // The route kept for a language change belongs to one session's navigator.
  useEffect(() => {
    navigationState.current = undefined;
  }, [status, user?.role, isReady]);

  // Once, on the first answer the restore gives — whatever that answer is.
  const splashHidden = useRef(false);

  useEffect(() => {
    if (splashHidden.current || status === SESSION_STATUS.RESTORING || !settingsLoaded) {
      return;
    }

    splashHidden.current = true;
    BootSplash.hide({ fade: true }).catch(() => {});
  }, [status, settingsLoaded]);

  usePushMessages(navigationRef, isReady);

  if (status === SESSION_STATUS.RESTORING || !settingsLoaded) {
    return <SplashScreen />;
  }

  if (status === SESSION_STATUS.UNREACHABLE) {
    return <SplashScreen unreachable onRetry={restoreSession} />;
  }

  return (
    <>
      <NavigationContainer
        key={language}
        ref={navigationRef}
        initialState={navigationState.current}
        onStateChange={(state) => {
          navigationState.current = state;
        }}
      >
        {status === SESSION_STATUS.SIGNED_IN ? screensForUser(user) : <AuthNavigator />}
        {isReady ? <PushNotice onOpen={(data) => navigateForNotification(navigationRef, data)} /> : null}
      </NavigationContainer>
      <UpdateNotice />
      <FeedbackHost />
    </>
  );
}

export default RootNavigator;
