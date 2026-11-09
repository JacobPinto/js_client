import { BinaryLauncher, BinaryLauncherManager } from "../binary/binaryLauncher.js";

/**
 * A BinaryLauncher variant for binaries that don't require an input file, such as
 * the camera renderer (driven by gRPC + camera.json rather than an -if arg).
 * launch() simply omits the "Input file is required" validation.
 */
export class CameraLauncher extends BinaryLauncher {
  protected override get requiresInputFile(): boolean {
    return false;
  }
}

/** BinaryLauncherManager whose launchers never require an input file. Used by CameraManager. */
export class CameraLauncherManager extends BinaryLauncherManager {
  protected override createLauncherInstance(binaryName: string): BinaryLauncher {
    return new CameraLauncher(binaryName);
  }
}
