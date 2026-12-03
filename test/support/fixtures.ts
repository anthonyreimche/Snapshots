// Edits and descriptors as tests build them: a stored edit holds only the
// settings a test names, as one written by an older build does, so the partial
// settings stand in for core's DevelopParams here and nowhere else.

import type { DevelopParams, ParamDescriptor } from "../../src/safelight";
import type { Edit } from "../../src/snapshots";

/** An edit's settings by key, masks included: whatever a test sets. */
export type StoredParams = Readonly<Record<string, unknown>>;

export const settings = (params: StoredParams): DevelopParams => params as unknown as DevelopParams;

export const edit = (params: StoredParams, paramBag?: Edit["paramBag"]): Edit => ({ params: settings(params), paramBag });

/** A float uniform of an extension stage, named as `fields` says. */
export const descriptor = (
  fields: Pick<ParamDescriptor, "qualifiedKey" | "localKey" | "stageId" | "stageName" | "extensionName" | "default"> &
    Partial<ParamDescriptor>,
): ParamDescriptor => ({ extensionId: fields.stageId, glslType: "float", computed: false, ...fields });
