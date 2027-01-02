import { redirect } from "next/navigation";

/** Account creation starts on the front door. */
export default function RegisterPage() {
  redirect("/sign-in");
}
