import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FilesController } from './files/files.controller';

const rootEnvPath = join(__dirname, '../../../../.env');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: rootEnvPath,
    }),
  ],
  controllers: [FilesController],
})
export class AppModule {}
