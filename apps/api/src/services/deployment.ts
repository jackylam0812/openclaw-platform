import { spawn, ChildProcess } from "child_process";
import { mkdirSync, cpSync, rmSync } from "fs";
import { resolve, join } from "path";
import { tmpdir } from "os";
import { prisma } from "@openclaw/db";
import { sseManager } from "./sse";

interface ProvisioningParams {
  aksRegion: string;
  foundryRegion: string;
  resourceGroup: string;
  clusterName: string;
}

class DeploymentManager {
  private jobs = new Map<string, ChildProcess>();

  private terraformDir = resolve(
    process.env.TERRAFORM_DIR || "./terraform"
  );
  private statesDir = resolve(
    process.env.TERRAFORM_STATES_DIR || "./terraform-states"
  );

  async startProvisioning(
    tenantId: string,
    slug: string,
    params: ProvisioningParams
  ) {
    const stateDir = resolve(this.statesDir, tenantId);
    mkdirSync(stateDir, { recursive: true });

    await this.log(tenantId, `Starting provisioning for tenant "${slug}"`, "info");
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { status: "provisioning" },
    });

    this.runTerraform(tenantId, slug, params, stateDir, "apply");
  }

  async startDestroy(
    tenantId: string,
    slug: string,
    params: ProvisioningParams
  ) {
    const stateDir = resolve(this.statesDir, tenantId);
    mkdirSync(stateDir, { recursive: true });

    await this.log(tenantId, `Starting destruction for tenant "${slug}"`, "info");

    // Kill any existing job for this tenant
    const existing = this.jobs.get(tenantId);
    if (existing) {
      existing.kill("SIGTERM");
      this.jobs.delete(tenantId);
    }

    this.runTerraform(tenantId, slug, params, stateDir, "destroy");
  }

  private async runTerraform(
    tenantId: string,
    slug: string,
    params: ProvisioningParams,
    stateDir: string,
    action: "apply" | "destroy"
  ) {
    // Copy terraform modules to a per-tenant working directory
    // This avoids conflicts when multiple tenants are provisioned concurrently
    const workDir = join(tmpdir(), `openclaw-tf-${tenantId}`);
    try {
      rmSync(workDir, { recursive: true, force: true });
    } catch {
      // ignore if doesn't exist
    }
    mkdirSync(workDir, { recursive: true });
    cpSync(this.terraformDir, workDir, { recursive: true });

    const tfVars = [
      `-var=name=${slug}`,
      `-var=location=${params.aksRegion}`,
      `-var=foundry_location=${params.foundryRegion}`,
      `-var=resource_group_name=${params.resourceGroup}`,
    ];

    const statePath = resolve(stateDir, "terraform.tfstate");

    // Step 1: terraform init
    await this.log(tenantId, "Running terraform init...", "info");

    const initProcess = spawn(
      "terraform",
      [
        "init",
        `-backend-config=path=${statePath}`,
        "-no-color",
      ],
      { cwd: workDir, env: { ...process.env } }
    );

    const initSuccess = await this.streamProcess(tenantId, initProcess);
    if (!initSuccess) {
      await this.log(tenantId, "Terraform init failed", "error");
      await prisma.tenant.update({
        where: { id: tenantId },
        data: { status: "failed" },
      });
      rmSync(workDir, { recursive: true, force: true });
      return;
    }

    // Step 2: terraform apply/destroy
    const actionArgs =
      action === "apply"
        ? ["apply", "-auto-approve", "-no-color", ...tfVars]
        : ["destroy", "-auto-approve", "-no-color", ...tfVars];

    await this.log(tenantId, `Running terraform ${action}...`, "info");

    const actionProcess = spawn(
      "terraform",
      actionArgs,
      { cwd: workDir, env: { ...process.env } }
    );

    this.jobs.set(tenantId, actionProcess);

    const actionSuccess = await this.streamProcess(tenantId, actionProcess);
    this.jobs.delete(tenantId);

    if (actionSuccess) {
      const newStatus = action === "apply" ? "running" : "pending";
      await this.log(
        tenantId,
        `Terraform ${action} completed successfully`,
        "success"
      );
      await prisma.tenant.update({
        where: { id: tenantId },
        data: { status: newStatus },
      });

      // If destroying, clean up the tenant record
      if (action === "destroy") {
        await prisma.tenant.delete({ where: { id: tenantId } });
        await this.log(tenantId, "Tenant deleted", "info");
      }
    } else {
      await this.log(tenantId, `Terraform ${action} failed`, "error");
      await prisma.tenant.update({
        where: { id: tenantId },
        data: { status: "failed" },
      });
    }

    // Clean up working directory
    rmSync(workDir, { recursive: true, force: true });
  }

  private streamProcess(
    tenantId: string,
    proc: ChildProcess
  ): Promise<boolean> {
    return new Promise((resolve) => {
      proc.stdout?.on("data", (data: Buffer) => {
        const lines = data.toString().split("\n").filter(Boolean);
        for (const line of lines) {
          this.log(tenantId, line, "info");
        }
      });

      proc.stderr?.on("data", (data: Buffer) => {
        const lines = data.toString().split("\n").filter(Boolean);
        for (const line of lines) {
          this.log(tenantId, line, "error");
        }
      });

      proc.on("close", (code) => {
        resolve(code === 0);
      });

      proc.on("error", (err) => {
        this.log(tenantId, `Process error: ${err.message}`, "error");
        resolve(false);
      });
    });
  }

  private async log(tenantId: string, message: string, level: string) {
    const now = new Date();
    try {
      await prisma.deploymentLog.create({
        data: { tenantId, message, level },
      });
    } catch {
      // Tenant may have been deleted (during destroy)
    }
    sseManager.emit(tenantId, { message, level, createdAt: now });
  }
}

export const deploymentManager = new DeploymentManager();
