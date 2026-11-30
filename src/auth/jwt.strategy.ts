import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy} from 'passport-jwt'
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
constructor(private readonly prisma:PrismaService) {
super({
jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
secretOrKey: process.env.JWT_ACCESS_SECRET!,
});
}
async validate(payload:{ sub: number; sid: number }) {
 const session = await this.prisma.session.findUnique({
     where: { id: payload.sid },
});
 if (!session || session.userId !== payload.sub || session.expiresAt < new Date()) {
    throw new UnauthorizedException();
}

 const user = await this.prisma.user.findUnique({
     where: { id: payload.sub },
    select: { id: true, role: true},
});
    if (!user) throw new UnauthorizedException();
    return { ...user, sid: payload.sid };
}
}
