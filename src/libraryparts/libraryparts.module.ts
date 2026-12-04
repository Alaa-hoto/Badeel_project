import { Module } from '@nestjs/common';
import { LibrarypartsService } from './libraryparts.service.js';
import { AdminLibraryController, LibrarypartsController } from './libraryparts.controller.js';

@Module({
  controllers: [LibrarypartsController,AdminLibraryController],
  providers: [LibrarypartsService],
})
export class LibrarypartsModule {}
