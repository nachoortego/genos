import { Module } from "@nestjs/common";
import { CamposModule } from "../campos/campos.module";
import { RecomendacionController } from "./recomendacion.controller";
import { RecomendacionService } from "./recomendacion.service";

@Module({
  imports: [CamposModule],
  controllers: [RecomendacionController],
  providers: [RecomendacionService],
})
export class RecomendacionModule {}
