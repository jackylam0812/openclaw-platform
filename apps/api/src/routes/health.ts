import { FastifyInstance } from "fastify";
import { prisma } from "@openclaw/db";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/api/health", async () => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return { status: "ok", timestamp: new Date().toISOString() };
    } catch {
      return { status: "error", timestamp: new Date().toISOString() };
    }
  });
}
