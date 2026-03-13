"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchTenant, deleteTenant, updateTenantConfig } from "@/lib/api";
import { StatusBadge } from "@/components/status-badge";
import { LogViewer } from "@/components/log-viewer";
import { ModelConfigForm } from "@/components/model-config-form";
import { IntegrationPanel } from "@/components/integration-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function TenantDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tenantId = params.id as string;
  const [destroyOpen, setDestroyOpen] = useState(false);

  const { data: tenant, isLoading } = useQuery({
    queryKey: ["tenant", tenantId],
    queryFn: () => fetchTenant(tenantId),
    refetchInterval: 5000,
  });

  const destroyMutation = useMutation({
    mutationFn: () => deleteTenant(tenantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      router.push("/tenants");
    },
  });

  const configMutation = useMutation({
    mutationFn: (data: { modelConfig?: any; integrations?: any }) =>
      updateTenantConfig(tenantId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant", tenantId] });
    },
  });

  if (isLoading) {
    return <p className="text-gray-500">Loading tenant...</p>;
  }

  if (!tenant) {
    return <p className="text-gray-500">Tenant not found.</p>;
  }

  const models = tenant.modelConfig?.models || [];
  const integrations = tenant.integrations || {};

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href="/tenants">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{tenant.name}</h1>
            <StatusBadge status={tenant.status} />
          </div>
          <p className="text-gray-500 font-mono text-sm">{tenant.slug}</p>
        </div>
      </div>

      {/* Info Section */}
      <Card>
        <CardHeader>
          <CardTitle>Cluster Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Cluster Name</span>
              <p className="font-mono">{tenant.clusterName || "-"}</p>
            </div>
            <div>
              <span className="text-gray-500">Resource Group</span>
              <p className="font-mono">{tenant.resourceGroup || "-"}</p>
            </div>
            <div>
              <span className="text-gray-500">AKS Region</span>
              <p>{tenant.aksRegion}</p>
            </div>
            <div>
              <span className="text-gray-500">Foundry Region</span>
              <p>{tenant.foundryRegion}</p>
            </div>
            <div>
              <span className="text-gray-500">Status</span>
              <p>
                <StatusBadge status={tenant.status} />
              </p>
            </div>
            <div>
              <span className="text-gray-500">Created</span>
              <p>{new Date(tenant.createdAt).toLocaleString()}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Model Config Section */}
      <Card>
        <CardHeader>
          <CardTitle>Model Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <ModelConfigForm
            initialModels={models}
            onSave={(newModels) =>
              configMutation.mutate({
                modelConfig: { models: newModels },
              })
            }
            saving={configMutation.isPending}
          />
        </CardContent>
      </Card>

      {/* Integration Section */}
      <Card>
        <CardHeader>
          <CardTitle>Integrations</CardTitle>
        </CardHeader>
        <CardContent>
          <IntegrationPanel
            initial={integrations}
            onSave={(newIntegrations) =>
              configMutation.mutate({ integrations: newIntegrations })
            }
            saving={configMutation.isPending}
          />
        </CardContent>
      </Card>

      {/* Deployment Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Deployment Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <LogViewer tenantId={tenantId} />
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200">
        <CardHeader>
          <CardTitle className="text-red-600">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Destroy Cluster</p>
              <p className="text-sm text-gray-500">
                This will permanently destroy the AKS cluster and all
                associated resources.
              </p>
            </div>
            <Dialog open={destroyOpen} onOpenChange={setDestroyOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2 className="h-4 w-4 mr-2" /> Destroy
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Destroy Cluster</DialogTitle>
                  <DialogDescription>
                    Are you sure you want to destroy the cluster for{" "}
                    <strong>{tenant.name}</strong>? This action cannot be
                    undone. All resources in resource group{" "}
                    <code className="bg-gray-100 px-1 rounded">
                      {tenant.resourceGroup}
                    </code>{" "}
                    will be deleted.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setDestroyOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      destroyMutation.mutate();
                      setDestroyOpen(false);
                    }}
                    disabled={destroyMutation.isPending}
                  >
                    {destroyMutation.isPending
                      ? "Destroying..."
                      : "Yes, Destroy"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
