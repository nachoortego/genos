import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ValidationPipe } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { corsOriginCheck } from "./cors";

function corsOrigins(): string[] {
  const fromEnv = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (process.env.NODE_ENV === "production") {
    return fromEnv;
  }

  return [...fromEnv, "http://localhost:3000", "http://127.0.0.1:3000"];
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Detrás del nginx del VPS, que manda la IP real del visitante.
  app.set("trust proxy", 1);
  const isProd = process.env.NODE_ENV === "production";

  // Sin esto, los lifecycle hooks OnModuleDestroy (ej. PrismaService.$disconnect())
  // nunca se disparan cuando Docker manda SIGTERM en un deploy: el proceso se mata
  // en seco (SIGKILL) a los 10s, cortando requests en curso a mitad de camino.
  app.enableShutdownHooks();

  app.use(
    helmet({
      contentSecurityPolicy: isProd,
    }),
  );

  app.enableCors({
    origin: corsOriginCheck(corsOrigins()),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  if (!isProd) {
    const config = new DocumentBuilder()
      .setTitle("Genos API")
      .setDescription("Selección de genotipo de soja con ensayos de RECSO")
      .setVersion("1.0.0")
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup("api/docs", app, document);
  }

  const port = process.env.PORT || 3001;
  await app.listen(port, "0.0.0.0");

  console.log(`Application is running on: http://localhost:${port}`);
  if (!isProd) {
    console.log(`Swagger docs at: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
