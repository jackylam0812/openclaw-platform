"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";

interface ModelEntry {
  modelName: string;
  deployment: string;
}

interface ModelConfigFormProps {
  initialModels: ModelEntry[];
  onSave: (models: ModelEntry[]) => void;
  saving?: boolean;
}

export function ModelConfigForm({
  initialModels,
  onSave,
  saving,
}: ModelConfigFormProps) {
  const [models, setModels] = useState<ModelEntry[]>(
    initialModels.length > 0 ? initialModels : []
  );

  const addModel = () => {
    setModels([...models, { modelName: "", deployment: "" }]);
  };

  const removeModel = (index: number) => {
    setModels(models.filter((_, i) => i !== index));
  };

  const updateModel = (index: number, field: keyof ModelEntry, value: string) => {
    const updated = [...models];
    updated[index] = { ...updated[index], [field]: value };
    setModels(updated);
  };

  return (
    <div className="space-y-4">
      {models.map((model, i) => (
        <div key={i} className="flex items-end gap-2">
          <div className="flex-1 space-y-1">
            <Label className="text-xs">Model Name</Label>
            <Input
              value={model.modelName}
              onChange={(e) => updateModel(i, "modelName", e.target.value)}
              placeholder="gpt-4o"
            />
          </div>
          <div className="flex-1 space-y-1">
            <Label className="text-xs">Deployment</Label>
            <Input
              value={model.deployment}
              onChange={(e) => updateModel(i, "deployment", e.target.value)}
              placeholder="gpt-4o-deployment"
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => removeModel(i)}
            className="text-red-500 hover:text-red-700"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={addModel}>
          <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Model
        </Button>
        <Button
          size="sm"
          onClick={() => onSave(models)}
          disabled={saving}
        >
          {saving ? "Saving..." : "Save Models"}
        </Button>
      </div>
    </div>
  );
}
