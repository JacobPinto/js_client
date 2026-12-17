
import express from 'express';
import cors from 'cors';  
import path from 'path';
import {fileURLToPath} from 'url';
import {existsSync, readdirSync} from 'fs';

import { ServerConfig } from './serverConfig.js';
// import userRouter from './user/user.js'; // use the default export
// import { isCurrentUser, findUserInfoByUserId } from './user/user.js';
import projectRouter from './project.js';
import geometryRouter from './geometry/geometry.js';
import gridRouter from './grid/grid.js';
import cameraRouter, { cameraManager } from './camera/camera.js';
import LBSolverRouter from './lbSolver/lbSolver.js';
import simulationRouter, { resolveSimulation, simulationManager } from './simulation/simulation.js';
//import { startGrpcServer } from './grpc/grpcServer.js';
//import { startGrpcServerCamera } from './grpc/grpcServerCamera.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const staticRoot = path.join(process.cwd(), 'dist');

// not a constructor but rather a function (may be singleton pattern)
const app = express();

// Boilerplate
// set html view engine
//app.set("view engine", "ejs");
//app.set('views', path.join(__dirname, 'views'));
// By involking app.use() we reuse this stuff across multiple endpoints
// Middleware can also be with router.use(...)

function loggerMiddleware(req:any,res:any,next:any){
  console.log(req.originalUrl);
  next();
}

// place CORS early so other middleware/routes see the headers
app.use(cors());
app.use(loggerMiddleware);
app.use(express.urlencoded({extended:true})); // for parsing application/x-www-form-urlencoded
app.use(express.json()); // for parsing application/json
//================================

// Serve static files from project root
app.use(express.static(staticRoot));

app.get('/workdir/lbm', (req, res) => {
  const solverRoot = path.join(ServerConfig.workdir, 'Lbm');

  if (!existsSync(solverRoot)) {
    res.json({Lbm: {}});
    return;
  }

  const readDirectory = (directory: string): Record<string, unknown> => {
    const tree: Record<string, unknown> = {};

    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      tree[entry.name] = entry.isDirectory()
        ? readDirectory(path.join(directory, entry.name))
        : "";
    }

    return tree;
  };

  res.json({Lbm: readDirectory(solverRoot)});
});

app.use('/workdir', express.static(ServerConfig.workdir));

// Routers
//app.use("/user", userRouter); // For all user related endpoints

/* 
 * Once the user gets logged in, all endpoints must start with userID so
 * we need a piece of middleware to redirect and alter these requests
 */
//can be used later to validate if user exists 
/*app.use('/:userId', (req, res, next) => {
  const userId = req.params.userId;
  
  // Validate if user exists
  const userExists = isCurrentUser(userId);
  if (!userExists) {
    return res.status(404).json({ 
      success: false, 
      error: `User ${userId} not found or not active` 
    });
  }
  
  // Add userId and user object to request for sub-routers to use
  req.userId = userId;
  req.user = findUserInfoByUserId(userId);
  next();
});
*/

// Service specific routers
app.use("/project", projectRouter);
app.use("/simulation", simulationRouter);

/**
 * Request-Scoped Context Pattern:
 * These routes are scoped to a single simulation's managers via resolveSimulation middleware.
 * The request will contain the desired simulations id. Using this information, the 
 * correct simulation object is resolved and henceforth the context is changed to make use
 * of that simulation object for all subsequent route handlers.
 */
app.use("/simulation/:simId/geometry", resolveSimulation, geometryRouter);
app.use("/simulation/:simId/grid", resolveSimulation, gridRouter);
app.use("/simulation/:simId/lbSolver", resolveSimulation, LBSolverRouter);
app.use("/camera", cameraRouter);

// ============ Camera Rendering Pipeline Endpoints ============
// This implements the core rendering loop for the simulation:
// 1. Client captures mouse movements (pan, zoom, rotate) in Canvas
// 2. Server receives camera state and writes camera.json (Step 2)
// 3. Server render engine reads camera.json and generates output.jpeg
// 4. Client fetches output.jpeg with 80ms refresh rate (Step 3)
// Cameras are keyed by id and managed the same way as Grid/LBSolver (see camera/camera.ts).

// GET endpoint for test.html (main app entry)
app.get('/', (req, res) => { 
  console.log("get req");
  res.sendFile(path.join(staticRoot, 'index.html'));
});

app.get('/favicon.ico', (req, res) => {
  res.status(204).end();
});

// Routes to split up the main server file
// Create routes/users.ts for this to work
// and therin const router = express.Router();

/*const userRouter = require('./routes/users');
app.use("/users", userRouter);*/

// ALWAYS place the static routes above the dynamic routes


// handle dynamic routes
// The :userID and :bookId are dynamic parameters from req.params
/*app.get('/users/:userId',(req,res)=>{
  req.params.userId
  res.send("User ID: " + req.params.userId);
});
*/

// json body
// req.body.<json name>

// Redirect a respose through another endpoint

// Listen on port

// Create and launch the default/central camera at startup. POST
// /camera/:cameraId/launch exists separately as a backup the client can use
// to bring the render process back up if it goes down.
try {
  cameraManager.init();
} catch (error: any) {
  console.warn(`Camera startup launch skipped: ${error.message}`);
}
simulationManager.loadAll();

app.listen(ServerConfig.port, () => {
  console.log(`HTTP server running at http://localhost:${ServerConfig.port}`);

  // Start gRPC server after HTTP server starts
  //startGrpcServer();
  //startGrpcServerCamera();
});
