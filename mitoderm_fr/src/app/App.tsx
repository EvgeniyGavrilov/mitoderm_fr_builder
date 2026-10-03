import { LoginOverlay } from "@app/auth/LoginOverlay";
import { AgentChat } from "@app/agent/AgentChat";
import { RouterProvider } from "react-router";
import { router } from "@app/routes";
import { LanguageProvider } from "@i18n/i18n";

export default function App() {
  return (
    <LanguageProvider>
      <RouterProvider router={router} />
      {import.meta.env.DEV && import.meta.env.MODE === "versions" && <><LoginOverlay /><AgentChat /></>}
    </LanguageProvider>
  );
}
