const CRM_LINK_KEY = "yr_admin_crm_link";

export function crmUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function getCrmLink(): string | null {
  try {
    return crmUrl(localStorage.getItem(CRM_LINK_KEY) || "");
  } catch {
    return null;
  }
}

export function persistCrmLink(link: string | null) {
  if (link) localStorage.setItem(CRM_LINK_KEY, link);
  else localStorage.removeItem(CRM_LINK_KEY);
}
