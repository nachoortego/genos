import { Module } from "@nestjs/common";
import { CamposController } from "./campos.controller";
import { CamposService } from "./campos.service";

@Module({
  controllers: [CamposController],
  providers: [CamposService],
  exports: [CamposService],
})
export class CamposModule {}
