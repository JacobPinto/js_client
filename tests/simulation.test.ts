import { describe, expect, it } from "vitest";
import { Simulation } from "../server/simulation/simulation.js";

describe("Simulation", () => {
  it("uses the provided simulation id", () => {
    const simulation = new Simulation(42, "simulation.json", "/tmp/simulation-test");

    expect(simulation.id).toBe(42);
  });
});