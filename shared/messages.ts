import { z } from "zod";
const id = z.string().regex(/^\d{9}$/);
const secret = z.string().regex(/^\d{6}$/);
export const message = z.discriminatedUnion("type", [
 z.object({type:z.literal("register")}).strict(),
 z.object({type:z.literal("heartbeat")}).strict(),
 z.object({type:z.literal("connect"), id, password:secret, name:z.string().trim().min(1).max(64)}).strict(),
 z.object({type:z.literal("approve"), requestId:z.string().uuid(), accept:z.boolean()}).strict(),
 z.object({type:z.literal("signal"), payload:z.discriminatedUnion("kind", [
  z.object({kind:z.literal("offer"), sdp:z.string().max(48000)}).strict(),
  z.object({kind:z.literal("answer"), sdp:z.string().max(48000)}).strict(),
  z.object({kind:z.literal("ice"), candidate:z.string().max(4096)}).strict()
 ])}).strict(),
 z.object({type:z.literal("disconnect")}).strict()
]);
