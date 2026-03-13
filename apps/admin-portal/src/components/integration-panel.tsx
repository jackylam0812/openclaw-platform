"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface Integrations {
  feishu?: { appId?: string; appSecret?: string; webhookUrl?: string };
  slack?: { botToken?: string; webhookUrl?: string };
  telegram?: { botToken?: string; chatId?: string };
}

interface IntegrationPanelProps {
  initial: Integrations;
  onSave: (integrations: Integrations) => void;
  saving?: boolean;
}

export function IntegrationPanel({ initial, onSave, saving }: IntegrationPanelProps) {
  const [integrations, setIntegrations] = useState<Integrations>(initial);

  const update = (
    platform: keyof Integrations,
    field: string,
    value: string
  ) => {
    setIntegrations((prev) => ({
      ...prev,
      [platform]: { ...((prev[platform] as any) || {}), [field]: value },
    }));
  };

  return (
    <Tabs defaultValue="feishu">
      <TabsList>
        <TabsTrigger value="feishu">Feishu</TabsTrigger>
        <TabsTrigger value="slack">Slack</TabsTrigger>
        <TabsTrigger value="telegram">Telegram</TabsTrigger>
      </TabsList>

      <TabsContent value="feishu" className="space-y-3 pt-2">
        <div className="space-y-1">
          <Label>App ID</Label>
          <Input
            value={integrations.feishu?.appId || ""}
            onChange={(e) => update("feishu", "appId", e.target.value)}
            placeholder="cli_xxxxx"
          />
        </div>
        <div className="space-y-1">
          <Label>App Secret</Label>
          <Input
            type="password"
            value={integrations.feishu?.appSecret || ""}
            onChange={(e) => update("feishu", "appSecret", e.target.value)}
            placeholder="Enter app secret"
          />
        </div>
        <div className="space-y-1">
          <Label>Webhook URL</Label>
          <Input
            value={integrations.feishu?.webhookUrl || ""}
            onChange={(e) => update("feishu", "webhookUrl", e.target.value)}
            placeholder="https://open.feishu.cn/..."
          />
        </div>
      </TabsContent>

      <TabsContent value="slack" className="space-y-3 pt-2">
        <div className="space-y-1">
          <Label>Bot Token</Label>
          <Input
            type="password"
            value={integrations.slack?.botToken || ""}
            onChange={(e) => update("slack", "botToken", e.target.value)}
            placeholder="xoxb-xxxxx"
          />
        </div>
        <div className="space-y-1">
          <Label>Webhook URL</Label>
          <Input
            value={integrations.slack?.webhookUrl || ""}
            onChange={(e) => update("slack", "webhookUrl", e.target.value)}
            placeholder="https://hooks.slack.com/..."
          />
        </div>
      </TabsContent>

      <TabsContent value="telegram" className="space-y-3 pt-2">
        <div className="space-y-1">
          <Label>Bot Token</Label>
          <Input
            type="password"
            value={integrations.telegram?.botToken || ""}
            onChange={(e) => update("telegram", "botToken", e.target.value)}
            placeholder="123456:ABC-DEF..."
          />
        </div>
        <div className="space-y-1">
          <Label>Chat ID</Label>
          <Input
            value={integrations.telegram?.chatId || ""}
            onChange={(e) => update("telegram", "chatId", e.target.value)}
            placeholder="-1001234567890"
          />
        </div>
      </TabsContent>

      <div className="pt-4">
        <Button onClick={() => onSave(integrations)} disabled={saving}>
          {saving ? "Saving..." : "Save Integrations"}
        </Button>
      </div>
    </Tabs>
  );
}
