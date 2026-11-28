import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { PrismaService } from "./prisma/prisma.service";
import { Public } from "./modules/auth/public.decorator";

@ApiTags("health")
@Controller()
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @SkipThrottle()
  @Get("health/live")
  @ApiOperation({
    summary: "Liveness: el proceso está corriendo (no chequea dependencias externas)",
  })
  live() {
    return {
      status: "alive",
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @SkipThrottle()
  @Get("health")
  @ApiOperation({ summary: "Readiness: el proceso está corriendo y Postgres responde" })
  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        status: "unhealthy",
        database: "disconnected",
      });
    }

    return {
      status: "healthy",
      timestamp: new Date().toISOString(),
      database: "connected",
    };
  }
}
