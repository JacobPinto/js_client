### This project is an attempt to build a full-stack web app with an interactive web GUI.

- Starting with the Client, which is a simple web GUI built using TS.
  - The Client follows a simple MVC pattern.
  - The display is split into multiple levels similar to typical applications like Blender, FreeCAD etc.
  - A top level Workspace contains the various toolbars.
![workspace](share/workbench.png)

  - A second level Toolbar contians the various buttons.
![workspace](share/toolbar.png)

  - The buttons themselves are a mix of various input elements to allow complex inputs.
![workspace](share/button.png)

  - The MVC pattern enables the buttons to interact with each other via an observer pattern.

- The Server is built using Express.js and follow a simple design. The Server will use gRPC to communcate with other processes on it's host.

1. merge the server_branch with the master branch. --- me
2. Workdir is the folder which should always exists
  a. Each user must see a tree-view of everything underneath the workdir folder
3. After the user creates the simulation he should see the input.json in the tree-view
4. After solution end the user must see the out files in the tree-view.

|-Lbm
| - Solver1
  | - input.json
  | - solution.json
  - Solver2
   
5. Deletion of resources (memory of workdir/Lbm/1 etc.) is important. Thus, when a delete of the solver is requested, these resources must be freed up.

6. Since most server operation are asynchronous, there must be a way for the client to find the state of the async operations. This is needed to update the tree-view as well as to monitor the 
operations (in case of crash). This can be done by a polling mechanism where the client will repeatedly poll the server to query the status of active programs. ---

CSO Definitions
// Client server/sided object.
// 1.every CSO has a id.
// 2.all the members of the cso are private expect constructor and getter. to control the state of the CSO tightly
// 2.a the state of the CSO is mostly controlled by the endpoints.
// 3. every CSO on the server side needs to be owned by a manager object.
// Client side
// communication interface between GUi and server
// it must contain an unique id which matches the server side




TBD:
- Cleanup response messages
- Session based authentication
- Test simulation /save and restore
- Capture o/p after launch for display via client or failure.
- WebGRPC to replace existing intermediate endpoints
- C++ LBM now doesn't recognize new simulation.json file
- C++ add -op flag for camera
- Account manager hooking into slurm


- check write method in simulation.json as solver 2 is missing in simulation.json.
