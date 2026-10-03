import { LogoutShortcut } from "@app/auth/LogoutShortcut";
import { LoginOverlay } from "@app/auth/LoginOverlay";
import { AuthenticatedAgentChat } from "@app/agent/AuthenticatedAgentChat";
import { RouterProvider } from "react-router";
import { router } from "@app/routes";
import { LanguageProvider } from "@i18n/i18n";

export default function App() {
  return (
    <LanguageProvider>
      <RouterProvider router={router} />
      {import.meta.env.DEV && import.meta.env.MODE === "versions" && <><LogoutShortcut /><LoginOverlay /><AuthenticatedAgentChat /></>}
    </LanguageProvider>
  );
}
