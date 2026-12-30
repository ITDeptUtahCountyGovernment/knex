const fs = require('fs');
const os = require('os');
const path = require('path');

let originalDirectory;
let temporaryDirectory;

function writeTree(parentDirectory, tree) {
  for (const [name, content] of Object.entries(tree)) {
    const target = path.join(parentDirectory, name);
    if (typeof content === 'string') {
      fs.writeFileSync(target, content);
    } else {
      fs.mkdirSync(target, { recursive: true });
      writeTree(target, content);
    }
  }
}

function mockFs(tree) {
  originalDirectory = process.cwd();
  temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'knex-mock-fs-'));
  writeTree(temporaryDirectory, tree);
  process.chdir(temporaryDirectory);
}

mockFs.restore = () => {
  process.chdir(originalDirectory);
  fs.rmSync(temporaryDirectory, { recursive: true });
};

module.exports = mockFs;
