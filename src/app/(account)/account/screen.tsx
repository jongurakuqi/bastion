import AccountScreen from "@/components/account/AccountScreen";
import { accountOverview } from "@/server/account-view";

type Section = "home" | "personal" | "security" | "privacy";

export default async function AccountView({ section }: { section: Section }) {
  const initial = await accountOverview();
  return <AccountScreen section={section} initial={initial} />;
}
