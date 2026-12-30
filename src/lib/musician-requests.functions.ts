import { createServerFn } from "@tanstack/react-start";
import { musicianRequestSchema } from "./musician-requests";

/** Public, fixed-purpose request action. It never accepts a recipient or template from the browser. */
export const submitMusicianRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => musicianRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveMusicianRequest } = await import("./musician-requests.server");
    return saveMusicianRequest(data);
  });
