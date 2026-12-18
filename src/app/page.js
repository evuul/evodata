// Pick the first public or pending view without exposing a session token to the browser.
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@/lib/authSession";
import HomeClient from "./HomeClient";

export default async function Home() {
  const hasSessionCookie = Boolean((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  return <HomeClient hasSessionCookie={hasSessionCookie} />;
}
