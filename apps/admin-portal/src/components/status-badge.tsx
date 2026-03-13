import { cn } from "@/lib/utils";

const statusConfig: Record<string, { color: string; label: string; pulse?: boolean }> = {
  pending: { color: "bg-gray-100 text-gray-700 border-gray-200", label: "Pending" },
  provisioning: {
    color: "bg-blue-100 text-blue-700 border-blue-200",
    label: "Provisioning",
    pulse: true,
  },
  running: { color: "bg-green-100 text-green-700 border-green-200", label: "Running" },
  failed: { color: "bg-red-100 text-red-700 border-red-200", label: "Failed" },
  destroying: {
    color: "bg-orange-100 text-orange-700 border-orange-200",
    label: "Destroying",
    pulse: true,
  },
};

export function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || statusConfig.pending;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        config.color,
        config.pulse && "animate-pulse"
      )}
    >
      <span
        className={cn(
          "mr-1.5 h-1.5 w-1.5 rounded-full",
          status === "running" && "bg-green-500",
          status === "failed" && "bg-red-500",
          status === "provisioning" && "bg-blue-500",
          status === "destroying" && "bg-orange-500",
          status === "pending" && "bg-gray-400"
        )}
      />
      {config.label}
    </span>
  );
}
