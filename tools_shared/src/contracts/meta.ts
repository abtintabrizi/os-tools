import { oc } from "@orpc/contract";

import { metaDatasetRequestSchema, metaDatasetSchema } from "../schemas/meta.js";

export const metaContract = {
  getDataset: oc.input(metaDatasetRequestSchema).output(metaDatasetSchema),
};
