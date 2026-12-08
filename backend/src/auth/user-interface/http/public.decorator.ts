import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'sci:isPublic';

/** Marca una ruta como pública (login, registro, recuperación, health). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
