import Fastify from "fastify";
import cors from "@fastify/cors";
import { tenantRoutes } from "./routes/tenants";
import { healthRoutes } from "./routes/health";

const port = Number(process.env.PORT) || 3001;
const host = process.env.HOST || "0.0.0.0";

async function main() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });

  app.register(healthRoutes);
  app.register(tenantRoutes, { prefix: "/api/tenants" });

  await app.listen({ port, host });
  console.log(`🚀 OpenClaw API running at http://${host}:${port}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
