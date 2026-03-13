import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { prisma } from "@openclaw/db";
import { z } from "zod";
import { deploymentManager } from "../services/deployment";
import { sseManager } from "../services/sse";

const createTenantSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9-]+$/),
  aksRegion: z.string().default("southeastasia"),
  foundryRegion: z.string().default("eastus2"),
  modelConfig: z.any().optional(),
  integrations: z.any().optional(),
});

const updateConfigSchema = z.object({
  modelConfig: z.any().optional(),
  integrations: z.any().optional(),
});

export async function tenantRoutes(app: FastifyInstance) {
  // POST /api/tenants - create tenant and enqueue provisioning
  app.post(
    "/",
    async (
      req: FastifyRequest<{ Body: z.infer<typeof createTenantSchema> }>,
      reply: FastifyReply
    ) => {
      const parsed = createTenantSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.flatten() });
      }

      const { name, slug, aksRegion, foundryRegion, modelConfig, integrations } =
        parsed.data;

      try {
        const tenant = await prisma.tenant.create({
          data: {
            name,
            slug,
            aksRegion,
            foundryRegion,
            resourceGroup: `rg-openclaw-${slug}`,
            clusterName: `aks-openclaw-${slug}`,
            modelConfig: modelConfig ? JSON.stringify(modelConfig) : null,
            integrations: integrations ? JSON.stringify(integrations) : null,
          },
        });

        // Enqueue provisioning job
        deploymentManager.startProvisioning(tenant.id, tenant.slug, {
          aksRegion,
          foundryRegion,
          resourceGroup: `rg-openclaw-${slug}`,
          clusterName: `aks-openclaw-${slug}`,
        });

        return reply.status(201).send(formatTenant(tenant));
      } catch (err: any) {
        if (err?.code === "P2002") {
          return reply
            .status(409)
            .send({ error: "Tenant with this name or slug already exists" });
        }
        throw err;
      }
    }
  );

  // GET /api/tenants - list all tenants
  app.get("/", async () => {
    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
    });
    return tenants.map(formatTenant);
  });

  // GET /api/tenants/:id - get tenant detail
  app.get(
    "/:id",
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const tenant = await prisma.tenant.findUnique({
        where: { id: req.params.id },
        include: { logs: { orderBy: { createdAt: "desc" }, take: 100 } },
      });

      if (!tenant) {
        return reply.status(404).send({ error: "Tenant not found" });
      }

      return formatTenant(tenant);
    }
  );

  // DELETE /api/tenants/:id - destroy tenant cluster
  app.delete(
    "/:id",
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const tenant = await prisma.tenant.findUnique({
        where: { id: req.params.id },
      });

      if (!tenant) {
        return reply.status(404).send({ error: "Tenant not found" });
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: { status: "destroying" },
      });

      deploymentManager.startDestroy(tenant.id, tenant.slug, {
        aksRegion: tenant.aksRegion,
        foundryRegion: tenant.foundryRegion,
        resourceGroup: tenant.resourceGroup || `rg-openclaw-${tenant.slug}`,
        clusterName: tenant.clusterName || `aks-openclaw-${tenant.slug}`,
      });

      return { message: "Destroy initiated", id: tenant.id };
    }
  );

  // GET /api/tenants/:id/logs - SSE stream of deployment logs
  app.get(
    "/:id/logs",
    async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const tenant = await prisma.tenant.findUnique({
        where: { id: req.params.id },
      });

      if (!tenant) {
        return reply.status(404).send({ error: "Tenant not found" });
      }

      // Set up SSE headers
      reply.raw.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      });

      // Send existing logs first
      const existingLogs = await prisma.deploymentLog.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: "asc" },
      });

      for (const log of existingLogs) {
        reply.raw.write(
          `data: ${JSON.stringify({ message: log.message, level: log.level, createdAt: log.createdAt })}\n\n`
        );
      }

      // Register for live updates
      const unsubscribe = sseManager.subscribe(tenant.id, (data) => {
        reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
      });

      // Clean up on close
      req.raw.on("close", () => {
        unsubscribe();
      });
    }
  );

  // PATCH /api/tenants/:id/config - update model config / integrations
  app.patch(
    "/:id/config",
    async (
      req: FastifyRequest<{
        Params: { id: string };
        Body: z.infer<typeof updateConfigSchema>;
      }>,
      reply: FastifyReply
    ) => {
      const parsed = updateConfigSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.flatten() });
      }

      const tenant = await prisma.tenant.findUnique({
        where: { id: req.params.id },
      });

      if (!tenant) {
        return reply.status(404).send({ error: "Tenant not found" });
      }

      const updateData: Record<string, string> = {};
      if (parsed.data.modelConfig !== undefined) {
        updateData.modelConfig = JSON.stringify(parsed.data.modelConfig);
      }
      if (parsed.data.integrations !== undefined) {
        updateData.integrations = JSON.stringify(parsed.data.integrations);
      }

      const updated = await prisma.tenant.update({
        where: { id: req.params.id },
        data: updateData,
      });

      // TODO: Trigger helm upgrade when cluster is running

      return formatTenant(updated);
    }
  );
}

function formatTenant(tenant: any) {
  return {
    ...tenant,
    modelConfig: tenant.modelConfig ? JSON.parse(tenant.modelConfig) : null,
    integrations: tenant.integrations ? JSON.parse(tenant.integrations) : null,
  };
}
