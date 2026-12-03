import { z } from "zod";

/** El anfitrión aplica estos permisos. Todos empiezan desactivados. */
export const permissionsSchema = z.object({
  control: z.boolean(), clipboard: z.boolean(), files: z.boolean(), chat: z.boolean()
}).strict();
export type Permissions = z.infer<typeof permissionsSchema>;
export const DEFAULT_PERMISSIONS: Readonly<Permissions> = Object.freeze({control:false, clipboard:false, files:false, chat:false});
export const controlMessageSchema = z.discriminatedUnion("type", [
  z.object({type:z.literal("move"), x:z.number().min(0).max(1), y:z.number().min(0).max(1)}).strict(),
  z.object({type:z.literal("button"), button:z.enum(["left","right","middle"]), down:z.boolean()}).strict(),
  z.object({type:z.literal("key"), code:z.string().regex(/^[A-Za-z0-9]{1,32}$/), down:z.boolean()}).strict(),
]);
export type ControlMessage = z.infer<typeof controlMessageSchema>;
/** No invocar el adaptador de entrada si la sesión o el permiso ya no están activos. */
export function authorizeControl(raw: unknown, sessionActive: boolean, permissions: Permissions): ControlMessage | null {
  if (!sessionActive || !permissions.control) return null;
  const result = controlMessageSchema.safeParse(raw);
  return result.success ? result.data : null;
}
