import { API_URL } from "./utils";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: string;
  aksRegion: string;
  foundryRegion: string;
  resourceGroup: string | null;
  clusterName: string | null;
  foundryEndpoint: string | null;
  modelConfig: any;
  integrations: any;
  createdAt: string;
  updatedAt: string;
  logs?: DeploymentLog[];
}

export interface DeploymentLog {
  id: string;
  tenantId: string;
  message: string;
  level: string;
  createdAt: string;
}

export async function fetchTenants(): Promise<Tenant[]> {
  const res = await fetch(`${API_URL}/api/tenants`);
  if (!res.ok) throw new Error("Failed to fetch tenants");
  return res.json();
}

export async function fetchTenant(id: string): Promise<Tenant> {
  const res = await fetch(`${API_URL}/api/tenants/${id}`);
  if (!res.ok) throw new Error("Failed to fetch tenant");
  return res.json();
}

export async function createTenant(data: {
  name: string;
  slug: string;
  aksRegion: string;
  foundryRegion: string;
}): Promise<Tenant> {
  const res = await fetch(`${API_URL}/api/tenants`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to create tenant");
  }
  return res.json();
}

export async function deleteTenant(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/tenants/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete tenant");
}

export async function updateTenantConfig(
  id: string,
  data: { modelConfig?: any; integrations?: any }
): Promise<Tenant> {
  const res = await fetch(`${API_URL}/api/tenants/${id}/config`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update config");
  return res.json();
}
