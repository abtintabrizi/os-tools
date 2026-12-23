import { implement } from "@orpc/server";
import { contract } from "@os-tools/shared";

import type { MetaManager } from "../managers/metaManager.js";

export function metaRouter(manager: MetaManager) {
  const procedure = implement(contract.meta);

  return procedure.router({
    getDataset: procedure.getDataset.handler(({ input }) => {
      return manager.getDataset(input);
    }),
    getPlayerDistribution: procedure.getPlayerDistribution.handler(() => {
      return manager.getPlayerDistribution();
    }),
  });
}
