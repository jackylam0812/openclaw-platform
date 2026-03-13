"use client";

import Link from "next/link";
import { MapPin, Clock } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { StatusBadge } from "./status-badge";
import type { Tenant } from "@/lib/api";

export function TenantCard({ tenant }: { tenant: Tenant }) {
  return (
    <Link href={`/tenants/${tenant.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{tenant.name}</CardTitle>
            <StatusBadge status={tenant.status} />
          </div>
          <p className="text-sm text-gray-500 font-mono">{tenant.slug}</p>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {tenant.aksRegion}
            </div>
            <div className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {new Date(tenant.createdAt).toLocaleDateString()}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
