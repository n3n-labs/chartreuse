// Imported first by cli/chartreuse.mjs: an old Node otherwise fails later with a bare "fetch is not defined".
const [maj, min] = process.versions.node.split(".").map(Number);
if (maj < 18 || (maj === 18 && min < 17)) {
  console.error(`Chartreuse needs Node 18.17 or newer; this is Node ${process.versions.node} (${process.execPath}).\nInstall a newer Node (nvm install 22, or nodejs.org) and run the command again.`);
  process.exit(1);
}
