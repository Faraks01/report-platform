import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FilesController } from './files/files.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [FilesController],
})
export class AppModule {}
