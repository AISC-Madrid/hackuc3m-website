import { connection } from "next/server";
import { readContent } from "@/lib/content";
import { leerWeb } from "@/lib/empresas-db";
import Landing from "./(landing)/landing";

export default async function Home() {
  await connection();
  const [event, web] = await Promise.all([readContent(), leerWeb()]);
  return <Landing event={event} web={web} />;
}
