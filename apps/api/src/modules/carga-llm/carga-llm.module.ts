import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CargaLlmController } from "./carga-llm.controller";
import { CargaLlmService } from "./carga-llm.service";
import { crearExtractor, EXTRACTOR_LLM } from "./extractor";

@Module({
  controllers: [CargaLlmController],
  providers: [
    {
      // Sin OPENAI_API_KEY queda en null y la función apagada (503).
      provide: EXTRACTOR_LLM,
      useFactory: (config: ConfigService) =>
        crearExtractor(config.get<string>("OPENAI_API_KEY"), config.get<string>("OPENAI_MODEL")),
      inject: [ConfigService],
    },
    CargaLlmService,
  ],
})
export class CargaLlmModule {}
