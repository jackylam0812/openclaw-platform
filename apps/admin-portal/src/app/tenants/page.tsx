"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchTenants } from "@/lib/api";
import { TenantCard } from "@/components/tenant-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { Plus } from "lucide-react";

export default function TenantsPage() {
  const { data: tenants, isLoading } = useQuery({
    queryKey: ["tenants"],
    queryFn: fetchTenants,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tenants</h1>
          <p className="text-gray-500 mt-1">
            Manage your OpenClaw tenant clusters
          </p>
        </div>
        <Link href="/tenants/new">
          <Button>
            <Plus className="h-4 w-4 mr-2" /> New Tenant
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Loading tenants...</p>
      ) : tenants && tenants.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tenants.map((tenant) => (
            <TenantCard key={tenant.id} tenant={tenant} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500 mb-4">
              No tenants found. Create your first tenant to start deploying
              OpenClaw clusters.
            </p>
            <Link href="/tenants/new">
              <Button>
                <Plus className="h-4 w-4 mr-2" /> Create Tenant
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
