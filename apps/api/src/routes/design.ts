import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  DesignCreateRequestSchema,
  DesignModifyRequestSchema,
  DesignLookupRequestSchema,
} from "@buildmyhome/shared";
import { env } from "../config/env";
import { services } from "../container";
import { createDesign } from "../pipeline/createDesign";
import { modifyDesign } from "../pipeline/modifyDesign";
import { getVideoRenderProgress } from "../pipeline/videoRenderProgressRegistry";
import { mapPipelineError } from "./mapPipelineError";
import { startSSE } from "./sse";

// Generation endpoints hit real, metered AI calls — tighter than the
// blanket 100/min default applied to the rest of the API. Retrieval
// (GET /design/lookup) intentionally does NOT get this treatment — CLAUDE2
// §1 rule 3 says no additional protection beyond the global default.
const GENERATION_RATE_LIMIT = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

export function requireContractor(request: FastifyRequest, reply: FastifyReply): { id: string; email: string } | null {
  const { contractorId, contractorEmail } = request;
  if (!contractorId || !contractorEmail) {
    reply.code(401).send({ error: { code: "UNAUTHORIZED", message: "Missing or invalid X-Contractor-Token" } });
    return null;
  }
  return { id: contractorId, email: contractorEmail };
}

export async function designRoutes(app: FastifyInstance) {
  app.post("/design/create", GENERATION_RATE_LIMIT, async (request, reply) => {
    const contractor = requireContractor(request, reply);
    if (!contractor) return;

    const parseResult = DesignCreateRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({ error: { code: "INVALID_REQUEST", message: parseResult.error.message } });
    }

    if (parseResult.data.userPrompt.length > env.MAX_PROMPT_LENGTH) {
      return reply.code(400).send({
        error: { code: "PROMPT_TOO_LONG", message: `userPrompt exceeds ${env.MAX_PROMPT_LENGTH} characters` },
      });
    }

    try {
      return await createDesign(contractor.id, contractor.email, parseResult.data);
    } catch (err) {
      request.log.error(err);
      const { status, body } = mapPipelineError(err);
      return reply.code(status).send(body);
    }
  });

  app.post("/design/modify", GENERATION_RATE_LIMIT, async (request, reply) => {
    const contractor = requireContractor(request, reply);
    if (!contractor) return;

    const parseResult = DesignModifyRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({ error: { code: "INVALID_REQUEST", message: parseResult.error.message } });
    }

    if (parseResult.data.changeRequest.length > env.MAX_PROMPT_LENGTH) {
      return reply.code(400).send({
        error: { code: "PROMPT_TOO_LONG", message: `changeRequest exceeds ${env.MAX_PROMPT_LENGTH} characters` },
      });
    }

    try {
      return await modifyDesign(contractor.id, contractor.email, parseResult.data);
    } catch (err) {
      request.log.error(err);
      const { status, body } = mapPipelineError(err);
      return reply.code(status).send(body);
    }
  });

  app.post("/design/create/stream", GENERATION_RATE_LIMIT, async (request, reply) => {
    const contractor = requireContractor(request, reply);
    if (!contractor) return;

    const parseResult = DesignCreateRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({ error: { code: "INVALID_REQUEST", message: parseResult.error.message } });
    }
    if (parseResult.data.userPrompt.length > env.MAX_PROMPT_LENGTH) {
      return reply.code(400).send({
        error: { code: "PROMPT_TOO_LONG", message: `userPrompt exceeds ${env.MAX_PROMPT_LENGTH} characters` },
      });
    }

    const sse = startSSE(reply);
    try {
      const result = await createDesign(contractor.id, contractor.email, parseResult.data, (state) =>
        sse.send("progress", { state })
      );
      sse.send("complete", result);
    } catch (err) {
      request.log.error(err);
      const { body } = mapPipelineError(err);
      sse.send("error", body.error);
    } finally {
      sse.end();
    }
  });

  app.post("/design/modify/stream", GENERATION_RATE_LIMIT, async (request, reply) => {
    const contractor = requireContractor(request, reply);
    if (!contractor) return;

    const parseResult = DesignModifyRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({ error: { code: "INVALID_REQUEST", message: parseResult.error.message } });
    }
    if (parseResult.data.changeRequest.length > env.MAX_PROMPT_LENGTH) {
      return reply.code(400).send({
        error: { code: "PROMPT_TOO_LONG", message: `changeRequest exceeds ${env.MAX_PROMPT_LENGTH} characters` },
      });
    }

    const sse = startSSE(reply);
    try {
      const result = await modifyDesign(contractor.id, contractor.email, parseResult.data, (state) =>
        sse.send("progress", { state })
      );
      sse.send("complete", result);
    } catch (err) {
      request.log.error(err);
      const { body } = mapPipelineError(err);
      sse.send("error", body.error);
    } finally {
      sse.end();
    }
  });

  app.get("/design/lookup", async (request, reply) => {
    const contractor = requireContractor(request, reply);
    if (!contractor) return;

    const parseResult = DesignLookupRequestSchema.safeParse(request.query);
    if (!parseResult.success) {
      return reply.code(400).send({ error: { code: "INVALID_REQUEST", message: parseResult.error.message } });
    }

    const found = await services.persistence.lookup({
      contractorId: contractor.id,
      email: parseResult.data.email,
      promptNumber: parseResult.data.promptNumber,
      // Optional now for all media types (Stage 3.5 §5 rule 8) — undefined
      // means "latest version", represented as null at the persistence layer.
      versionNumber: parseResult.data.versionNumber ?? null,
    });

    // Generic 404 for ANY mismatch — wrong email, wrong prompt number, or a
    // version that was never generated all look identical (CLAUDE2 §1 rule 4).
    if (!found) {
      return reply.code(404).send({ error: { code: "NOT_FOUND", message: "No matching design found." } });
    }

    if (found.design.mediaType === "image") {
      const generatedImage = await services.storage.getSignedUrl(found.version.generatedImagePath, "image");
      // Every image version always has a quote (createVersion always inserts
      // one for this media type) — a missing one here would mean corrupted
      // data, not a legitimate state, so fail loudly rather than silently
      // returning null through a schema that doesn't expect it.
      if (!found.version.quote) throw new Error("lookup: image version is missing its quote");
      return {
        mediaType: "image" as const,
        generationStatus: "COMPLETED" as const,
        designSpecification: found.version.designSpecification,
        generatedImage,
        quote: found.version.quote,
        sourceUrls: found.version.sourceUrls,
      };
    }

    if (found.design.mediaType === "video") {
      // Video: generatedVideo is only included once COMPLETED. On FAILED, the
      // real generation_error stays server-side only — this lookup endpoint is
      // anonymous/unauthenticated-by-design beyond email+promptNumber+version
      // (CLAUDE2 §1 rule 3), so only the status flag is returned to the client.
      if (!found.version.quote) throw new Error("lookup: video version is missing its quote");
      const base = {
        mediaType: "video" as const,
        generationStatus: found.version.generationStatus,
        designSpecification: found.version.designSpecification,
        quote: found.version.quote,
        sourceUrls: found.version.sourceUrls,
      };
      if (found.version.generationStatus === "COMPLETED" && found.version.generatedVideoPath) {
        const generatedVideo = await services.storage.getSignedUrl(found.version.generatedVideoPath, "video");
        return { ...base, generatedVideo };
      }
      const renderProgress =
        found.version.generationStatus === "PROCESSING" ? getVideoRenderProgress(found.version.id) : undefined;
      return renderProgress ? { ...base, renderProgress } : base;
    }

    // Astra: always the latest state, regardless of any requested version
    // number (Stage 3.5 §5). Quote is null until the session has finished —
    // never a raw generation error, same anonymity rule as video's FAILED case.
    const generatedImage = await services.storage.getSignedUrl(found.version.generatedImagePath, "astra");
    return {
      mediaType: "astra" as const,
      sessionFinished: found.design.astraFinishedAt != null,
      designSpecification: found.version.designSpecification,
      generatedImage,
      quote: found.version.quote,
      sourceUrls: found.version.sourceUrls,
    };
  });
}
