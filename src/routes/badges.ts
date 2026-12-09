import { Hono } from 'hono';
import { serveBadge } from '@/routes/decor';

export const badges = new Hono();
badges.get('/static', (c) => serveBadge(c, true));
