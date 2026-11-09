// server/types.d.ts
import { UserInfo } from "./user/user.js";
import { Simulation } from "./simulation/simulation.js";

declare global {
  namespace Express {
    interface Request {
      userId: string;  // Required userId
      user?: UserInfo;  // Optional typed user object
      simulation: Simulation;  // Resolved by resolveSimulation, scoped to the :simId in the URL
    }
  }
}

export {};