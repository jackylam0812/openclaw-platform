"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createTenant } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const aksRegions = [
  { value: "southeastasia", label: "Southeast Asia" },
  { value: "eastasia", label: "East Asia" },
  { value: "eastus2", label: "East US 2" },
  { value: "westeurope", label: "West Europe" },
];

const foundryRegions = [
  { value: "eastus2", label: "East US 2" },
  { value: "swedencentral", label: "Sweden Central" },
  { value: "polandcentral", label: "Poland Central" },
  { value: "southcentralus", label: "South Central US" },
];

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function NewTenantPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [aksRegion, setAksRegion] = useState("southeastasia");
  const [foundryRegion, setFoundryRegion] = useState("eastus2");
  const [error, setError] = useState("");

  const slug = toSlug(name);

  const mutation = useMutation({
    mutationFn: createTenant,
    onSuccess: (tenant) => {
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      router.push(`/tenants/${tenant.id}`);
    },
    onError: (err: Error) => {
      setError(err.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Tenant name is required");
      return;
    }

    if (!slug) {
      setError("Invalid tenant name - cannot generate slug");
      return;
    }

    mutation.mutate({ name, slug, aksRegion, foundryRegion });
  };

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Create New Tenant</h1>
        <p className="text-gray-500 mt-1">
          Deploy a new OpenClaw AI agent cluster on Azure AKS
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tenant Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">Tenant Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Organization"
              />
              {slug && (
                <p className="text-xs text-gray-500">
                  Slug: <code className="bg-gray-100 px-1 rounded">{slug}</code>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>AKS Region</Label>
              <Select value={aksRegion} onValueChange={setAksRegion}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {aksRegions.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>AI Foundry Region</Label>
              <Select value={foundryRegion} onValueChange={setFoundryRegion}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {foundryRegions.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="msInternal"
                className="rounded border-gray-300"
              />
              <Label htmlFor="msInternal" className="font-normal">
                Microsoft internal subscription
              </Label>
            </div>

            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}

            <div className="flex gap-3">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Creating..." : "Create Tenant"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
