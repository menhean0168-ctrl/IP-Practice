import type { JwtModuleOptions } from '@nestjs/jwt';

// No fallback: the app must refuse to start without a real secret
export function jwtOptions(env: NodeJS.ProcessEnv = process.env): JwtModuleOptions {
  const secret = env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');
  if (secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
  }
  return { secret, signOptions: { expiresIn: '1h' } };
}