import type { PrismaClient } from "@/generated/prisma/client.js";

export class HealthStore {
  constructor(private readonly prisma: PrismaClient) {}

  /** One cheap round trip; rejects when the database cannot be reached. */
  async ping(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}
