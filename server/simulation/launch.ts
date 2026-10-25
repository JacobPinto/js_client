import { ServerConfig } from "../serverConfig.js";
import path from "path";
import { spawn } from "child_process";


class Launcher {

  private _binaryName: string;
  private _binaryArgs: string[] = [];
  private _flags: Map<string, string> = new Map();
  private _options: Map<string, string[]> = new Map();

  constructor(binaryName: string) {
    this._binaryName = binaryName;
    this._flags.set("InputFile", "-if");
    this._flags.set("OutputFolder", "-of");
    this._flags.set("OutputFilePrefix", "-op");
  }

  get binaryName() { 
    return this._binaryName; 
  }

  appendPositionalArgs(args: string[]) {
    this._binaryArgs.push(...args);
  }

  appendFlaggedArgs(flag: string, args: string[]) {
    this._binaryArgs.push(flag, ...args);
  }

  set inputFile(file: string) {
    this._options.set("InputFile", [file]);
  }

  get inputFileArgs(): string[] {
    const inputFile = this._options.get("InputFile");
    return inputFile === undefined ? [] : [this._flags.get("InputFile")!, inputFile[0]];
  }

  set outputFolder(folder: string) {
    this._options.set("OutputFolder", [folder]);
  }

  get outputFolderArgs(): string[] {
    const outputFolder = this._options.get("OutputFolder");
    return outputFolder === undefined ? [] : [this._flags.get("OutputFolder")!, outputFolder[0]];
  }

  set outputFilePrefix(prefix: string) {
    this._options.set("OutputFilePrefix", [prefix]);
  }

  get outputFilePrefixArgs(): string[] {
    const outputFilePrefix = this._options.get("OutputFilePrefix");
    return outputFilePrefix === undefined ? [] : [this._flags.get("OutputFilePrefix")!, outputFilePrefix[0]];
  }

  launch(printCommandLine: boolean) {

    // Setup binary path and name
    const binaryPathName = path.join(ServerConfig.binaryPath, this._binaryName);

    // Setup input file path
    const inputFileArgs = this.inputFileArgs;
    if (inputFileArgs.length > 0) {
      this._binaryArgs.push(...inputFileArgs);
    } else {
      throw new Error("Input file is required");
    }

    // Setup output folder
    const outputFolderArgs = this.outputFolderArgs;
    if (outputFolderArgs.length > 0) {
      this._binaryArgs.push(...outputFolderArgs);
    } else {
      throw new Error("Output folder is required");
    }

    // Setup output prefix
    const outputFilePrefixArgs = this.outputFilePrefixArgs;
    if (outputFilePrefixArgs.length > 0) {
      this._binaryArgs.push(...outputFilePrefixArgs);
    }

    // Launch subprocess
    if (printCommandLine) {
      console.log(`Launching: ${binaryPathName} ${this._binaryArgs.join(" ")}`);
    }
    const outputFolder = outputFolderArgs[1];
    const solverProcess = spawn(binaryPathName, this._binaryArgs, {
      cwd: outputFolder,
      stdio: "inherit",
    });
  }
}

export class LauncherManager
{
  private _launchers: Map<number, Launcher> = new Map();

  createLauncher(id: number, binaryName: string) {
    const launcher = new Launcher(binaryName);
    this._launchers.set(id, launcher);
  }

  getLaunchers(): Map<number, Launcher> {
    return this._launchers;
  }

  getLauncher(id: number): Launcher | undefined {
    return this._launchers.get(id);
  }

  deleteLauncher(id: number): boolean {
    return this._launchers.delete(id);
  }
}