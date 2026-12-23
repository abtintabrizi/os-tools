import { oc } from "@orpc/contract";

import { metaDatasetRequestSchema, metaDatasetSchema, playerDistributionSchema } from "../schemas/meta.js";

export const metaContract = {
  getDataset: oc.input(metaDatasetRequestSchema).output(metaDatasetSchema),
  getPlayerDistribution: oc.output(playerDistributionSchema),
};
