import { useUI } from "../../shared/context/workspace";

import { Team } from "../team/operators";
import { PersonalSettings } from "../settings/personal-settings";
import Dashboard from "../reports/dashboard";
import { SupportChat } from "../support/support-chat";
import { AdminChat } from "../support/support-desk";
import { Records } from "../records/records";
import { AskAI } from "../assistant/ask-ai";
import { Till } from "../cash-register/till";
import { Admin } from "../platform/internal-models";
import { Configuration } from "../settings/configuration";
import { Access } from "../settings/members";

export function WorkspacePage({ messageChat }: { messageChat: string }) {
  const { s, page } = useUI();
  switch (page) {
    case "home":
    case "reports":
      return <Dashboard report={page === "reports"} />;
    case "chat":
      return s.platformAdmin ? (
        <AdminChat
          key={messageChat}
          company={messageChat || (s.org.founder ? undefined : s.org.id)}
        />
      ) : (
        <SupportChat key={s.org.id} id={s.org.id} />
      );
    case "till":
      return <Till />;
    case "admin":
      return <Admin />;
    case "profiles":
      return <Team />;
    case "settings":
      return s.operator ? (
        <PersonalSettings />
      ) : (
        <Configuration key={s.revision} />
      );
    case "access":
      return <Access />;
    case "ai":
      return <AskAI />;
    default:
      return <Records kind={page} />;
  }
}
