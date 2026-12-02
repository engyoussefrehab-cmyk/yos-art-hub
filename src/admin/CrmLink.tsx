import type { ComponentPropsWithoutRef } from "react";

const CRM_URL = "https://yr-studio-os.eng-youssefrehab.workers.dev/";

export function CrmLink(props: Omit<ComponentPropsWithoutRef<"a">, "href" | "target" | "rel">) {
  return <a {...props} href={CRM_URL} target="_blank" rel="noopener noreferrer" />;
}
